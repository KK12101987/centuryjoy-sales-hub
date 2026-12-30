// src/kv-store.js
// Cloudflare Workers KV Store implementation
// Replaces Vercel Blob with KV namespaces + gzip compression

import { getWatermarkText } from '../api/_security.js';

// Blob paths equivalent for KV storage
export const BLOB_PATHS = {
  manifest: 'manifest',
  governance: 'governance',
  tickets: 'tickets',
  telephony: 'telephony',
  qaOps: 'qaOps'
};

// Gzip compression/decompression helpers
function gunzipSync(compressed) {
  const { inflateSync } = require('zlib');
  return inflateSync(compressed);
}

function gzipSync(data) {
  const { gzipSync } = require('zlib');
  if (Buffer.isBuffer(data)) {
    return gzipSync(data);
  }
  return gzipSync(Buffer.from(JSON.stringify(data), 'utf8'));
}

// Load seed data from KV or fall back to file
async function loadSeedData(env, domainKey) {
  const seedVarName = `SEED_${domainKey.toUpperCase()}`;
  
  // Use Cloudflare secrets for seed data (set via wrangler secret put)
  // For development, we'll load from the original files
  try {
    const dataPath = new URL(`../src/data/${domainKey}.json`, import.meta.url);
    // This will be handled in build process
    return null;
  } catch {
    return null;
  }
}

// KV Store backend
export class KVStore {
  constructor(env) {
    this.env = env;
    // KV namespace bindings
    this.GOVERNANCE = env.GOVERNANCE;
    this.TICKETS = env.TICKETS;
    this.TELEPHONY = env.TELEPHONY;
    this.QA_OPS = env.QA_OPS;
    this.SESSIONS = env.SESSIONS;
    this.MANIFEST = env.MANIFEST || env.GOVERNANCE; // Use GOVERNANCE namespace for manifest
  }

  // Get KV namespace by domain key
  getKvByName(name) {
    const map = {
      governance: this.GOVERNANCE,
      tickets: this.TICKETS,
      telephony: this.TELEPHONY,
      qaOps: this.QA_OPS,
      sessions: this.SESSIONS,
      manifest: this.MANIFEST
    };
    return map[name];
  }

  // Read data from KV with decompression
  async readDomain(domainKey) {
    const kv = this.getKvByName(domainKey);
    if (!kv) {
      throw new Error(`Unknown domain: ${domainKey}`);
    }

    try {
      const stored = await kv.get(domainKey, { cacheTtl: 0 });
      
      if (!stored) {
        // Return null to trigger auto-seed
        return null;
      }

      // Handle base64-encoded gzipped data
      const buffer = Buffer.from(stored, 'base64');
      
      // Try to decompress as gzip
      try {
        const decompressed = gunzipSync(buffer);
        const data = JSON.parse(decompressed.toString('utf8'));
        
        // Get version from manifest
        const manifest = await this.readManifest();
        return { 
          data, 
          version: manifest?.versions?.[domainKey] || 'v1-kv' 
        };
      } catch (e) {
        // Not gzipped, try parsing as plain JSON
        try {
          const data = JSON.parse(buffer.toString('utf8'));
          const manifest = await this.readManifest();
          return { 
            data, 
            version: manifest?.versions?.[domainKey] || 'v1-kv' 
          };
        } catch (parseErr) {
          console.error(`Failed to parse ${domainKey}:`, parseErr);
          return null;
        }
      }
    } catch (err) {
      console.error(`Error reading ${domainKey}:`, err);
      return null;
    }
  }

  // Write data to KV with compression
  async writeDomain(domainKey, data, expectedVersion = null) {
    const kv = this.getKvByName(domainKey);
    if (!kv) {
      throw new Error(`Unknown domain: ${domainKey}`);
    }

    try {
      // Compress data
      const buffer = gzipSync(JSON.stringify(data));
      const compressed = buffer.toString('base64');

      // Write to KV
      await kv.put(domainKey, compressed, {
        expirationTtl: 31536000 // 1 year
      });

      // Update manifest
      await this.bumpManifestVersion(domainKey);

      const manifest = await this.readManifest();
      return { version: manifest?.versions?.[domainKey] || 'v2-kv' };
    } catch (err) {
      console.error(`Error writing ${domainKey}:`, err);
      throw err;
    }
  }

  // Update function with callback pattern (like Vercel Blob's updateDomain)
  async updateDomain(domainKey, updater, options = {}) {
    const kv = this.getKvByName(domainKey);
    if (!kv) {
      throw new Error(`Unknown domain: ${domainKey}`);
    }

    // Read current data
    const current = await this.readDomain(domainKey);
    const currentData = current?.data || null;

    // Apply updater
    const newData = updater(currentData);

    // Write new data
    const result = await this.writeDomain(domainKey, newData);

    return { 
      data: newData, 
      etag: result.version,
      manifest: await this.readManifest()
    };
  }

