// src/store.js - Cloudflare Workers KV Store implementation
// Replaces Vercel Blob with Cloudflare KV for unlimited storage

import crypto from 'crypto';

export const KV_PATHS = {
  manifest: 'manifest__manifest.json',
  tickets: 'governance__l2_tickets.json.gz',
  telephony: 'governance__telephony.json.gz',
  qaOps: 'governance__qa_ops.json.gz',
  governance: 'governance__governance.json.gz'
};

// Safe decompression helper - handles both gzipped and plain JSON data
function safeGunzip(rawBuf, pathname) {
  if (!pathname.endsWith('.gz')) {
    return rawBuf.toString('utf8');
  }
  try {
    const zlib = await import('zlib');
    return zlib.gunzipSync(rawBuf).toString('utf8');
  } catch (err) {
    if (err.code === 'Z_BUF_ERROR' || 
        err.message.includes('header check') ||
        err.message.includes('incorrect header') ||
        err.code === 'Z_DATA_ERROR') {
      return rawBuf.toString('utf8');
    }
    throw err;
  }
}

// Load seed data from local files
function loadSeedJson(fileName) {
  const path = require('path');
  const fullPath = path.join(process.cwd() || '', 'src', 'data', fileName);
  try {
    return require(fullPath);
  } catch {
    const fs = require('fs');
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  }
}

export async function readDomain(domainKey, env) {
  const key = KV_PATHS[domainKey];
  if (!key) throw new Error(`Unknown domain key: ${domainKey}`);
  
  // Use Cloudflare KV via env.GOVERNANCE binding
  // For Workers, use the KV namespace binding
  const binding = env.GOVERNANCE || env || {};
  
  try {
    const value = await binding.get(key, { type: 'arrayBuffer' });
    if (!value) return null;
    
    const buffer = Buffer.from(value);
    const jsonText = safeGunzip(buffer, key);
    const data = JSON.parse(jsonText);
    
    const etag = crypto.createHash('sha1').update(buffer).digest('hex');
    
    return { data, etag };
  } catch (err) {
    console.error(`[KV ERROR] Failed to read ${key}:`, err.message);
    return null;
  }
}

export async function writeDomain(domainKey, payload, env) {
  const key = KV_PATHS[domainKey];
  if (!key) throw new Error(`Unknown domain key: ${domainKey}`);
  
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const bodyBuf = key.endsWith('.gz') ? require('zlib').gzipSync(jsonBuf, { level: 6 }) : jsonBuf;
  
  const binding = env.GOVERNANCE || env || {};
  await binding.put(key, bodyBuf);
  
  const etag = crypto.createHash('sha1').update(bodyBuf).digest('hex');
  return { etag };
}

export function sanitizeUserForClient(user) {
  if (!user) return user;
  const safeUser = { ...user };
  delete safeUser.passwordHash;
  delete safeUser.passwordSalt;
  delete safeUser.securityQuestionAnswer;
  return safeUser;
}