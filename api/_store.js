// api/_store.js
// Private Cloud Persistence Engine (Vercel Blob + Optimistic ETag Concurrency + Gzip)
// Zero plaintext secrets; strict server-side RBAC data scoping before serialization.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { hashPassword, generateTemporaryPassword } from './_security.js';

const require = createRequire(import.meta.url);
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

// In-memory cache for fast Hobby Plan reads (60 second TTL)
const storeCache = new Map();
const CACHE_TTL_MS = 60000;

function getCachedDomain(pathname) {
  const cached = storeCache.get(pathname);
  if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
    return cached.data;
  }
  return null;
}

function setCachedDomain(pathname, data) {
  storeCache.set(pathname, { data, timestamp: Date.now() });
}

function clearCachedDomain(pathname) {
  storeCache.delete(pathname);
}

export const BLOB_PATHS = {
  manifest: 'state/manifest.json',
  tickets: 'state/l2_tickets.json.gz',
  telephony: 'state/telephony.json.gz',
  qaOps: 'state/qa_ops.json.gz',
  governance: 'state/governance.json.gz'
};

const MAX_CLIENT_GZ_BASE64_LEN = 4 * 1024 * 1024;
export const MAX_DECOMPRESSED_BYTES = 16 * 1024 * 1024;

function getLocalStoreDir() {
  return path.join(process.cwd(), '.local_cloud_store');
}

function attachStage(err, stage) {
  if (err && typeof err === 'object' && !err.stage) {
    err.stage = stage;
  }
  return err;
}

function loadSeedJson(fileName) {
  const cwdPath = path.join(process.cwd(), 'src', 'data', fileName);
  const fullPath = fs.existsSync(cwdPath)
    ? cwdPath
    : path.resolve(MODULE_DIR, '..', 'src', 'data', fileName);
  try {
    try {
      return require(fullPath);
    } catch {
      return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    }
  } catch (err) {
    throw attachStage(err, 'STAGE_SEED_LOAD');
  }
}

function getEnvTrimmed(name) {
  return String(process.env[name] || '').trim();
}

function isGdriveBridgeConfigured() {
  return Boolean(getEnvTrimmed('GDRIVE_BRIDGE_URL') && getEnvTrimmed('GDRIVE_BRIDGE_SECRET'));
}

function isVercelBlobConfigured() {
  return Boolean(
    getEnvTrimmed('BLOB_READ_WRITE_TOKEN') ||
    (getEnvTrimmed('VERCEL_OIDC_TOKEN') && getEnvTrimmed('BLOB_STORE_ID'))
  );
}

export function getStorageBackend() {
  if (isGdriveBridgeConfigured()) return 'gdrive';
  if (isVercelBlobConfigured()) return 'blob';
  // Seed-only mode: Allow production without cloud storage for Hobby plan compatibility
  // When SEED_ONLY_MODE is enabled, use seed data as persistent storage
  if (process.env.SEED_ONLY_MODE === 'true') return 'seed';
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) {
    const err = new Error('Cloud storage configuration missing in production environment.');
    err.stage = 'STAGE_GET_BACKEND';
    throw err;
  }
  return 'local';
}

async function callGdriveBridge(payload) {
  const bridgeUrl = getEnvTrimmed('GDRIVE_BRIDGE_URL');
  const bridgeSecret = getEnvTrimmed('GDRIVE_BRIDGE_SECRET');
  let res;
  try {
    res = await fetch(bridgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, secret: bridgeSecret }),
      redirect: 'follow',
      signal: AbortSignal.timeout(22000)
    });
  } catch (err) {
    if (err?.code === 'ERR_INVALID_URL' || err?.cause?.code === 'ERR_INVALID_URL') {
      err.code = 'GDRIVE_INVALID_URL';
    }
    throw attachStage(err, 'STAGE_GDRIVE_BRIDGE');
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    const err = new Error(`Google Drive bridge returned non-JSON (${res.status}).`);
    err.stage = 'STAGE_GDRIVE_BRIDGE';
    throw err;
  }
  if (!res.ok || !json.ok) {
    if (json.code === 'PRECONDITION_FAILED') {
      throw attachStage(new BlobPreconditionFailedError(), 'STAGE_GDRIVE_BRIDGE');
    }
    const err = new Error(json.error || `Google Drive bridge error (${res.status}).`);
    err.code = json?.code === 'UNAUTHORIZED' ? 'GDRIVE_UNAUTHORIZED' : 'GDRIVE_BRIDGE_ERROR';
    err.stage = 'STAGE_GDRIVE_BRIDGE';
    throw err;
  }
  return json;
}

