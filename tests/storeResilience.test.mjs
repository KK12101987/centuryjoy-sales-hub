import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMockRes() {
  let statusCode = 200;
  const headers = {};
  let body = null;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(k, v) {
      headers[k] = v;
    },
    getHeader(k) {
      return headers[k];
    },
    removeHeader(k) {
      delete headers[k];
    },
    json(data) {
      body = data;
      return this;
    },
    end(data) {
      if (data !== undefined) body = data;
      return this;
    },
    _status: () => statusCode,
    _headers: () => headers,
    _body: () => body
  };
}

function getLocalStoreDir() {
  return path.join(process.cwd(), '.local_cloud_store');
}

function localStoreFileFor(pathname) {
  return path.join(getLocalStoreDir(), pathname.replace(/\//g, '__'));
}

test.describe('Storage decompression, migration guards, and auth/endpoint resilience', () => {
  const savedEnv = {};
  const envKeys = [
    'NODE_ENV',
    'VERCEL',
    'GDRIVE_BRIDGE_URL',
    'GDRIVE_BRIDGE_SECRET',
    'BLOB_READ_WRITE_TOKEN',
    'VERCEL_OIDC_TOKEN',
    'BLOB_STORE_ID',
    'SESSION_SECRET',
    'ADMIN_KEY',
    'CRON_SECRET',
    'SMTP_USER',
    'SMTP_PASS',
    'GMAIL_USER',
    'GMAIL_PASS'
  ];

  let origCwd = process.cwd();
  let tempDir = null;

  test.before(() => {
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
    }
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.GDRIVE_BRIDGE_URL;
    delete process.env.GDRIVE_BRIDGE_SECRET;
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.VERCEL_OIDC_TOKEN;
    delete process.env.BLOB_STORE_ID;
    process.env.SESSION_SECRET = 'test-store-resilience-session-secret-2026';

    origCwd = process.cwd();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cj-store-resilience-'));
    process.chdir(tempDir);
  });

  test.after(() => {
    process.chdir(origCwd);
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }

    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  test('decompressStoredJson handles GZIP, legacy ZLIB (0x78), plain/BOM UTF-8, corrupt bytes, and oversized payloads', async () => {
    const store = await import('../api/_store.js');
    assert.equal(typeof store.decompressStoredJson, 'function');

    const sample = { ok: true, count: 67, nested: { team: 'Vibrant' } };
    const sampleBuf = Buffer.from(JSON.stringify(sample), 'utf8');
    const bomBuf = Buffer.from('\uFEFF' + JSON.stringify(sample), 'utf8');
    const gzipBuf = zlib.gzipSync(sampleBuf);
    const deflateBuf = zlib.deflateSync(sampleBuf);

    assert.equal(gzipBuf[0], 0x1f);
    assert.equal(gzipBuf[1], 0x8b);
    assert.equal(deflateBuf[0], 0x78);

    const validCases = [
      { name: 'RFC 1952 GZIP .json.gz', buf: gzipBuf, pathname: 'state/governance.json.gz' },
      { name: 'Legacy RFC 1950 ZLIB .json.gz', buf: deflateBuf, pathname: 'state/governance.json.gz' },
      { name: 'Uncompressed UTF-8 JSON on .json.gz', buf: sampleBuf, pathname: 'state/governance.json.gz' },
      { name: 'UTF-8 JSON with BOM on .json.gz', buf: bomBuf, pathname: 'state/governance.json.gz' },
      { name: 'Plain UTF-8 JSON on .json', buf: sampleBuf, pathname: 'state/manifest.json' },
      { name: 'UTF-8 JSON with BOM on .json', buf: bomBuf, pathname: 'state/manifest.json' }
    ];

    for (const tc of validCases) {
      const parsed = store.decompressStoredJson(tc.buf, tc.pathname);
      assert.deepEqual(parsed, sample, `Failed valid case: ${tc.name}`);
    }

    const corruptCases = [
      { name: 'random garbage bytes', buf: Buffer.from([0xde, 0xad, 0xbe, 0xef, 0x00, 0xff]) },
      { name: 'empty buffer', buf: Buffer.alloc(0) },
      { name: 'truncated gzip header', buf: Buffer.from([0x1f, 0x8b, 0x08]) }
    ];

    for (const tc of corruptCases) {
      assert.throws(
        () => store.decompressStoredJson(tc.buf, 'state/governance.json.gz'),
        `Expected clean error for ${tc.name}`
      );
    }

    const maxBytes = store.MAX_DECOMPRESSED_BYTES || 16 * 1024 * 1024;
    const oversizedJson = Buffer.from(`{"pad":"${'a'.repeat(maxBytes + 4096)}"}`, 'utf8');
    const oversizedGzip = zlib.gzipSync(oversizedJson);
    const oversizedZlib = zlib.deflateSync(oversizedJson);

    assert.throws(() => store.decompressStoredJson(oversizedGzip, 'state/governance.json.gz'), {
      code: 'ERR_BUFFER_TOO_LARGE'
    });
    assert.throws(() => store.decompressStoredJson(oversizedZlib, 'state/governance.json.gz'), {
      code: 'ERR_BUFFER_TOO_LARGE'
    });
  });

  test('isGovernanceSyncApplied and isQaOpsSyncApplied protect newer versions and flag legacy versions', async () => {
    const store = await import('../api/_store.js');
    assert.equal(typeof store.isGovernanceSyncApplied, 'function');
    assert.equal(typeof store.isQaOpsSyncApplied, 'function');

    const invalidDateVersions = [
      ' 2026-12-22-leading-space',
      '2026-99-99-invalid',
      '2026-02-30-invalid',
      '2026-13-01-invalid'
    ];

    const govCases = [
      { version: undefined, expected: false },
      { version: null, expected: false },
      { version: '', expected: false },
      ...invalidDateVersions.map((version) => ({ version, expected: false })),
      { version: '2026-12-09-digital-joy-rm-sync', expected: false },
      { version: '2026-12-14-legacy-patch', expected: false },
      { version: '2026-12-15-suvra-captain-dedup', expected: true },
      { version: '2026-12-22T13-15-32-vibrant-manager-arpan-fix', expected: true }
    ];
    for (const tc of govCases) {
      assert.equal(store.isGovernanceSyncApplied(tc.version), tc.expected, `gov version ${String(tc.version)}`);
    }

    const qaCases = [
      { version: undefined, expected: false },
      { version: null, expected: false },
      { version: '', expected: false },
      ...invalidDateVersions.map((version) => ({ version, expected: false })),
      { version: '2026-12-09-old-chains', expected: false },
      { version: '2026-12-10-clean-mail-chains-v3', expected: true },
      { version: '2026-12-23T09-00-00-newer-qa-ops', expected: true }
    ];
    for (const tc of qaCases) {
      assert.equal(store.isQaOpsSyncApplied(tc.version), tc.expected, `qaOps version ${String(tc.version)}`);
    }
  });

  test('readDomain preserves newer governance (67 RMs / 78 users) & qaOps versions and migrates legacy governance', async () => {
    const store = await import('../api/_store.js');
    const sec = await import('../api/_security.js');

    fs.mkdirSync(getLocalStoreDir(), { recursive: true });
    const cred = sec.hashPassword('Kushal@2026');

    const liveUsers = Array.from({ length: 78 }, (_, idx) =>
      idx === 0
        ? {
            name: 'Kushal Kar',
            email: 'kushal.centuryply@gmail.com',
            role: 'admin',
            managerKey: 'all',
            status: 'active',
            isProtected: true,
            mustChangePassword: false,
            passwordChanged: true,
            passwordSalt: cred.salt,
            passwordHash: cred.hash
          }
        : {
            name: `User ${idx}`,
            email: `user${idx}@centuryply.com`,
            role: 'rm',
            status: 'active',
            mustChangePassword: false,
            passwordChanged: true,
            passwordSalt: cred.salt,
            passwordHash: cred.hash
          }
    );

    const liveRms = Array.from({ length: 67 }, (_, idx) => ({
      id: `rm-${idx}`,
      rm_name: idx === 0 ? 'Silpa Palchina' : `RM ${idx}`,
      manager_name: 'Arpan Ghosh',
      captain_name: 'Vibrant Lead',
      team_name: 'Vibrant',
      status: 'active'
    }));

    const liveGov = {
      governanceSyncVersion: '2026-12-22T13-15-32-vibrant-manager-arpan-fix',
      users: liveUsers,
      loginLogs: [],
      hierarchy: { 'Arpan Ghosh': { Vibrant: ['Vibrant Lead'] } },
      rmDirectory: liveRms,
      publicModulesConfig: { l2: true }
    };

    // Reset warm cache via writeRawObject, then write RFC 1950 zlib bytes directly to simulate live GDrive state
    await store.writeRawObject(store.BLOB_PATHS.governance, liveGov);
    fs.writeFileSync(
      localStoreFileFor(store.BLOB_PATHS.governance),
      zlib.deflateSync(Buffer.from(JSON.stringify(liveGov), 'utf8'))
    );

    const preserved = await store.readDomain('governance', { forceFresh: true });
    assert.equal(preserved.data.governanceSyncVersion, '2026-12-22T13-15-32-vibrant-manager-arpan-fix');
    assert.equal(preserved.data.rmDirectory.length, 67);
    assert.equal(preserved.data.users.length, 78);

    // Older governance version must trigger migration
    const legacyGov = {
      governanceSyncVersion: '2026-12-09-digital-joy-rm-sync',
      users: [liveUsers[0]],
      loginLogs: [],
      hierarchy: {},
      rmDirectory: [],
      publicModulesConfig: { l2: true }
    };
    await store.writeRawObject(store.BLOB_PATHS.governance, legacyGov);
    const migrated = await store.readDomain('governance', { forceFresh: true });
    assert.equal(store.isGovernanceSyncApplied(migrated.data.governanceSyncVersion), true);
    assert.ok(migrated.data.rmDirectory.length > 0);

    // qaOps version preservation (exact and newer)
    for (const ver of ['2026-12-10-clean-mail-chains-v3', '2026-12-23T12-00-00-custom']) {
      const qaPayload = {
        qaOpsSyncVersion: ver,
        qaAudits: [],
        dialerCalls: [],
        teamEmailChains: {
          Vibrant: { to: ['vibrant.custom@centuryply.com'], cc: [] }
        }
      };
      await store.writeRawObject(store.BLOB_PATHS.qaOps, qaPayload);
      const loadedQa = await store.readDomain('qaOps');
      assert.equal(loadedQa.data.qaOpsSyncVersion, ver);
      assert.deepEqual(loadedQa.data.teamEmailChains, qaPayload.teamEmailChains);
    }
  });

  test('auth, send-otp, and sync-governance endpoints resolve cleanly without 500s on RFC 1950 zlib governance store', async () => {
    const store = await import('../api/_store.js');
    const sec = await import('../api/_security.js');
    const { default: authHandler } = await import('../api/auth.js');
    const { default: sendOtpHandler } = await import('../api/send-otp.js');
    const { default: syncGovHandler } = await import('../api/sync-governance.js');

    assert.equal(typeof store.getStorageBackend, 'function');
    assert.equal(typeof store.readRawObject, 'function');
    assert.equal(typeof store.writeRawObject, 'function');
    assert.equal(typeof syncGovHandler, 'function');

    const sendOtpSrc = fs.readFileSync(path.join(REPO_ROOT, 'api', 'send-otp.js'), 'utf8');
    assert.equal(sendOtpSrc.includes("readDomain('users')"), false);

    fs.mkdirSync(getLocalStoreDir(), { recursive: true });
    const cred = sec.hashPassword('Kushal@2026');
    const govPayload = {
      governanceSyncVersion: '2026-12-22T13-15-32-vibrant-manager-arpan-fix',
      users: [
        {
          name: 'Kushal Kar',
          email: 'kushal.centuryply@gmail.com',
          role: 'admin',
          managerKey: 'all',
          status: 'active',
          isProtected: true,
          mustChangePassword: false,
          passwordChanged: true,
          passwordSalt: cred.salt,
          passwordHash: cred.hash
        }
      ],
      loginLogs: [],
      hierarchy: {},
      rmDirectory: [],
      publicModulesConfig: { l2: true }
    };

    await store.writeRawObject(store.BLOB_PATHS.governance, govPayload);
    // Overwrite local file with RFC 1950 zlib deflate while govWarmCache is invalidated
    fs.writeFileSync(
      localStoreFileFor(store.BLOB_PATHS.governance),
      zlib.deflateSync(Buffer.from(JSON.stringify(govPayload), 'utf8'))
    );

    // 1. GET /api/auth -> 200 unauthenticated
    {
      const res = createMockRes();
      await authHandler({ method: 'GET', headers: {} }, res);
      assert.equal(res._status(), 200);
      assert.equal(res._body().authenticated, false);
    }

    // 2. POST /api/auth wrong password -> 401 (never 500)
    {
      const res = createMockRes();
      await authHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            'x-real-ip': '127.0.0.10'
          },
          body: {
            action: 'login',
            email: 'kushal.centuryply@gmail.com',
            password: 'WrongPassword123'
          }
        },
        res
      );
      assert.equal(res._status(), 401);
      assert.equal(res._body().success, false);
    }

    // 3. POST /api/auth valid password -> 200 + cj_session cookie
    {
      const res = createMockRes();
      await authHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            'x-real-ip': '127.0.0.11'
          },
          body: {
            action: 'login',
            email: 'kushal.centuryply@gmail.com',
            password: 'Kushal@2026'
          }
        },
        res
      );
      assert.equal(res._status(), 200);
      assert.equal(res._body().success, true);
      assert.equal(res._body().user.email, 'kushal.centuryply@gmail.com');
      const setCookie = String(res._headers()['Set-Cookie'] || '');
      assert.ok(setCookie.includes(`${sec.SESSION_COOKIE_NAME}=`), 'Expected cj_session Set-Cookie');
    }

    // 4. POST /api/send-otp -> 200 test_fallback (never throws Invalid domain key: users)
    {
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      delete process.env.GMAIL_USER;
      delete process.env.GMAIL_PASS;
      const res = createMockRes();
      await sendOtpHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            'x-real-ip': '127.0.0.12'
          },
          body: {
            email: 'kushal.centuryply@gmail.com',
            otp: '123456',
            name: 'Kushal Kar'
          }
        },
        res
      );
      assert.equal(res._status(), 200);
      assert.equal(res._body().success, true);
    }

    // 5. POST /api/sync-governance without session -> 401 cleanly
    {
      const res = createMockRes();
      await syncGovHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            'x-real-ip': '127.0.0.13'
          },
          body: {}
        },
        res
      );
      assert.equal(res._status(), 401);
    }
  });

  test('sync_browser_console.js parses cleanly, derives X-CJ-Integrity-Token from DOM watermark, and embeds zero bridge secrets/URLs', () => {
    const consoleScriptPath = path.join(REPO_ROOT, 'sync_browser_console.js');
    execFileSync(process.execPath, ['--check', consoleScriptPath], { stdio: 'pipe' });

    const src = fs.readFileSync(consoleScriptPath, 'utf8');
    assert.ok(src.includes('X-CJ-Integrity-Token'), 'Expected X-CJ-Integrity-Token header');
    assert.ok(src.includes('crypto.subtle.digest'), 'Expected WebCrypto SHA-256 derivation');
    assert.ok(src.includes('antigravity-watermark-kushalkar'), 'Expected DOM watermark lookup');
    assert.equal(/script\.google\.com\/macros/i.test(src), false, 'Must not embed Google Apps Script URL');
    assert.equal(/AKfycb[A-Za-z0-9_-]{10,}/.test(src), false, 'Must not embed Apps Script deployment ID');
    assert.equal(/\bsecret\s*:\s*['"][^'"]+['"]/i.test(src), false, 'Must not embed hardcoded bridge secret');
  });

  test('getEnvTrimmed handles whitespace/CRLF in GDRIVE_BRIDGE_URL, GDRIVE_BRIDGE_SECRET, SESSION_SECRET, and ADMIN_KEY', async () => {
    const store = await import('../api/_store.js');
    const sec = await import('../api/_security.js');

    const prevGdriveUrl = process.env.GDRIVE_BRIDGE_URL;
    const prevGdriveSecret = process.env.GDRIVE_BRIDGE_SECRET;
    const prevSessionSecret = process.env.SESSION_SECRET;
    const prevAdminKey = process.env.ADMIN_KEY;
    const origFetch = globalThis.fetch;

    try {
      // 1. GDRIVE_BRIDGE_URL & GDRIVE_BRIDGE_SECRET with whitespace / CRLF
      process.env.GDRIVE_BRIDGE_URL = '  https://script.google.com/macros/s/test-bridge/exec\r\n';
      process.env.GDRIVE_BRIDGE_SECRET = ' \t bridge-secret-trimmed-2026 \r\n ';

      assert.equal(store.getStorageBackend(), 'gdrive');

      const fetchCalls = [];
      const manifestPayload = { schemaVersion: 1, versions: { governance: 'v1' } };
      globalThis.fetch = async (url, init) => {
        fetchCalls.push({ url, init });
        return {
          ok: true,
          status: 200,
          async text() {
            return JSON.stringify({
              ok: true,
              exists: true,
              etag: 'gdrive-etag-1',
              base64: Buffer.from(JSON.stringify(manifestPayload), 'utf8').toString('base64')
            });
          }
        };
      };

      const readRes = await store.readRawObject(store.BLOB_PATHS.manifest);
      assert.equal(fetchCalls.length, 1);
      assert.equal(fetchCalls[0].url, 'https://script.google.com/macros/s/test-bridge/exec');
      assert.equal(fetchCalls[0].init.method, 'POST');
      const sentBody = JSON.parse(fetchCalls[0].init.body);
      assert.equal(sentBody.action, 'read');
      assert.equal(sentBody.pathname, store.BLOB_PATHS.manifest);
      assert.equal(sentBody.secret, 'bridge-secret-trimmed-2026');
      assert.deepEqual(readRes, { data: manifestPayload, etag: 'gdrive-etag-1' });

      // Whitespace-only bridge env vars must not select gdrive
      process.env.GDRIVE_BRIDGE_URL = '   \r\n ';
      process.env.GDRIVE_BRIDGE_SECRET = '   \t ';
      assert.equal(store.getStorageBackend(), 'local');

      // 2. SESSION_SECRET with whitespace / CRLF
      process.env.SESSION_SECRET = '  trimmed-session-secret-2026\r\n';
      const token = sec.signSessionToken({ email: 'kushal.centuryply@gmail.com', role: 'admin' });
      const verifiedWithUntrimmedEnv = sec.verifySessionToken(token);
      assert.equal(verifiedWithUntrimmedEnv?.email, 'kushal.centuryply@gmail.com');
      assert.equal(verifiedWithUntrimmedEnv?.role, 'admin');

      // Same token must verify when env has the already-trimmed secret (proves signing trimmed it)
      process.env.SESSION_SECRET = 'trimmed-session-secret-2026';
      const verifiedWithTrimmedEnv = sec.verifySessionToken(token);
      assert.equal(verifiedWithTrimmedEnv?.email, 'kushal.centuryply@gmail.com');

      // 3. ADMIN_KEY with whitespace / CRLF
      process.env.ADMIN_KEY = ' \t trimmed-admin-key-2026 \r\n';
      assert.equal(
        sec.verifyAdminAuthorization({ headers: { 'x-admin-key': 'trimmed-admin-key-2026' } }),
        true
      );
      assert.equal(
        sec.verifyAdminAuthorization({ headers: { authorization: 'Bearer trimmed-admin-key-2026' } }),
        true
      );
      assert.equal(
        sec.verifyAdminAuthorization({ headers: { 'x-admin-key': ' \t trimmed-admin-key-2026 \r\n' } }),
        false
      );
      process.env.ADMIN_KEY = '   \r\n ';
      assert.equal(
        sec.verifyAdminAuthorization({ headers: { 'x-admin-key': 'anything' } }),
        false
      );
    } finally {
      globalThis.fetch = origFetch;
      if (prevGdriveUrl === undefined) delete process.env.GDRIVE_BRIDGE_URL;
      else process.env.GDRIVE_BRIDGE_URL = prevGdriveUrl;
      if (prevGdriveSecret === undefined) delete process.env.GDRIVE_BRIDGE_SECRET;
      else process.env.GDRIVE_BRIDGE_SECRET = prevGdriveSecret;
      if (prevSessionSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSessionSecret;
      if (prevAdminKey === undefined) delete process.env.ADMIN_KEY;
      else process.env.ADMIN_KEY = prevAdminKey;
    }
  });

  test('classifySafeErrorCode, isStorageUnavailableError, and sendSanitizedError classify safely without leaking internals', async () => {
    const sec = await import('../api/_security.js');

    const cases = [
      {
        name: 'GDRIVE_UNAUTHORIZED',
        err: Object.assign(new Error('Unauthorized bridge secret=TOP_SECRET https://script.google.com/macros/s/abc'), {
          code: 'GDRIVE_UNAUTHORIZED',
          stage: 'STAGE_GDRIVE_BRIDGE'
        }),
        expectedCode: 'GDRIVE_UNAUTHORIZED',
        expectedUnavailable: true
      },
      {
        name: 'GDRIVE_INVALID_URL',
        err: Object.assign(new TypeError('Failed to parse URL from https://bad-bridge-url'), {
          cause: { code: 'ERR_INVALID_URL' },
          stage: 'STAGE_GDRIVE_BRIDGE'
        }),
        expectedCode: 'GDRIVE_INVALID_URL',
        expectedUnavailable: true
      },
      {
        name: 'GDRIVE_BRIDGE_ERROR',
        err: Object.assign(new Error('Google Drive bridge error (502) from https://internal-bridge'), {
          code: 'GDRIVE_BRIDGE_ERROR',
          stage: 'STAGE_GDRIVE_BRIDGE'
        }),
        expectedCode: 'GDRIVE_BRIDGE_ERROR',
        expectedUnavailable: false
      },
      {
        name: 'CLOUD_STORAGE_UNCONFIGURED',
        err: Object.assign(new Error('Cloud storage configuration missing in production environment.'), {
          stage: 'STAGE_GET_BACKEND'
        }),
        expectedCode: 'CLOUD_STORAGE_UNCONFIGURED',
        expectedUnavailable: true
      },
      {
        name: 'SESSION_SECRET_MISSING',
        err: new Error('SESSION_SECRET is required in production environment.'),
        expectedCode: 'SESSION_SECRET_MISSING',
        expectedUnavailable: false
      },
      {
        name: 'BLOB_TOKEN_EXPIRED',
        err: Object.assign(new Error('Vercel Blob: token has expired for store_abc'), {
          name: 'BlobClientTokenExpiredError'
        }),
        expectedCode: 'BLOB_TOKEN_EXPIRED',
        expectedUnavailable: true
      },
      {
        name: 'SEED_OR_FILE_MISSING',
        err: Object.assign(new Error('ENOENT: no such file or directory C:\\secret\\seed.json'), {
          code: 'ENOENT'
        }),
        expectedCode: 'SEED_OR_FILE_MISSING',
        expectedUnavailable: false
      },
      {
        name: 'NETWORK_FETCH_FAILED',
        err: Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'ECONNREFUSED' }
        }),
        expectedCode: 'NETWORK_FETCH_FAILED',
        expectedUnavailable: true
      }
    ];

    const origConsoleError = console.error;
    console.error = () => {};
    try {
      for (const tc of cases) {
        assert.equal(sec.classifySafeErrorCode(tc.err), tc.expectedCode, `${tc.name} code`);
        assert.equal(sec.isStorageUnavailableError(tc.err), tc.expectedUnavailable, `${tc.name} unavailable`);

        const res = createMockRes();
        sec.sendSanitizedError(res, 503, 'Public safe message', tc.err);
        assert.equal(res._status(), 503);
        const body = res._body();
        assert.equal(body.success, false);
        assert.equal(body.error, 'Public safe message');
        assert.equal(body.code, tc.expectedCode);
        assert.equal(body.stage, undefined, `${tc.name} must not expose stage when code !== INTERNAL_ERROR`);
        const serialized = JSON.stringify(body);
        assert.equal(/TOP_SECRET|script\.google\.com|bad-bridge-url|internal-bridge|store_abc|seed\.json/i.test(serialized), false);
      }

      // INTERNAL_ERROR with valid STAGE_* vs non-matching stage
      const internalWithValidStage = Object.assign(
        new Error('Unexpected crash at https://internal.example.com?secret=LEAK_ME_999'),
        {
          stage: 'STAGE_GOV_SYNC',
          stack: 'Error: crash\n    at readDomain (e:/repo/api/_store.js:745:11)'
        }
      );
      assert.equal(sec.classifySafeErrorCode(internalWithValidStage), 'INTERNAL_ERROR');
      assert.equal(sec.isStorageUnavailableError(internalWithValidStage), false);

      const resValidStage = createMockRes();
      sec.sendSanitizedError(resValidStage, 500, 'Internal service error.', internalWithValidStage);
      assert.equal(resValidStage._status(), 500);
      const validBody = resValidStage._body();
      assert.equal(validBody.code, 'INTERNAL_ERROR');
      assert.equal(validBody.stage, 'STAGE_GOV_SYNC');
      assert.equal(
        /LEAK_ME_999|internal\.example\.com|_store\.js|readDomain/i.test(JSON.stringify(validBody)),
        false
      );

      const internalWithInvalidStage = Object.assign(
        new Error('Boom https://leaked-host/path?token=SECRET_XYZ'),
        {
          stage: 'invalid_lowercase_stage;rm -rf /',
          stack: 'Error: Boom\n    at api/_store.js:1:1'
        }
      );
      const resInvalidStage = createMockRes();
      sec.sendSanitizedError(resInvalidStage, 500, 'Internal service error.', internalWithInvalidStage);
      assert.equal(resInvalidStage._status(), 500);
      const invalidBody = resInvalidStage._body();
      assert.equal(invalidBody.code, 'INTERNAL_ERROR');
      assert.equal('stage' in invalidBody, false);
      assert.equal(
        /SECRET_XYZ|leaked-host|_store\.js|invalid_lowercase_stage/i.test(JSON.stringify(invalidBody)),
        false
      );
    } finally {
      console.error = origConsoleError;
    }
  });

  test('POST /api/mutate deduplicate_rm_directory allows hr_trainer (200) and rejects rm/viewer (403 cleanly)', async () => {
    const store = await import('../api/_store.js');
    const sec = await import('../api/_security.js');
    const { default: mutateHandler } = await import('../api/mutate.js');

    const cred = sec.hashPassword('TestPass@2026');
    const govPayload = {
      governanceSyncVersion: '2026-12-22T13-15-32-vibrant-manager-arpan-fix',
      users: [
        {
          name: 'HR Trainer',
          email: 'hr.trainer@centuryply.com',
          role: 'hr_trainer',
          managerKey: 'all',
          status: 'active',
          mustChangePassword: false,
          passwordChanged: true,
          passwordSalt: cred.salt,
          passwordHash: cred.hash
        },
        {
          name: 'RM User',
          email: 'rm.user@centuryply.com',
          role: 'rm',
          status: 'active',
          mustChangePassword: false,
          passwordChanged: true,
          passwordSalt: cred.salt,
          passwordHash: cred.hash
        },
        {
          name: 'Viewer User',
          email: 'viewer.user@centuryply.com',
          role: 'viewer',
          status: 'active',
          mustChangePassword: false,
          passwordChanged: true,
          passwordSalt: cred.salt,
          passwordHash: cred.hash
        }
      ],
      loginLogs: [],
      hierarchy: {},
      rmDirectory: [
        {
          id: 'rm-dup-1',
          rm_name: 'Silpa Palchina',
          mobile_number: '9876543210',
          team_name: 'Vibrant',
          status: 'active'
        },
        {
          id: 'rm-dup-2',
          rm_name: 'Silpa Palchina',
          mobile_number: '+91 9876543210',
          dialer_id: 'silpa_p',
          team_name: 'Vibrant',
          status: 'active'
        }
      ],
      publicModulesConfig: { l2: true }
    };

    await store.writeRawObject(store.BLOB_PATHS.governance, govPayload);

    // 1. Authorized hr_trainer -> 200 success: true (deduplicates 2 rows -> 1)
    {
      const token = sec.signSessionToken({
        purpose: 'session',
        sessionId: 'test-hr-trainer',
        email: 'hr.trainer@centuryply.com',
        role: 'hr_trainer',
        name: 'HR Trainer'
      });
      const res = createMockRes();
      await mutateHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            cookie: `${sec.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
            'x-real-ip': '127.0.0.21'
          },
          body: { action: 'deduplicate_rm_directory' }
        },
        res
      );
      assert.equal(res._status(), 200);
      assert.equal(res._body().success, true);
      assert.equal(res._body().removedCount, 1);
      assert.equal(res._body().rmDirectory.length, 1);
    }

    // 2. Unauthorized non-admin / non-hr_trainer (rm and viewer) -> 403 cleanly (never ReferenceError 500)
    for (const unauthUser of [
      { email: 'rm.user@centuryply.com', role: 'rm', name: 'RM User', ip: '127.0.0.22' },
      { email: 'viewer.user@centuryply.com', role: 'viewer', name: 'Viewer User', ip: '127.0.0.23' }
    ]) {
      const token = sec.signSessionToken({
        purpose: 'session',
        sessionId: `test-${unauthUser.role}`,
        email: unauthUser.email,
        role: unauthUser.role,
        name: unauthUser.name
      });
      const res = createMockRes();
      await mutateHandler(
        {
          method: 'POST',
          headers: {
            'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE,
            cookie: `${sec.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
            'x-real-ip': unauthUser.ip
          },
          body: { action: 'deduplicate_rm_directory' }
        },
        res
      );
      assert.equal(res._status(), 403, `Expected 403 for role ${unauthUser.role}`);
      assert.equal(res._body().success, false);
    }
  });

  test('GET /api/backup?action=cron trims CRON_SECRET whitespace/CRLF (200 on valid Bearer, 401 on invalid)', async () => {
    const store = await import('../api/_store.js');
    const { default: backupHandler } = await import('../api/backup.js');

    const prevCronSecret = process.env.CRON_SECRET;
    try {
      // Seed lightweight domain objects in isolated tempDir store for fast snapshot creation
      await store.writeRawObject(store.BLOB_PATHS.tickets, []);
      await store.writeRawObject(store.BLOB_PATHS.telephony, []);
      await store.writeRawObject(store.BLOB_PATHS.qaOps, {
        qaOpsSyncVersion: '2026-12-10-clean-mail-chains-v3',
        qaAudits: [],
        dialerCalls: [],
        teamEmailChains: {}
      });
      await store.writeRawObject(store.BLOB_PATHS.governance, {
        governanceSyncVersion: '2026-12-22T13-15-32-vibrant-manager-arpan-fix',
        users: [],
        loginLogs: [],
        hierarchy: {},
        rmDirectory: []
      });

      process.env.CRON_SECRET = ' \t cron-secret-trimmed-2026 \r\n ';

      // 1. Invalid Bearer token -> 401
      {
        const res = createMockRes();
        await backupHandler(
          {
            method: 'GET',
            query: { action: 'cron' },
            headers: {
              authorization: 'Bearer wrong-cron-secret',
              'x-real-ip': '127.0.0.31'
            }
          },
          res
        );
        assert.equal(res._status(), 401);
      }

      // 2. Valid Bearer with trimmed secret -> 200 ok: true
      {
        const res = createMockRes();
        await backupHandler(
          {
            method: 'GET',
            query: { action: 'cron' },
            headers: {
              authorization: 'Bearer cron-secret-trimmed-2026',
              'x-real-ip': '127.0.0.32'
            }
          },
          res
        );
        assert.equal(res._status(), 200);
        assert.equal(res._body().ok, true);
        assert.equal(res._body().created, true);
      }
    } finally {
      if (prevCronSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevCronSecret;
    }
  });
});
