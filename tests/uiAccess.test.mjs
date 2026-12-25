import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_NABONITA_MODULES = ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];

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
    _body: () => body
  };
}

test.describe('UI Access, Integrity Handshake & Regression Guards (M4)', () => {
  let viteServer = null;
  let authMod = null;

  test.before(async () => {
    viteServer = await createServer({
      root: REPO_ROOT,
      server: { middlewareMode: true },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent'
    });
    authMod = await viteServer.ssrLoadModule('/src/utils/auth.js');
  });

  test.after(async () => {
    if (viteServer) {
      await viteServer.close();
      viteServer = null;
    }
  });

  test('SEED_USERS and getRoleStandardModules/getPermittedModules scope nabonita.roy@centuryply.com strictly without training or users', () => {
    const {
      SEED_USERS,
      getRoleStandardModules,
      getPermittedModules,
      DEV_DEVICE_STORAGE_KEY
    } = authMod;

    const nabonita = SEED_USERS.find(
      (u) => (u.email || '').toLowerCase() === 'nabonita.roy@centuryply.com'
    );
    assert.ok(nabonita, 'Nabonita Roy must exist in SEED_USERS');
    assert.deepEqual(nabonita.permittedModules, EXPECTED_NABONITA_MODULES);
    assert.equal(nabonita.permittedModules.includes('training'), false);
    assert.equal(nabonita.permittedModules.includes('users'), false);

    const standard = getRoleStandardModules(nabonita);
    assert.deepEqual(standard, EXPECTED_NABONITA_MODULES);

    // Public mode with training enabled globally must still exclude training & users for Nabonita
    const publicPermitted = getPermittedModules(nabonita, {
      consolidated: true,
      divisions: true,
      l2: true,
      productivity: true,
      qa: true,
      qc_insights: true,
      training: true
    });
    assert.deepEqual(publicPermitted, EXPECTED_NABONITA_MODULES);
    assert.equal(publicPermitted.includes('training'), false);
    assert.equal(publicPermitted.includes('users'), false);

    // Dev-unlocked device mode must also preserve Nabonita's exact 5 modules without leaking training/users
    const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
    const prevWindow = globalThis.window;
    const hadLocalStorage = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
    const prevLocalStorage = globalThis.localStorage;
    const memStore = new Map([[DEV_DEVICE_STORAGE_KEY, 'true']]);
    const mockStorage = {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => { memStore.set(k, String(v)); },
      removeItem: (k) => { memStore.delete(k); }
    };

    try {
      globalThis.localStorage = mockStorage;
      globalThis.window = { location: { search: '' }, localStorage: mockStorage };
      const devPermitted = getPermittedModules(nabonita);
      assert.deepEqual(devPermitted, EXPECTED_NABONITA_MODULES);
      assert.equal(devPermitted.includes('training'), false);
      assert.equal(devPermitted.includes('users'), false);
    } finally {
      if (hadWindow) globalThis.window = prevWindow;
      else delete globalThis.window;
      if (hadLocalStorage) globalThis.localStorage = prevLocalStorage;
      else delete globalThis.localStorage;
    }
  });

  test('src/utils/integrity.js preserves all 12 exports, canonical token, and safe non-destructive behavior', async () => {
    const integrity = await import('../src/utils/integrity.js');
    const security = await import('../api/_security.js');

    const expectedExports = [
      'WATERMARK_TEXT',
      'WATERMARK_ID',
      'WATERMARK_CHECKSUM',
      'CANONICAL_INTEGRITY_TOKEN',
      'getWatermarkText',
      'triggerCatastrophicFailure',
      'verifyWatermarkIntegrity',
      'markWatermarkMounted',
      'getWatermarkChecksumMultiplier',
      'getAuthorIntegrityToken',
      'secureFetch',
      'initAntiTamperWatcher'
    ];
    for (const name of expectedExports) {
      assert.ok(name in integrity, `Expected export "${name}" in src/utils/integrity.js`);
    }

    assert.match(integrity.CANONICAL_INTEGRITY_TOKEN, /^[a-f0-9]{64}$/);
    assert.equal(integrity.CANONICAL_INTEGRITY_TOKEN, security.CANONICAL_INTEGRITY_SIGNATURE);
    assert.equal(integrity.getAuthorIntegrityToken(), integrity.CANONICAL_INTEGRITY_TOKEN);
    assert.equal(integrity.verifyWatermarkIntegrity(), true);
    assert.equal(integrity.getWatermarkChecksumMultiplier(), 1);
    assert.doesNotThrow(() => {
      integrity.triggerCatastrophicFailure('regression-check');
      integrity.markWatermarkMounted();
      integrity.initAntiTamperWatcher(() => {});
    });
  });

  test('api/auth.js GET resolves authenticated session and publicModulesConfig for nabonita.roy@centuryply.com in isolated store', async () => {
    const envKeys = [
      'NODE_ENV',
      'VERCEL',
      'SEED_ONLY_MODE',
      'GDRIVE_BRIDGE_URL',
      'GDRIVE_BRIDGE_SECRET',
      'BLOB_READ_WRITE_TOKEN',
      'VERCEL_OIDC_TOKEN',
      'BLOB_STORE_ID',
      'SESSION_SECRET'
    ];
    const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
    const origCwd = process.cwd();
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cj-ui-access-'));

    try {
      process.env.NODE_ENV = 'test';
      delete process.env.VERCEL;
      delete process.env.SEED_ONLY_MODE;
      delete process.env.GDRIVE_BRIDGE_URL;
      delete process.env.GDRIVE_BRIDGE_SECRET;
      delete process.env.BLOB_READ_WRITE_TOKEN;
      delete process.env.VERCEL_OIDC_TOKEN;
      delete process.env.BLOB_STORE_ID;
      process.env.SESSION_SECRET = 'test-ui-access-session-secret-2026';

      process.chdir(tempDir);

      const security = await import('../api/_security.js');
      const { default: authHandler } = await import('../api/auth.js');

      // 1. Unauthenticated GET
      const unauthRes = createMockRes();
      await authHandler(
        { method: 'GET', url: '/api/auth', headers: {}, socket: { remoteAddress: '127.0.0.1' } },
        unauthRes
      );
      assert.equal(unauthRes._status(), 200);
      assert.equal(unauthRes._body()?.authenticated, false);
      assert.equal(unauthRes._body()?.user, null);

      // 2. Authenticated GET as Nabonita Roy
      const token = security.signSessionToken({
        purpose: 'session',
        sessionId: crypto.randomUUID(),
        email: 'nabonita.roy@centuryply.com',
        role: 'admin',
        name: 'Nabonita Roy'
      });
      const authRes = createMockRes();
      await authHandler(
        {
          method: 'GET',
          url: '/api/auth',
          headers: { cookie: `${security.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
          socket: { remoteAddress: '127.0.0.1' }
        },
        authRes
      );

      assert.equal(authRes._status(), 200);
      const body = authRes._body();
      assert.equal(body?.authenticated, true);
      assert.equal(body?.user?.email, 'nabonita.roy@centuryply.com');
      assert.deepEqual(body?.user?.permittedModules, EXPECTED_NABONITA_MODULES);
      assert.deepEqual(body?.publicModulesConfig, {
        consolidated: true,
        divisions: true,
        l2: true,
        productivity: true,
        qa: true,
        qc_insights: false,
        training: false
      });
    } finally {
      process.chdir(origCwd);
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
      for (const k of envKeys) {
        if (savedEnv[k] === undefined) delete process.env[k];
        else process.env[k] = savedEnv[k];
      }
    }
  });

  test('UI shell, key metric cards, sidebar, and copyright footer contracts remain intact without legacy watermark', () => {
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'src', 'components', 'Common', 'Watermark.jsx')), false);

    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    const appJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.jsx'), 'utf8');
    const errBoundary = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'Common', 'ErrorBoundary.jsx'), 'utf8');
    const consolidatedJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'ConsolidatedDashboard', 'ConsolidatedDashboard.jsx'), 'utf8');
    const sidebarJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'Common', 'Sidebar.jsx'), 'utf8');

    for (const content of [indexHtml, appJsx, errBoundary]) {
      assert.equal(/crafted with/i.test(content), false);
      assert.equal(/kushal kar/i.test(content), false);
      assert.equal(/antigravity/i.test(content), false);
    }

    assert.ok(appJsx.includes('CenturyPly') && appJsx.includes('CenturyJoy Sales Hub'));
    assert.ok(consolidatedJsx.includes('metric-card-total-revenue'));
    assert.ok(consolidatedJsx.includes('metric-card-tickets'));
    assert.ok(consolidatedJsx.includes('metric-card-audit-coverage'));
    assert.ok(sidebarJsx.includes('aria-label="Primary Navigation"'));
    assert.ok(sidebarJsx.includes('sidebar-collapse-toggle'));
  });

  test('M1/M2 UI accessibility, responsive layout, zoom pinning, cold-start module, and Tailwind v3 contracts', () => {
    const appJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.jsx'), 'utf8');
    const sidebarJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'Common', 'Sidebar.jsx'), 'utf8');
    const navbarJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'Common', 'Navbar.jsx'), 'utf8');
    const consolidatedJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'ConsolidatedDashboard', 'ConsolidatedDashboard.jsx'), 'utf8');
    const dataContextJsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'context', 'DataContext.jsx'), 'utf8');

    // Sidebar.jsx: aria-label={item.label} and effectiveModule active alignment
    assert.ok(
      sidebarJsx.includes('aria-label={item.label}'),
      'Sidebar nav buttons must expose aria-label={item.label} for collapsed mode'
    );
    assert.match(
      sidebarJsx,
      /const\s+effectiveModule\s*=\s*permittedModules\.includes\(activeModule\)\s*\?\s*activeModule\s*:\s*\(permittedModules\[0\]\s*\|\|\s*null\)/,
      'Sidebar must compute effectiveModule identically to App.jsx'
    );
    assert.match(
      sidebarJsx,
      /const\s+isActive\s*=\s*effectiveModule\s*===\s*item\.key/,
      'Sidebar active state must align with effectiveModule'
    );
    assert.ok(sidebarJsx.includes("aria-current={isActive ? 'page' : undefined}"));

    // ConsolidatedDashboard.jsx: md:grid-cols-2 xl:grid-cols-3, flex-wrap footers, and keyboard accessibility
    assert.ok(
      consolidatedJsx.includes('md:grid-cols-2 xl:grid-cols-3'),
      'Executive Key Metric Cards must use md:grid-cols-2 xl:grid-cols-3 for tablet/desktop breathing room'
    );
    assert.ok(
      consolidatedJsx.includes('flex-wrap'),
      'Executive Key Metric Card footers must wrap cleanly instead of clipping'
    );
    for (const testId of [
      'metric-card-total-revenue',
      'metric-card-tickets',
      'metric-card-audit-coverage'
    ]) {
      const idx = consolidatedJsx.indexOf(`data-testid="${testId}"`);
      assert.ok(idx !== -1, `Missing ${testId}`);
      const cardHeader = consolidatedJsx.slice(idx, idx + 700);
      assert.match(cardHeader, /role=/, `${testId} must expose role attribute when clickable`);
      assert.match(cardHeader, /tabIndex=/, `${testId} must expose tabIndex attribute when clickable`);
      assert.match(cardHeader, /onKeyDown=/, `${testId} must handle Enter/Space via onKeyDown`);
    }

    // App.jsx: #app-scale-root minHeight zoom compensation
    const scaleRootIdx = appJsx.indexOf('id="app-scale-root"');
    assert.ok(scaleRootIdx !== -1, 'App.jsx must render #app-scale-root');
    const scaleRootBlock = appJsx.slice(scaleRootIdx, scaleRootIdx + 350);
    assert.match(scaleRootBlock, /minHeight\s*:/, '#app-scale-root must compensate minHeight under CSS zoom');
    assert.match(scaleRootBlock, /100\s*\/\s*effectiveZoom/, '#app-scale-root minHeight must invert effectiveZoom');

    // DataContext.jsx: cold-start module preference favors consolidated when permitted and no saved key exists
    assert.match(
      dataContextJsx,
      /localStorage\.getItem\(['"]century_active_module_v2['"]\)/,
      'DataContext must inspect saved century_active_module_v2 on cold start'
    );

    // Tailwind v3 compatibility: forbid Tailwind v4-only shadow-2xs and backdrop-blur-xs in M1 components
    for (const [fileName, content] of [
      ['Sidebar.jsx', sidebarJsx],
      ['Navbar.jsx', navbarJsx],
      ['ConsolidatedDashboard.jsx', consolidatedJsx]
    ]) {
      assert.equal(content.includes('shadow-2xs'), false, `${fileName} must not use Tailwind v4-only shadow-2xs`);
      assert.equal(content.includes('backdrop-blur-xs'), false, `${fileName} must not use Tailwind v4-only backdrop-blur-xs`);
    }
  });
});