  // Read manifest
  async readManifest() {
    try {
      const stored = await this.MANIFEST.get('manifest', { cacheTtl: 0 });
      if (!stored) {
        return null;
      }
      const buffer = Buffer.from(stored, 'base64');
      try {
        const decompressed = gunzipSync(buffer);
        return JSON.parse(decompressed.toString('utf8'));
      } catch {
        return JSON.parse(buffer.toString('utf8'));
      }
    } catch {
      return null;
    }
  }

  // Bump manifest version
  async bumpManifestVersion(domainKey) {
    const manifest = await this.readManifest();
    const now = new Date().toISOString();
    const newVersion = `v${Date.now()}-kv`;

    const newManifest = {
      ...manifest,
      versions: {
        ...manifest?.versions,
        [domainKey]: newVersion
      },
      updatedAt: now
    };

    const buffer = gzipSync(JSON.stringify(newManifest));
    await this.MANIFEST.put('manifest', buffer.toString('base64'));

    return newManifest;
  }

  // Bump multiple manifest versions
  async bumpManifestVersions(domainKeys) {
    const manifest = await this.readManifest();
    const now = new Date().toISOString();
    const newVersion = `v${Date.now()}-kv`;

    const newManifest = {
      ...manifest,
      versions: {
        ...manifest?.versions,
        ...Object.fromEntries(domainKeys.map(k => [k, newVersion]))
      },
      updatedAt: now
    };

    const buffer = gzipSync(JSON.stringify(newManifest));
    await this.MANIFEST.put('manifest', buffer.toString('base64'));

    return newManifest;
  }

  // Session utilities
  async createSession(email, payload = {}) {
    const token = await signSessionToken({ email, ...payload });
    await this.SESSIONS.put(email, token, { expirationTtl: 86400 });
    return token;
  }

  async getSession(token) {
    // Verify and decode token
    return verifySessionToken(token);
  }

  async deleteSession(email) {
    await this.SESSIONS.delete(email);
  }

  // Initialize seed data
  async initializeSeeds() {
    // Check if governance exists
    const gov = await this.readDomain('governance');
    if (gov) return;

    // Load from seed files
    const seedFiles = [
      { key: 'governance', file: 'seedGovernance.json' },
      { key: 'tickets', file: 'seedTickets.json' },
      { key: 'telephony', file: 'seedTelephony.json' },
      { key: 'qaOps', file: 'seedQaOps.json' },
      { key: 'rmDirectory', file: 'rmDirectory.json' },
      { key: 'hierarchy', file: 'hierarchy.json' }
    ];

    // For now, just initialize empty structures
    await this.writeDomain('governance', {
      governanceSyncVersion: '2026-12-cloudflare-migration',
      users: [],
      loginLogs: [],
      hierarchy: { tree: {} },
      rmDirectory: [],
      customTeams: [],
      removedTeams: [],
      lastOffboardAction: null,
      publicModulesConfig: {
        consolidated: false,
        divisions: false,
        l2: true,
        productivity: false,
        qa: false,
        qc_insights: false,
        training: true
      }
    });

    await this.writeDomain('tickets', []);
    await this.writeDomain('telephony', []);
    await this.writeDomain('qaOps', {
      qaAudits: [],
      dialerCalls: [],
      uploadHistory: [],
      teamEmailChains: {},
      mailChainHistory: [],
      coachingLogs: [],
      trainingBatches: [],
      dailyAttendance: []
    });

    await this.bumpManifestVersions(['governance', 'tickets', 'telephony', 'qaOps']);
  }
}

// Session token functions
function signSessionToken(payload, ttlSeconds = 43200) {
  const secret = getSessionSecret();
  const body = {
    ...payload,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = require('crypto').createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  try {
    if (!token || typeof token !== 'string' || token.length > 4096) return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const encoded = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!encoded || !sig) return null;

    const secret = getSessionSecret();
    const expectedSig = require('crypto').createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !require('crypto').timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

let devEphemeralSecret = null;
function getSessionSecret() {
  const configured = process.env.SESSION_SECRET || (globalThis and globalThis.SESSION_SECRET);
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!devEphemeralSecret) {
    devEphemeralSecret = require('crypto').randomBytes(32).toString('hex');
  }
  return devEphemeralSecret;
}

// Export helper functions
export function readDomain(domainKey, env) {
  const store = new KVStore(env);
  return store.readDomain(domainKey);
}

export function updateDomain(domainKey, updater, options = {}, env) {
  const store = new KVStore(env);
  return store.updateDomain(domainKey, updater, options);
}

export function signSessionTokenCF(payload, ttlSeconds, env) {
  const store = new KVStore(env);
  return store.createSession(payload.email, payload);
}

export function verifySessionTokenCF(token, env) {
  const store = new KVStore(env);
  return store.getSession(token);
}

export function bumpManifestVersions(domainKeys, env) {
  const store = new KVStore(env);
  return store.bumpManifestVersions(domainKeys);
}

export function gzipSyncCF(data, env) {
  return gzipSync(data);
}

export function decompressGzipJson(gzString) {
  const { inflateSync } = require('zlib');
  const buffer = Buffer.from(gzString, 'base64');
  const decompressed = inflateSync(buffer);
  return JSON.parse(decompressed.toString('utf8'));
}