async function streamToBuffer(readableStream) {
  const reader = readableStream.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

// ============================================================================
// LOW-LEVEL BLOB / LOCAL DEV TRANSPORT
// ============================================================================

function parseJsonTextWithBom(text) {
  const stripped = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return JSON.parse(stripped);
}

/**
 * Decompresses and parses a stored JSON/GZIP/ZLIB object safely with a 16 MB output bound.
 * Supports RFC 1952 GZIP (primary), RFC 1950 ZLIB deflate fallback (0x78 / Z_DATA_ERROR),
 * and raw UTF-8 JSON (with optional BOM) fallback for legacy uncompressed objects.
 */
export function decompressStoredJson(rawBuf, pathname = '') {
  try {
    const buf = Buffer.isBuffer(rawBuf) ? rawBuf : Buffer.from(rawBuf || '');
    if (!pathname.endsWith('.gz')) {
      return parseJsonTextWithBom(buf.toString('utf8'));
    }

    try {
      const decompressed = zlib.gunzipSync(buf, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
      return parseJsonTextWithBom(decompressed.toString('utf8'));
    } catch (gunzipErr) {
      if (gunzipErr?.code === 'ERR_BUFFER_TOO_LARGE') {
        throw gunzipErr;
      }
      const canTryFallback = gunzipErr?.code === 'Z_DATA_ERROR' || buf[0] === 0x78;
      if (!canTryFallback) {
        throw gunzipErr;
      }

      try {
        const unzipped = zlib.unzipSync(buf, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
        return parseJsonTextWithBom(unzipped.toString('utf8'));
      } catch (unzipErr) {
        if (unzipErr?.code === 'ERR_BUFFER_TOO_LARGE') {
          throw unzipErr;
        }
        // Fallback for plain UTF-8 JSON (optionally prefixed with UTF-8 BOM) stored under a .gz path
        const rawText = buf.toString('utf8');
        const stripped = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
        const trimmed = stripped.trimStart();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          return JSON.parse(stripped);
        }
        throw gunzipErr;
      }
    }
  } catch (err) {
    throw attachStage(err, 'STAGE_DECOMPRESS');
  }
}

export async function readRawObject(pathname) {
  const backend = getStorageBackend();

  if (backend === 'gdrive') {
    const res = await callGdriveBridge({ action: 'read', pathname });
    if (!res.exists) return null;
    try {
      const rawBuf = Buffer.from(String(res.base64 || ''), 'base64');
      return { data: decompressStoredJson(rawBuf, pathname), etag: res.etag };
    } catch (err) {
      throw attachStage(err, 'STAGE_GDRIVE_READ');
    }
  }

  if (backend === 'blob') {
    let result;
    let rawBuf;
    const blobToken = getEnvTrimmed('BLOB_READ_WRITE_TOKEN');
    try {
      result = await get(pathname, {
        access: 'private',
        useCache: false,
        ...(blobToken ? { token: blobToken } : {})
      });
      if (!result || result.statusCode !== 200) return null;
      rawBuf = await streamToBuffer(result.stream);
    } catch (err) {
      throw attachStage(err, 'STAGE_BLOB_GET');
    }
    return { data: decompressStoredJson(rawBuf, pathname), etag: result.blob.etag };
  }

  // Seed-only mode: Return seed data directly without cloud storage
  if (backend === 'seed') {
    // Map pathname to domain key (e.g., 'state/governance.json.gz' -> 'governance')
    const domainKey = Object.keys(BLOB_PATHS).find(k => BLOB_PATHS[k] === pathname);
    if (!domainKey) return null;
    const seedData = getSeedDataForDomain(domainKey);
    return { data: seedData, etag: 'seed-only-mode' };
  }

  // Offline localhost dev fallback (gitignored)
  const localPath = path.join(getLocalStoreDir(), pathname.replace(/\//g, '__'));
  if (!fs.existsSync(localPath)) return null;
  const rawBuf = fs.readFileSync(localPath);
  const etag = crypto.createHash('sha1').update(rawBuf).digest('hex');
  return { data: decompressStoredJson(rawBuf, pathname), etag };
}

let govWarmCache = { data: null, etag: null, ts: 0, scope: '' };

function getGovWarmCacheScope(backend) {
  return backend === 'local' ? `local:${getLocalStoreDir()}` : backend;
}

export async function writeRawObject(pathname, payload, expectedEtag = null) {
  if (pathname === BLOB_PATHS.governance) {
    govWarmCache = { data: null, etag: null, ts: 0, scope: '' };
  }
  const backend = getStorageBackend();
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const bodyBuf = pathname.endsWith('.gz') ? zlib.gzipSync(jsonBuf, { level: 6 }) : jsonBuf;
  const contentType = pathname.endsWith('.gz') ? 'application/gzip' : 'application/json';

  if (backend === 'gdrive') {
    const res = await callGdriveBridge({
      action: 'write',
      pathname,
      base64: bodyBuf.toString('base64'),
      contentType,
      expectedEtag
    });
    return { etag: res.etag };
  }

  if (backend === 'blob') {
    const blobToken = getEnvTrimmed('BLOB_READ_WRITE_TOKEN');
    const putOpts = {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 0,
      ...(blobToken ? { token: blobToken } : {})
    };
    if (expectedEtag) {
      putOpts.ifMatch = expectedEtag;
    }
    try {
      const res = await put(pathname, bodyBuf, putOpts);
      return { etag: res.etag };
    } catch (err) {
      throw attachStage(err, 'STAGE_BLOB_PUT');
    }
  }

  // Offline localhost dev fallback
  const localDir = getLocalStoreDir();
  fs.mkdirSync(localDir, { recursive: true });
  const localPath = path.join(localDir, pathname.replace(/\//g, '__'));
  if (expectedEtag && fs.existsSync(localPath)) {
    const curEtag = crypto.createHash('sha1').update(fs.readFileSync(localPath)).digest('hex');
    if (curEtag !== expectedEtag) {
      throw new BlobPreconditionFailedError();
    }
  }
  fs.writeFileSync(localPath, bodyBuf);
  return { etag: crypto.createHash('sha1').update(bodyBuf).digest('hex') };
}

// ============================================================================
// AUTHORITATIVE COLD-BOOT SEEDS (WITH SCRYPT-HASHED CREDENTIALS)
// ============================================================================

const INITIAL_NON_DEFAULT_HASHES = {
  'kushal.centuryply@gmail.com': {
    salt: '7fb84b872958104ef67af87c0f747293',
    hash: 'a99c28933bf3edf04dfb1d405fd2ee03cd51834768e18ebaba648eab7ec0297695a4e23c91e3e26ec62ec3e45b248eac008c7322def843796b5d36b39195e007'
  },
  'tanmoykar.centuryply@gmail.com': {
    salt: 'dcf50f30d63a59371a7729cac37ab77d',
    hash: '60f4726e07e7b087b7c481de5bfcdb40d387304b0c08ac0a1454e51dd863d8a36a584da49120bd7d21166ea9fe753a75ffad6ec455e818b9aeab6ff60e928bb3'
  },
  'nabonita.roy@centuryply.com': {
    salt: 'a832ac6062be480cbf82cbcf9c868923',
    hash: '996696578df8b1a027ccb7e772abe0add3ba32ad26c63e4089f80bbfac1a72df64bdfeaeb77cc9c9fae62d0217da6ce9238dabf2b0a27000e1ca70bb4b8e3aa3'
  },
  'arindam.centuryply@gmail.com': {
    salt: '3be2a358388ecb75d7f3ef39a6cc1701',
    hash: '2b288e29d5903552d10cd1e27b759644248f23ef8a9b4dfaaa78227244ce7bad7657ce36e76b55917af4429e8c8bf6b5a671203afebd8f7c2d92b42df3de3ba7'
  },
  'sayanbanik.centuryply@gmail.com': {
    salt: '2d68cdfb2ad37cfeb1d8020cc188b210',
    hash: 'a949a82a8e1c1b6602fbdd547d5c12233df5a5864a940355c6a7ebbf924f6d91a931fc6b767f5fbe561b5676bc618ba86d5d58016e936a2709c630a4ed41f231'
  },
  'arnabcenturyply2024@gmail.com': {
    salt: 'fa61046711b916538a62b48827a87a79',
    hash: 'baa8f1e70be9af101ddcac92545ecf6084726218f5f8de1a5a7a1425f4bd1ccc13f46a9055a668f610e8688b3e4a59f11cb53f477839aad4ad58a097a28cad3c'
  },
  'admin@centuryply.com': {
    salt: '129cd2850f11b03293973998fc82ceee',
    hash: 'ee8274e60b1527d2137eb043afb65222df75073484b5cb41b3940830c3724094a653879a58319f9c8a44f1b33e29356520e7e2bb2ad0b6713c3ced29a867df6e'
  }
};

function createSeedUsers() {
  const profiles = [
    { name: 'Kushal Kar', email: 'kushal.centuryply@gmail.com', role: 'admin', managerKey: 'all', designation: 'Developer & Super Admin (Full Access)', isPhysicalOnly: false, canUploadQA: true, canUploadL2: true, isProtected: true, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Tanmoy Kar', email: 'tanmoykar.centuryply@gmail.com', role: 'admin', managerKey: 'all', designation: 'Senior Manager (Financial Operations & L2 Approvals)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: true, isProtected: false, createdAt: '2026-11-20T00:00:00.000Z' },
    { name: 'Niladri Bhadra', email: 'niladri.bhadra@centuryply.com', role: 'manager', managerKey: 'Niladri Bhadra', designation: 'Senior Manager', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Surajit Laha', email: 'surajit.laha@centuryply.com', role: 'manager', managerKey: 'Surajit Laha', designation: 'Senior Manager', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Arijit Nath', email: 'arijit.nath@centuryply.com', role: 'manager', managerKey: 'Arijit Nath', designation: 'Senior Manager', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Amit Singal', email: 'amit.singal@centuryply.com', role: 'manager', managerKey: 'Amit Singal', designation: 'Senior Manager (Field Operations)', isPhysicalOnly: true, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Arshi Afreen Jamal', email: 'arshi.jamal@centuryply.com', role: 'captain', managerKey: 'Arijit Nath', captainKey: 'Arshi Afreen Jamal', teamName: 'Unity-II', designation: 'Team Captain (Unity-II / Vibrant)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Nasima Banu', email: 'nasima.banu@centuryply.com', role: 'captain', managerKey: 'Surajit Laha', captainKey: 'Nasima Banu', teamName: 'Catlyst-II', designation: 'Team Captain (Catlyst-II)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Pallabi Chura', email: 'pallabi.chura@centuryply.com', role: 'captain', managerKey: 'Surajit Laha', captainKey: 'Pallabi Chura', teamName: 'Catlyst-I', designation: 'Team Captain (Catlyst-I)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Ranjana Mohajan', email: 'ranjana.mohajan@centuryply.com', role: 'captain', managerKey: 'Niladri Bhadra', captainKey: 'Ranjana Mohajan', teamName: 'SoarZone-II', designation: 'Team Captain (Dynamic Pod)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Shiuli Bhattacharjee', email: 'shiuli.bhattacharjee@centuryply.com', role: 'captain', managerKey: 'Niladri Bhadra', captainKey: 'Shiuli Bhattacharjee', teamName: 'SoarZone-I', designation: 'Team Captain (Apex Pod)', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Silpa Palchina', email: 'silpa.palchina@centuryply.com', role: 'captain', managerKey: 'Arijit Nath', captainKey: 'Silpa Palchina', teamName: 'Zenith Pod', designation: 'Team Captain (Zenith Pod - Archived)', status: 'inactive', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { name: 'Nabonita Roy', email: 'nabonita.roy@centuryply.com', role: 'admin', qaScope: 'all', managerKey: 'all', reportsTo: 'Executive Leadership', designation: 'Backend & Quality Captain', isPhysicalOnly: false, canUploadQA: true, canUploadL2: true, canConductAudits: true, permittedModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'], isProtected: false, createdAt: '2026-11-23T00:00:00.000Z' },
    { name: 'Arpan Ghosh', email: 'arpan.ghosh@centuryply.com', role: 'manager', qaScope: 'all', managerKey: 'all', reportsTo: 'Executive Leadership', designation: 'Backend & Quality Manager', isPhysicalOnly: false, canUploadQA: true, canUploadL2: true, canConductAudits: false, permittedModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'], isProtected: false, createdAt: '2026-12-10T00:00:00.000Z' },
    { name: 'Pradip Chakraborty', email: 'pradip.centuryply@gmail.com', role: 'hr_trainer', managerKey: 'all', designation: 'HR & Training Lead', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, canConductTraining: true, permittedModules: ['training'], isProtected: false, createdAt: '2026-12-10T00:00:00.000Z' },
    { name: 'Dhriti Sundar Bose', email: 'dhriti.bose@centuryply.com', role: 'trainer', managerKey: 'all', designation: 'Trainer', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, canConductTraining: true, permittedModules: ['training'], isProtected: false, createdAt: '2026-12-15T00:00:00.000Z' },
    { name: 'Arindam Mitra', email: 'arindam.centuryply@gmail.com', role: 'auditor', qaScope: 'all', managerKey: 'all', designation: 'Senior Quality Auditor', isPhysicalOnly: false, canUploadQA: true, canUploadTelephony: true, canUploadL2: false, canConductTraining: true, permittedModules: ['productivity', 'qa', 'training'], isProtected: false, createdAt: '2026-11-23T00:00:00.000Z' },
    { name: 'Sayan Banik', email: 'sayanbanik.centuryply@gmail.com', role: 'auditor', qaScope: 'self', managerKey: 'all', designation: 'Quality Auditor', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-11-23T00:00:00.000Z' },
    { name: 'Arnab Chakladaar', email: 'arnabcenturyply2024@gmail.com', role: 'auditor', qaScope: 'self', managerKey: 'all', designation: 'Quality Auditor', isPhysicalOnly: false, canUploadQA: false, canUploadL2: false, isProtected: false, createdAt: '2026-11-23T00:00:00.000Z' },
    { name: 'Executive Leadership', email: 'admin@centuryply.com', role: 'admin', managerKey: 'all', designation: 'Executive Director (All Teams)', isPhysicalOnly: false, canUploadQA: true, canUploadL2: true, isProtected: false, createdAt: '2026-10-01T00:00:00.000Z' }
  ];

  // Append active RM accounts from Digital Joy Team master directory
  const rmDir = loadSeedJson('rmDirectory.json') || [];
  const captainNames = new Set([
    'arshi afreen jamal',
    'nasima banu',
    'pallabi chura',
    'ranjana mohajan',
    'shiuli bhattacharjee'
  ]);
  for (const r of rmDir) {
    if (r.status === 'inactive' || !r.email) continue;
    if (captainNames.has((r.rm_name || '').toLowerCase().trim())) continue;
    profiles.push({
      name: r.rm_name,
      email: r.email.toLowerCase().trim(),
      role: 'rm',
      rmName: r.rm_name,
      dialerId: r.dialer_id,
      mobile: r.mobile_number || '',
      managerKey: r.manager_name,
      captainKey: r.captain_name,
      teamName: r.team_name,
      designation: `Relationship Manager (${r.team_name})`,
      isPhysicalOnly: false,
      canUploadQA: false,
      canUploadL2: false,
      permittedModules: ['l2', 'productivity', 'qa'],
      isProtected: false,
      createdAt: '2026-12-09T00:00:00.000Z'
    });
  }

  return profiles.map((p) => {
    const emailLower = p.email.toLowerCase();
    const isMgrOrCapOrRm = p.role === 'manager' || p.role === 'captain' || p.role === 'rm' || p.role === 'hr_trainer';
    const precomputed = INITIAL_NON_DEFAULT_HASHES[emailLower];
    const rawPwd = precomputed ? undefined : generateTemporaryPassword();
    const cred = precomputed || hashPassword(rawPwd);
    const result = {
      ...p,
      status: p.status || 'active',
      mustChangePassword: isMgrOrCapOrRm,
      passwordChanged: !isMgrOrCapOrRm,
      passwordSalt: cred.salt,
      passwordHash: cred.hash
    };
    if (rawPwd) {
      result.temporaryPassword = rawPwd;
    }
    return result;
  });
}

function createSeedTickets() {
  const initialTickets = loadSeedJson('initialData.json');
  const novemberTickets = loadSeedJson('novemberData.json');
  return [
    ...initialTickets.map((t, idx) => ({ ...t, _uid: `oct-${idx}-${t.ticketNo}` })),
    ...novemberTickets.map((t, idx) => ({ ...t, _uid: `nov-${idx}-${t.ticketNo}` }))
  ];
}

function createSeedQaOps() {
  const rawQaAudits = loadSeedJson('seedQaAudits.json');
  const rawDialerCalls = loadSeedJson('seedDialerData.json');
  const novemberTickets = loadSeedJson('novemberData.json');

  return {
    qaAudits: rawQaAudits,
    dialerCalls: rawDialerCalls,
    uploadHistory: [
      {
        id: 'UP-20261202-01',
        domain: 'l2',
        systemName: 'L2 Financial Approvals & Payouts',
        fileName: "L2 Approved_Nov'26.xlsx",
        uploaderName: 'Kushal Kar',
        uploaderRole: 'Developer & Super Admin',
        timestamp: '2026-12-02 11:35:00',
        recordsCount: novemberTickets.length,
        recordsUnit: 'tickets',
        mode: 'replace',
        status: 'SUCCESS'
      },
      {
        id: 'UP-20261129-03',
        domain: 'dialer',
        systemName: 'RM Dialer CDR Audio Stream',
        fileName: 'Dialer_CDR_Export_Batch11.xlsx',
        uploaderName: 'Kushal Kar',
        uploaderRole: 'Developer & Super Admin',
        timestamp: '2026-11-29 11:45:18',
        recordsCount: rawDialerCalls.length,
        recordsUnit: 'calls',
        mode: 'CDR Stream',
        status: 'SUCCESS'
      },
      {
        id: 'UP-20261129-02',
        domain: 'qa',
        systemName: 'QA Evaluations (7 QC Tools)',
        fileName: 'QA_Calibrated_Scorecards_Nov2026.xlsx',
        uploaderName: 'Arindam Mitra',
        uploaderRole: 'Senior Quality Assurance Auditor',
        timestamp: '2026-11-29 11:15:40',
        recordsCount: rawQaAudits.length,
        recordsUnit: 'audits',
        mode: 'Scorecard Append',
        status: 'SUCCESS'
      },
      {
        id: 'UP-20261129-01',
        domain: 'telephony',
        systemName: 'RM Outbound Telephony Calling',
        fileName: 'Agent_Performance_Report_29Nov.xlsx',
        uploaderName: 'Nasima Banu',
        uploaderRole: 'RM Operations Lead & Captain',
        timestamp: '2026-11-29 09:30:24',
        recordsCount: 2198,
        recordsUnit: 'dials',
        mode: 'Multi-Month Append',
        status: 'SUCCESS'
      },
      {
        id: 'UP-20261128-02',
        domain: 'governance',
        systemName: 'User Accounts & Scope Governance',
        fileName: 'Roster_Governance_Matrix_2026.json',
        uploaderName: 'Kushal Kar',
        uploaderRole: 'Developer & Super Admin',
        timestamp: '2026-11-28 20:10:00',
        recordsCount: 18,
        recordsUnit: 'users',
        mode: 'Cryptographic Keystore',
        status: 'SUCCESS'
      }
    ],
    teamEmailChains: {
      'Unity-II': { to: ['arshi.jamal@centuryply.com'], cc: ['arijit.nath@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'Unity-I': { to: ['arijit.nath@centuryply.com'], cc: ['nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'Catlyst-II': { to: ['nasima.banu@centuryply.com'], cc: ['surajit.laha@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'Catlyst-I': { to: ['pallabi.chura@centuryply.com'], cc: ['surajit.laha@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'SoarZone-II': { to: ['ranjana.mohajan@centuryply.com'], cc: ['niladri.bhadra@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'SoarZone-I': { to: ['shiuli.bhattacharjee@centuryply.com'], cc: ['niladri.bhadra@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
      'Zenith Pod': { to: ['arijit.nath@centuryply.com'], cc: ['nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] }
    },
    mailChainHistory: [],
    coachingLogs: [],
    trainingBatches: [],
    dailyAttendance: []
  };
}

function createSeedGovernance() {
  const hierarchy = JSON.parse(JSON.stringify(loadSeedJson('hierarchy.json')));
  const rmDirectory = JSON.parse(JSON.stringify(loadSeedJson('rmDirectory.json')));

  return {
    governanceSyncVersion: '2026-12-09-digital-joy-rm-sync',
    users: createSeedUsers(),
    loginLogs: [],
    hierarchy,
    rmDirectory,
    customTeams: [],
    removedTeams: [],
    lastOffboardAction: null,
    publicModulesConfig: {
      consolidated: true,
      divisions: true,
      l2: true,
      productivity: true,
      qa: true,
      qc_insights: true,
      training: false
    }
  };
}

function getSeedDataForDomain(domainKey) {
  switch (domainKey) {
    case 'tickets':
      return createSeedTickets();
    case 'telephony':
      return loadSeedJson('seedTelephony.json');
    case 'qaOps':
      return createSeedQaOps();
    case 'governance':
      return createSeedGovernance();
    default:
      throw new Error(`Unknown domain key: ${domainKey}`);
  }
}

// ============================================================================
// DOMAIN READ / UPDATE / MANIFEST MANAGEMENT
// ============================================================================

async function readOrInitManifest() {
  const existing = await readRawObject(BLOB_PATHS.manifest);
  if (existing && existing.data && existing.data.versions) {
    return existing;
  }
  const initialManifest = {
    schemaVersion: 1,
    versions: {
      tickets: 'v1-seed',
      telephony: 'v1-seed',
      qaOps: 'v1-seed',
      governance: 'v1-seed'
    },
    updatedAt: new Date().toISOString()
  };
  const { etag } = await writeRawObject(BLOB_PATHS.manifest, initialManifest);
  return { data: initialManifest, etag };
}

export async function bumpManifestVersions(domainKeys) {
  const keys = Array.isArray(domainKeys) ? domainKeys : [domainKeys];
  const newVer = `v-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await readOrInitManifest();
    const nextVersions = { ...cur.data.versions };
    for (const k of keys) {
      if (k) nextVersions[k] = newVer;
    }
    const nextManifest = {
      ...cur.data,
      versions: nextVersions,
      updatedAt: new Date().toISOString()
    };
    try {
      await writeRawObject(BLOB_PATHS.manifest, nextManifest, cur.etag);
      return nextManifest;
    } catch (err) {
      if (err instanceof BlobPreconditionFailedError || err?.status === 412) {
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 80));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Manifest concurrency conflict.');
}

async function bumpManifestVersion(domainKey) {
  return bumpManifestVersions([domainKey]);
}

export async function getManifest() {
  const { data } = await readOrInitManifest();
  return data;
}

const GOVERNANCE_SYNC_VERSION = '2026-12-15-suvra-captain-dedup';
const GOVERNANCE_SYNC_MIN_DATE = '2026-12-15';
const QA_OPS_SYNC_VERSION = '2026-12-10-clean-mail-chains-v3';
const QA_OPS_SYNC_MIN_DATE = '2026-12-10';

function extractIsoDatePrefix(version) {
  if (typeof version !== 'string') return null;
  const m = version.match(/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?:$|[-T_])/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/**
 * Returns true if the governance sync migration (>= 2026-12-15) has already been applied,
 * preventing newer cloud snapshots (e.g. 2026-12-22 Vibrant fix) from being downgraded to older seeds.
 */
export function isGovernanceSyncApplied(version) {
  if (!version || typeof version !== 'string') return false;
  if (version === GOVERNANCE_SYNC_VERSION) return true;
  const datePrefix = extractIsoDatePrefix(version);
  return Boolean(datePrefix && datePrefix >= GOVERNANCE_SYNC_MIN_DATE);
}

/**
 * Returns true if the qaOps mail-chain sync (>= 2026-12-10) has already been applied,
 * preventing newer qaOps snapshots from being overwritten with static seed chains.
 */
export function isQaOpsSyncApplied(version) {
  if (!version || typeof version !== 'string') return false;
  if (version === QA_OPS_SYNC_VERSION) return true;
  const datePrefix = extractIsoDatePrefix(version);
  return Boolean(datePrefix && datePrefix >= QA_OPS_SYNC_MIN_DATE);
}

function applyQaOpsMailChainSync(qaOpsData) {
  const cleanChains = {
    'Unity-II': { to: ['arshi.jamal@centuryply.com'], cc: ['arijit.nath@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'Unity-I': { to: ['arijit.nath@centuryply.com'], cc: ['nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'Catlyst-II': { to: ['nasima.banu@centuryply.com'], cc: ['surajit.laha@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'Catlyst-I': { to: ['pallabi.chura@centuryply.com'], cc: ['surajit.laha@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'SoarZone-II': { to: ['ranjana.mohajan@centuryply.com'], cc: ['niladri.bhadra@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'SoarZone-I': { to: ['shiuli.bhattacharjee@centuryply.com'], cc: ['niladri.bhadra@centuryply.com', 'nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] },
    'Zenith Pod': { to: ['arijit.nath@centuryply.com'], cc: ['nabonita.roy@centuryply.com', 'kushal.centuryply@gmail.com'] }
  };
  return {
    ...qaOpsData,
    qaOpsSyncVersion: QA_OPS_SYNC_VERSION,
    teamEmailChains: { ...(qaOpsData.teamEmailChains || {}), ...cleanChains }
  };
}

function applyDigitalJoyGovernanceSync(govData) {
  const freshHierarchy = JSON.parse(JSON.stringify(loadSeedJson('hierarchy.json')));
  const freshRmDir = JSON.parse(JSON.stringify(loadSeedJson('rmDirectory.json')));
  const seedUsers = createSeedUsers();
  const existingUsers = Array.isArray(govData.users) ? govData.users : [];

  // Remove departed Mousumi Chakraborty, archive Silpa Palchina, and align Captain emails with Excel
  const captainEmailSync = {
    'arshi.afreen@centuryply.com': 'arshi.jamal@centuryply.com',
    'ranjana.m@centuryply.com': 'ranjana.mohajan@centuryply.com',
    'shiuli.b@centuryply.com': 'shiuli.bhattacharjee@centuryply.com'
  };
  const promotedCaptainNames = new Set(
    existingUsers
      .filter((u) => u.role === 'captain' && u.status !== 'inactive')
      .map((u) => (u.name || '').toLowerCase().trim())
      .filter(Boolean)
  );
  const nextUsers = existingUsers
    .filter((u) => {
      const em = (u.email || '').toLowerCase();
      if (em === 'mousumi.c@centuryply.com') return false;
      // Remove legacy RM duplicate when the same person has been promoted to Team Captain
      if (u.role === 'rm' && promotedCaptainNames.has((u.name || '').toLowerCase().trim())) return false;
      return true;
    })
    .map((u) => {
      const em = (u.email || '').toLowerCase();
      if (em === 'silpa.palchina@centuryply.com') {
        return { ...u, status: 'inactive', designation: 'Team Captain (Zenith Pod - Archived)' };
      }
      if (em === 'arindam.centuryply@gmail.com') {
        const mods = Array.isArray(u.permittedModules) ? [...new Set([...u.permittedModules, 'productivity', 'qa', 'training'])] : ['productivity', 'qa', 'training'];
        return { ...u, canConductTraining: true, permittedModules: mods };
      }
      if (captainEmailSync[em]) {
        return { ...u, email: captainEmailSync[em] };
      }
      return u;
    });

  const existingEmails = new Set(nextUsers.map((u) => (u.email || '').toLowerCase()));
  for (const su of seedUsers) {
    if (su.role === 'rm' && promotedCaptainNames.has((su.name || '').toLowerCase().trim())) continue;
    if (!existingEmails.has((su.email || '').toLowerCase())) {
      nextUsers.push(su);
      existingEmails.add((su.email || '').toLowerCase());
    }
  }

  return {
    ...govData,
    governanceSyncVersion: GOVERNANCE_SYNC_VERSION,
    rmDirectory: freshRmDir,
    hierarchy: freshHierarchy,
    users: nextUsers
  };
}

export async function readDomain(domainKey, { forceFresh = false } = {}) {
  const pathname = BLOB_PATHS[domainKey];
  if (!pathname) throw new Error(`Invalid domain key: ${domainKey}`);

  const cacheScope = getGovWarmCacheScope(getStorageBackend());
  if (
    domainKey === 'governance' &&
    !forceFresh &&
    govWarmCache.data &&
    govWarmCache.scope === cacheScope &&
    (Date.now() - govWarmCache.ts) < 15000
  ) {
    return { data: govWarmCache.data, etag: govWarmCache.etag };
  }

  const existing = await readRawObject(pathname);
  if (existing) {
    if (domainKey === 'governance' && !isGovernanceSyncApplied(existing.data?.governanceSyncVersion)) {
      try {
        const synced = applyDigitalJoyGovernanceSync(existing.data);
        const { etag } = await writeRawObject(pathname, synced);
        await bumpManifestVersion('governance');
        govWarmCache = { data: synced, etag, ts: Date.now(), scope: cacheScope };
        return { data: synced, etag };
      } catch (err) {
        throw attachStage(err, 'STAGE_GOV_SYNC');
      }
    }
    if (domainKey === 'qaOps' && !isQaOpsSyncApplied(existing.data?.qaOpsSyncVersion)) {
      try {
        const synced = applyQaOpsMailChainSync(existing.data);
        const { etag } = await writeRawObject(pathname, synced);
        await bumpManifestVersion('qaOps');
        return { data: synced, etag };
      } catch (err) {
        throw attachStage(err, 'STAGE_QA_SYNC');
      }
    }
    if (domainKey === 'governance') {
      govWarmCache = { data: existing.data, etag: existing.etag, ts: Date.now(), scope: cacheScope };
    }
    return existing;
  }

  // Auto-seed domain on cold boot
  try {
    const seedPayload = getSeedDataForDomain(domainKey);
    const { etag } = await writeRawObject(pathname, seedPayload);
    await readOrInitManifest();
    return { data: seedPayload, etag };
  } catch (err) {
    throw attachStage(err, 'STAGE_COLD_BOOT_SEED');
  }
}

export async function updateDomain(domainKey, mutatorFn, options = {}) {
  const { bumpManifest = true } = options;
  const pathname = BLOB_PATHS[domainKey];
  if (!pathname) throw new Error(`Invalid domain key: ${domainKey}`);

  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await readDomain(domainKey, { forceFresh: true });
    const nextData = await mutatorFn(current.data);
    try {
      const { etag } = await writeRawObject(pathname, nextData, current.etag);
      const manifest = bumpManifest ? await bumpManifestVersion(domainKey) : null;
      return { data: nextData, etag, manifest };
    } catch (err) {
      if (err instanceof BlobPreconditionFailedError || err?.status === 412) {
        await new Promise((r) => setTimeout(r, 45 + Math.random() * 90));
        continue;
      }
      throw err;
    }
  }
  throw new Error(`Concurrent update failed on domain "${domainKey}". Please retry.`);
}

// ============================================================================
// SAFE PAYLOAD DECOMPRESSION & SANITIZATION HELPERS
// ============================================================================

export function decompressGzipJson(gzBase64) {
  if (!gzBase64 || typeof gzBase64 !== 'string') {
    throw new Error('Missing compressed payload.');
  }
  if (gzBase64.length > MAX_CLIENT_GZ_BASE64_LEN) {
    throw new Error('Compressed upload exceeds maximum allowed batch threshold.');
  }
  const cleanB64 = gzBase64.replace(/^data:[^;]+;base64,/, '');
  const compressedBuf = Buffer.from(cleanB64, 'base64');
  const decompressed = zlib.gunzipSync(compressedBuf, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
  return JSON.parse(decompressed.toString('utf8'));
}

export function sanitizeUserForClient(user) {
  if (!user) return null;
  const { passwordHash, passwordSalt, initialPassword, recoveryPin, ...safe } = user;
  const isDefaultPin = Boolean(safe.mustChangePassword && !safe.passwordChanged);
  return {
    ...safe,
    mustChangePassword: Boolean(safe.mustChangePassword),
    passwordChanged: Boolean(safe.passwordChanged),
    hasCustomPassword: !isDefaultPin
  };
}

// ============================================================================
// SERVER-SIDE RBAC SCOPING (Prevents cross-division leakage in Network Tab)
// ============================================================================

export function scopeBootstrapForUser(sessionUser, domainBlobs) {
  const role = sessionUser?.role || 'viewer';
  const effectiveMgr = sessionUser?.managerKey || (role === 'manager' ? sessionUser?.name : null);
  const effectiveCap = sessionUser?.captainKey || (role === 'captain' ? (sessionUser?.teamName || sessionUser?.name) : null);
  const rmMatchSet = (() => {
    if (role !== 'rm') return null;
    const rawName = (sessionUser?.rmName || sessionUser?.name || '').toLowerCase().trim();
    const dialer = (sessionUser?.dialerId || '').toLowerCase().trim();
    const set = new Set([rawName, dialer].filter(Boolean));
    if (rawName === 'swastika kolla') set.add('swasitka kolla');
    return set;
  })();

  const filterByRole = {
    tickets: (list) => {
      if (!Array.isArray(list)) return [];
      if (role === 'admin' || role === 'viewer') return list;
      if (role === 'auditor') return []; // QA auditors do not access L2 financial tickets
      if (role === 'rm' && rmMatchSet) {
        return list.filter((t) => rmMatchSet.has((t.relationshipManager || '').toLowerCase().trim()));
      }
      if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
        return list.filter((t) => t.manager === effectiveMgr);
      }
      if (role === 'captain') {
        return list.filter((t) => {
          const cMatch = effectiveCap && t.captain?.toLowerCase() === effectiveCap.toLowerCase();
          const nMatch = sessionUser?.name && t.captain?.toLowerCase() === sessionUser.name.toLowerCase();
          const tMatch = sessionUser?.teamName && (
            t.team?.toLowerCase() === sessionUser.teamName.toLowerCase() ||
            t.teamDisplay?.toLowerCase() === sessionUser.teamName.toLowerCase() ||
            t.captain?.toLowerCase().includes(sessionUser.teamName.toLowerCase())
          );
          return cMatch || nMatch || tMatch;
        });
      }
      return [];
    },
    telephony: (list) => {
      if (!Array.isArray(list)) return [];
      if (role === 'admin' || sessionUser?.managerKey === 'all') return list;
      if (role === 'rm' && rmMatchSet) {
        return list.filter((r) => rmMatchSet.has((r.r || '').toLowerCase().trim()));
      }
      if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
        return list.filter((r) => r.m === effectiveMgr);
      }
      if (role === 'captain') {
        return list.filter((r) => {
          const cMatch = effectiveCap && r.c?.toLowerCase() === effectiveCap.toLowerCase();
          const nMatch = sessionUser?.name && r.c?.toLowerCase() === sessionUser.name.toLowerCase();
          const tMatch = sessionUser?.teamName && (
            r.a?.toLowerCase() === sessionUser.teamName.toLowerCase() ||
            r.c?.toLowerCase().includes(sessionUser.teamName.toLowerCase())
          );
          return cMatch || nMatch || tMatch;
        });
      }
      return [];
    },
    qaAudits: (list) => {
      if (!Array.isArray(list)) return [];
      if (role === 'auditor' && sessionUser?.qaScope === 'self') {
        const uName = (sessionUser.name || '').toLowerCase().trim();
        const uFirst = uName.split(/\s+/)[0] || '';
        const uEmail = (sessionUser.email || '').toLowerCase().trim();
        return list.filter((a) => {
          const aud = (a.auditor_name || '').toLowerCase().trim();
          return aud === uName || aud === uEmail || (uFirst.length >= 4 && aud.includes(uFirst));
        });
      }
      if (role === 'admin' || sessionUser?.managerKey === 'all') {
        return list;
      }
      if (role === 'rm' && rmMatchSet) {
        return list.filter((a) => rmMatchSet.has((a.rm_name || '').toLowerCase().trim()));
      }
      if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
        return list.filter((a) => a.manager_name === effectiveMgr);
      }
      if (role === 'captain') {
        return list.filter((a) => {
          const cMatch = effectiveCap && a.captain_name?.toLowerCase() === effectiveCap.toLowerCase();
          const nMatch = sessionUser?.name && a.captain_name?.toLowerCase() === sessionUser.name.toLowerCase();
          const tMatch = sessionUser?.teamName && a.team_name?.toLowerCase() === sessionUser.teamName.toLowerCase();
          return cMatch || nMatch || tMatch;
        });
      }
      return role === 'auditor' ? list : [];
    },
    dialerCalls: (list, rmDirectory) => {
      if (!Array.isArray(list)) return [];
      if (role === 'admin' || sessionUser?.managerKey === 'all') return list;
      if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
        const supervised = new Set(
          (rmDirectory || [])
            .filter((rm) => rm.manager_name === effectiveMgr)
            .flatMap((rm) => [(rm.rm_name || '').toLowerCase(), (rm.dialer_id || '').toLowerCase()])
            .filter(Boolean)
        );
        return list.filter((c) => supervised.has((c.agent_id || '').toLowerCase()) || supervised.has((c.rm_name || '').toLowerCase()));
      }
      if (role === 'captain') {
        const supervised = new Set(
          (rmDirectory || [])
            .filter((rm) =>
              (effectiveCap && rm.captain_name?.toLowerCase() === effectiveCap.toLowerCase()) ||
              (sessionUser?.name && rm.captain_name?.toLowerCase() === sessionUser.name.toLowerCase()) ||
              (sessionUser?.teamName && rm.team_name?.toLowerCase() === sessionUser.teamName.toLowerCase())
            )
            .flatMap((rm) => [(rm.rm_name || '').toLowerCase(), (rm.dialer_id || '').toLowerCase()])
            .filter(Boolean)
        );
        return list.filter((c) => supervised.has((c.agent_id || '').toLowerCase()) || supervised.has((c.rm_name || '').toLowerCase()));
      }
      return role === 'auditor' ? list : [];
    }
  };

  const out = {};
  const rmDirForNorm = domainBlobs.governance?.rmDirectory || loadSeedJson('rmDirectory.json') || [];
  const canonRmMap = new Map([['swasitka kolla', 'Swastika Kolla']]);
  for (const r of rmDirForNorm) {
    if (r?.rm_name) canonRmMap.set(r.rm_name.toLowerCase().trim(), r.rm_name);
    if (r?.dialer_id && r?.rm_name) canonRmMap.set(r.dialer_id.toLowerCase().trim(), r.rm_name);
  }
  const normRm = (val) => {
    if (!val) return val;
    return canonRmMap.get(String(val).toLowerCase().trim()) || val;
  };

  if (domainBlobs.tickets !== undefined) {
    out.tickets = filterByRole.tickets(domainBlobs.tickets).map((t) => {
      const c = normRm(t.relationshipManager);
      return c !== t.relationshipManager ? { ...t, relationshipManager: c } : t;
    });
  }
  if (domainBlobs.telephony !== undefined) {
    out.telephony = filterByRole.telephony(domainBlobs.telephony).map((r) => {
      const c = normRm(r.r);
      return c !== r.r ? { ...r, r: c } : r;
    });
  }
  if (domainBlobs.qaOps !== undefined) {
    const rmDir = domainBlobs.governance?.rmDirectory || [];
    out.qaOps = {
      ...domainBlobs.qaOps,
      qaAudits: filterByRole.qaAudits(domainBlobs.qaOps.qaAudits).map((a) => {
        const c = normRm(a.rm_name);
        return c !== a.rm_name ? { ...a, rm_name: c } : a;
      }),
      dialerCalls: filterByRole.dialerCalls(domainBlobs.qaOps.dialerCalls, rmDir),
      coachingLogs: (domainBlobs.qaOps.coachingLogs || []).filter((c) => {
        if (role === 'admin' || role === 'auditor' || sessionUser?.managerKey === 'all') return true;
        if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
          return (c.managerName || '').toLowerCase() === effectiveMgr.toLowerCase();
        }
        if (role === 'captain') {
          const capMatch = effectiveCap && (c.captainName || '').toLowerCase() === effectiveCap.toLowerCase();
          const teamMatch = sessionUser?.teamName && (c.teamName || '').toLowerCase() === sessionUser.teamName.toLowerCase();
          return capMatch || teamMatch;
        }
        if (role === 'rm' && rmMatchSet) {
          return rmMatchSet.has((c.rmName || '').toLowerCase().trim());
        }
        return false;
      }),
      trainingBatches: (domainBlobs.qaOps.trainingBatches || []).map((batch) => {
        if (role === 'admin' || role === 'hr_trainer' || sessionUser?.managerKey === 'all') return batch;
        const recs = (batch.records || []).filter((r) => {
          if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
            return (r.managerName || '').toLowerCase() === effectiveMgr.toLowerCase();
          }
          if (role === 'captain') {
            const capMatch = effectiveCap && (r.captainName || '').toLowerCase() === effectiveCap.toLowerCase();
            const teamMatch = sessionUser?.teamName && (r.teamName || '').toLowerCase() === sessionUser.teamName.toLowerCase();
            return capMatch || teamMatch;
          }
          if (role === 'rm' && rmMatchSet) {
            return rmMatchSet.has((r.rmName || '').toLowerCase().trim());
          }
          return false;
        });
        return { ...batch, records: recs };
      }).filter((b) => role === 'admin' || role === 'hr_trainer' || sessionUser?.managerKey === 'all' || (b.records && b.records.length > 0)),
      dailyAttendance: (domainBlobs.qaOps.dailyAttendance || []).filter((r) => {
        if (role === 'admin' || role === 'hr_trainer' || role === 'qa' || sessionUser?.managerKey === 'all') return true;
        if (role === 'manager' && effectiveMgr && effectiveMgr !== 'all') {
          return (r.managerName || '').toLowerCase() === effectiveMgr.toLowerCase();
        }
        if (role === 'captain') {
          const capMatch = effectiveCap && (r.captainName || '').toLowerCase() === effectiveCap.toLowerCase();
          const teamMatch = sessionUser?.teamName && (r.teamName || '').toLowerCase() === sessionUser.teamName.toLowerCase();
          return capMatch || teamMatch;
        }
        if (role === 'rm' && rmMatchSet) {
          return rmMatchSet.has((r.rmName || '').toLowerCase().trim());
        }
        return false;
      })
    };
  }
  if (domainBlobs.governance !== undefined) {
    const rawGov = domainBlobs.governance;
    out.governance = {
      ...rawGov,
      users: role === 'admin' ? (rawGov.users || []).map(sanitizeUserForClient) : [],
      loginLogs: role === 'admin' ? (rawGov.loginLogs || []) : []
    };
  }
  return out;
}

// ============================================================================
// DAILY FULL-DATA BACKUP & RESTORE ENGINE
// ============================================================================

const BACKUP_INDEX_PATH = 'backups/index.json';
const MAX_BACKUP_RETENTION = 30;

function getIstDateKey(d = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

export async function listBackups() {
  const idxObj = await readRawObject(BACKUP_INDEX_PATH);
  const items = Array.isArray(idxObj?.data?.backups) ? idxObj.data.backups : [];
  return [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export async function createFullBackupSnapshot({ trigger = 'manual', createdBy = 'system', onlyIfMissingToday = false } = {}) {
  const dateKey = getIstDateKey();
  const existing = await listBackups();

  if (onlyIfMissingToday && existing.some((b) => b.dateKey === dateKey)) {
    return { created: false, backup: existing.find((b) => b.dateKey === dateKey), backups: existing };
  }

  const [ticketsDom, telephonyDom, qaOpsDom, governanceDom] = await Promise.all([
    readDomain('tickets'),
    readDomain('telephony'),
    readDomain('qaOps'),
    readDomain('governance')
  ]);

  const nowIso = new Date().toISOString();
  const stamp = nowIso.replace(/[:.]/g, '-');
  const id = `bkp-${dateKey}-${stamp.slice(11, 19)}-${trigger}`;
  const blobPath = `backups/${id}.json.gz`;

  const snapshotPayload = {
    meta: {
      id,
      dateKey,
      createdAt: nowIso,
      trigger,
      createdBy
    },
    domains: {
      tickets: ticketsDom.data,
      telephony: telephonyDom.data,
      qaOps: qaOpsDom.data,
      governance: governanceDom.data
    }
  };

  await writeRawObject(blobPath, snapshotPayload);

  const summary = {
    id,
    blobPath,
    dateKey,
    createdAt: nowIso,
    trigger,
    createdBy,
    counts: {
      tickets: Array.isArray(ticketsDom.data) ? ticketsDom.data.length : (Array.isArray(ticketsDom.data?.tickets) ? ticketsDom.data.tickets.length : 0),
      telephony: Array.isArray(telephonyDom.data) ? telephonyDom.data.length : (Array.isArray(telephonyDom.data?.telephony) ? telephonyDom.data.telephony.length : 0),
      qaAudits: Array.isArray(qaOpsDom.data?.qaAudits) ? qaOpsDom.data.qaAudits.length : 0,
      dialerCalls: Array.isArray(qaOpsDom.data?.dialerCalls) ? qaOpsDom.data.dialerCalls.length : 0,
      coachingLogs: Array.isArray(qaOpsDom.data?.coachingLogs) ? qaOpsDom.data.coachingLogs.length : 0,
      trainingBatches: Array.isArray(qaOpsDom.data?.trainingBatches) ? qaOpsDom.data.trainingBatches.length : 0,
      dailyAttendance: Array.isArray(qaOpsDom.data?.dailyAttendance) ? qaOpsDom.data.dailyAttendance.length : 0,
      users: Array.isArray(governanceDom.data?.users) ? governanceDom.data.users.length : 0,
      rmDirectory: Array.isArray(governanceDom.data?.rmDirectory) ? governanceDom.data.rmDirectory.length : 0,
      loginLogs: Array.isArray(governanceDom.data?.loginLogs) ? governanceDom.data.loginLogs.length : 0
    }
  };

  const nextBackups = [summary, ...existing].slice(0, MAX_BACKUP_RETENTION);
  await writeRawObject(BACKUP_INDEX_PATH, { updatedAt: nowIso, backups: nextBackups });
  return { created: true, backup: summary, backups: nextBackups };
}

export async function getBackupSnapshot(backupId) {
  const backups = await listBackups();
  const target = backups.find((b) => b.id === backupId);
  if (!target) return null;
  const obj = await readRawObject(target.blobPath);
  return obj?.data || null;
}

export async function restoreFullBackupSnapshot(backupId, restoredBy = 'admin') {
  const snapshot = await getBackupSnapshot(backupId);
  if (!snapshot?.domains) {
    throw new Error('Backup snapshot not found or invalid.');
  }

  // Always capture a safety pre-restore backup first
  await createFullBackupSnapshot({ trigger: 'pre_restore', createdBy: restoredBy });

  const { tickets, telephony, qaOps, governance } = snapshot.domains;
  if (tickets) await updateDomain('tickets', () => tickets);
  if (telephony) await updateDomain('telephony', () => telephony);
  if (qaOps) await updateDomain('qaOps', () => qaOps);
  if (governance) await updateDomain('governance', () => governance);

  const backups = await listBackups();
  return { restoredId: backupId, restoredAt: new Date().toISOString(), backups };
}

// ============================================================================
// ORIGINAL APR FILE ARCHIVE (UPLOAD & DOWNLOAD EXACT UPLOADED FILES)
// ============================================================================

const APR_ARCHIVE_INDEX_PATH = 'apr_archives/index.json';
const MAX_APR_ARCHIVES = 50;

export async function listAprArchives() {
  const idxObj = await readRawObject(APR_ARCHIVE_INDEX_PATH);
  const items = Array.isArray(idxObj?.data?.archives) ? idxObj.data.archives : [];
  return [...items].sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')));
}

export async function saveAprArchive({ fileName, mimeType = 'text/csv', base64Content, uploadedBy = 'system', rowCount = 0 } = {}) {
  if (!fileName || !base64Content) {
    throw new Error('Missing fileName or base64Content.');
  }
  if (String(base64Content).length > 6 * 1024 * 1024) {
    throw new Error('APR archive file exceeds 6MB limit.');
  }

  const nowIso = new Date().toISOString();
  const id = `apr-${nowIso.slice(0, 10)}-${Date.now()}`;
  const blobPath = `apr_archives/${id}.json.gz`;

  await writeRawObject(blobPath, {
    id,
    fileName: String(fileName).slice(0, 200),
    mimeType: String(mimeType || 'text/csv').slice(0, 120),
    base64Content,
    uploadedAt: nowIso,
    uploadedBy,
    rowCount: Number(rowCount) || 0
  });

  const existing = await listAprArchives();
  const summary = {
    id,
    blobPath,
    fileName: String(fileName).slice(0, 200),
    mimeType: String(mimeType || 'text/csv').slice(0, 120),
    uploadedAt: nowIso,
    uploadedBy,
    rowCount: Number(rowCount) || 0,
    sizeBytes: Math.round((String(base64Content).length * 3) / 4)
  };
  const nextArchives = [summary, ...existing].slice(0, MAX_APR_ARCHIVES);
  await writeRawObject(APR_ARCHIVE_INDEX_PATH, { updatedAt: nowIso, archives: nextArchives });
  return { archive: summary, archives: nextArchives };
}

export async function getAprArchive(archiveId) {
  const archives = await listAprArchives();
  const target = archives.find((a) => a.id === archiveId);
  if (!target) return null;
  const obj = await readRawObject(target.blobPath);
  return obj?.data || null;
}


