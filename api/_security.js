// api/_security.js
// Enterprise Security, Defense-in-Depth, CORS & Rule 22 DRM Anti-Tamper Suite
// Hardened against OWASP Top 10, CWE-798, CWE-942, CWE-290, CWE-208, CWE-79, CWE-116, CWE-400, CWE-1333

import crypto from 'crypto';

// Mandatory Rule 22 Watermark Constants (Reconstructed from runtime byte array)
const MASK = 0x4B;
const OBFUSCATED_BYTES = [8,57,42,45,63,46,47,107,60,34,63,35,107,169,214,239,164,243,196,107,42,37,47,107,10,37,63,34,44,57,42,61,34,63,50,107,41,50,107,0,30,24,3,10,7,107,0,10,25];

export function getWatermarkText() {
  const bytes = Buffer.from(OBFUSCATED_BYTES.map(b => b ^ MASK));
  return bytes.toString('utf8');
}

export const WATERMARK_TEXT = getWatermarkText();
const INTEGRITY_SALT = ":centuryjoy:drm-anti-tamper:2026";

/**
 * Computes the canonical author watermark integrity signature
 */
export function generateAuthorIntegritySignature() {
  return crypto
    .createHash('sha256')
    .update(WATERMARK_TEXT + INTEGRITY_SALT)
    .digest('hex');
}

export const CANONICAL_INTEGRITY_SIGNATURE = generateAuthorIntegritySignature();

/**
 * Constant-time string comparison via uniform SHA-256 digests (CWE-208 Anti-Timing Attack)
 */
export function constantTimeCompare(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Strictly Anchored Allowed Origins for CORS Enforcement (CWE-942)
const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/centuryjoy-sales-hub\.vercel\.app$/,
  /^https:\/\/centuryjoy-sales-hub-[a-zA-Z0-9_-]+-kushalkars-projects\.vercel\.app$/,
  /^https:\/\/centuryjoy-sales-hub-git-[a-zA-Z0-9_-]+-kushalkars-projects\.vercel\.app$/,
  /^http:\/\/localhost:(3000|5173|5174|4173)$/,
  /^http:\/\/127\.0\.0\.1:(3000|5173|5174|4173)$/
];

/**
 * Validates whether an incoming HTTP Origin is authorized
 */
export function isAllowedOrigin(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
}

/**
 * Configures strict CORS headers rejecting unauthorized origins (CWE-942)
 */
export function applyCorsHeaders(req, res) {
  const origin = req.headers.origin || '';
  const isMatch = isAllowedOrigin(origin);

  if (isMatch) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin && process.env.NODE_ENV !== 'production') {
    // Local dev tools without origin header
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, OPTIONS, PUT, DELETE, PATCH'
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Admin-Key, X-CJ-Integrity-Token, X-Requested-With, Accept'
  );
  res.setHeader('Access-Control-Max-Age', '86400');

  // Strict Defensive Headers for API responses (Defense-in-Depth)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (typeof res.removeHeader === 'function') {
    res.removeHeader('X-Powered-By');
  }
}

/**
 * Anti-IP-Spoofing Client Address Resolver (CWE-290 / CWE-350)
 * Prioritizes trusted edge headers injected by Vercel infrastructure
 */
export function getTrustedClientIp(req) {
  const realIp = req.headers['x-real-ip'];
  if (realIp && typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  const vercelIp = req.headers['x-vercel-ip'];
  if (vercelIp && typeof vercelIp === 'string' && vercelIp.trim()) {
    return vercelIp.trim();
  }
  // In reverse-proxy topology, the rightmost IP in x-forwarded-for was appended by trusted edge
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded && typeof forwarded === 'string') {
    const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return req.socket?.remoteAddress || 'unknown-client';
}

/**
 * In-Memory Sliding-Window Rate Limiter (CWE-770 / Anti-Brute-Force & DoS)
 * Features LRU auto-eviction to prevent memory exhaustion under distributed attacks
 */
const rateLimitBuckets = new Map();
const MAX_RATE_LIMIT_BUCKETS = 5000;

export function checkRateLimit(identifier, maxRequests = 10, windowMs = 60000) {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(identifier) || [];
  
  // Prune expired timestamps
  const validTimestamps = bucket.filter((time) => now - time < windowMs);

  if (validTimestamps.length >= maxRequests) {
    const oldestTimestamp = validTimestamps[0];
    const retryAfterSeconds = Math.ceil((windowMs - (now - oldestTimestamp)) / 1000);
    return {
      allowed: false,
      remaining: 0,
      retryAfter: retryAfterSeconds > 0 ? retryAfterSeconds : 1
    };
  }

  validTimestamps.push(now);
  rateLimitBuckets.set(identifier, validTimestamps);

  // Self-cleaning garbage collection to prevent memory exhaustion (CWE-400)
  if (rateLimitBuckets.size > MAX_RATE_LIMIT_BUCKETS) {
    let count = 0;
    for (const [key, timestamps] of rateLimitBuckets.entries()) {
      if (timestamps.every((t) => now - t >= windowMs) || count < 1000) {
        rateLimitBuckets.delete(key);
        count++;
      }
    }
  }

  return {
    allowed: true,
    remaining: maxRequests - validTimestamps.length,
    retryAfter: 0
  };
}

/**
 * Rule 22 Watermark Anti-Tamper & Digital Rights Verification
 * Enforces that client holds valid cryptographic handshake bound to Author Watermark.
 */
export function verifyWatermarkIntegrityHeader(req) {
  const token = req.headers['x-cj-integrity-token'];
  if (!token || typeof token !== 'string') {
    return false;
  }
  return constantTimeCompare(token, CANONICAL_INTEGRITY_SIGNATURE);
}

/**
 * Cryptographically verifies Administrator Authentication (OWASP A01 / CWE-287 / CWE-798)
 * Eliminates static fallback credentials and uses constant-time digest comparison.
 */
export function verifyAdminAuthorization(req) {
  const adminKey = req.headers['x-admin-key'] || '';
  const authHeader = req.headers.authorization || '';

  const configuredAdminKey = String(process.env.ADMIN_KEY || '').trim();

  if (!configuredAdminKey) {
    return false;
  }

  // Constant-time SHA-256 comparison for X-Admin-Key header
  if (adminKey && constantTimeCompare(adminKey, configuredAdminKey)) {
    return true;
  }

  // Constant-time SHA-256 comparison for Bearer Authorization header
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (constantTimeCompare(token, configuredAdminKey)) {
      return true;
    }
  }

  return false;
}

/**
 * Defensive HTML Entity Encoding (CWE-79 / CWE-116)
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Defensive Input Sanitization & Anti-Prototype Pollution (CWE-20 / CWE-1321 / CWE-400)
 * Bounded recursion depth protects against JSON recursion bombs.
 */
export function sanitizePayload(input, depth = 0) {
  if (depth > 8) return null;
  if (!input || typeof input !== 'object') {
    return input;
  }

  if (Array.isArray(input)) {
    return input.slice(0, 10000).map((item) => sanitizePayload(item, depth + 1));
  }

  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    // Prohibit prototype pollution keys
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    if (typeof value === 'string') {
      // Strip null bytes and normalize whitespace
      clean[key] = value.replace(/\0/g, '').trim();
    } else if (typeof value === 'object' && value !== null) {
      clean[key] = sanitizePayload(value, depth + 1);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

const STORAGE_UNAVAILABLE_CODES = new Set([
  'CLOUD_STORAGE_UNCONFIGURED',
  'GDRIVE_UNAUTHORIZED',
  'GDRIVE_INVALID_URL',
  'BLOB_SUSPENDED',
  'BLOB_ACCESS_DENIED',
  'BLOB_NOT_FOUND',
  'BLOB_TOKEN_EXPIRED',
  'BLOB_UNAVAILABLE',
  'NETWORK_FETCH_FAILED'
]);

const SAFE_STAGE_REGEX = /^STAGE_[A-Z0-9_]+$/;

/**
 * Maps an internal Error to a fixed, CWE-209-compliant safe error code enum
 * without exposing stack traces, URLs, file paths, env vars, or raw messages.
 */
export function classifySafeErrorCode(internalError) {
  if (!internalError) return 'INTERNAL_ERROR';
  const name = String(internalError?.name || '');
  const code = String(internalError?.code || '');
  const causeCode = String(internalError?.cause?.code || '');
  const msg = String(internalError?.message || '');

  if (msg.includes('Cloud storage configuration missing')) return 'CLOUD_STORAGE_UNCONFIGURED';
  if (msg.includes('SESSION_SECRET is required')) return 'SESSION_SECRET_MISSING';
  if (code === 'GDRIVE_UNAUTHORIZED') return 'GDRIVE_UNAUTHORIZED';
  if (code === 'GDRIVE_INVALID_URL' || code === 'ERR_INVALID_URL' || causeCode === 'ERR_INVALID_URL') {
    return 'GDRIVE_INVALID_URL';
  }
  if (code === 'GDRIVE_BRIDGE_ERROR') return 'GDRIVE_BRIDGE_ERROR';
  if (
    name === 'BlobStoreSuspendedError' ||
    /Vercel Blob:.*suspended/i.test(msg) ||
    /suspended/i.test(name) ||
    /\bsuspended\b/i.test(msg)
  ) {
    return 'BLOB_SUSPENDED';
  }
  if (name === 'BlobStoreNotFoundError' || /Vercel Blob:.*does not exist/i.test(msg)) {
    return 'BLOB_NOT_FOUND';
  }
  if (name === 'BlobClientTokenExpiredError' || /Vercel Blob:.*token has expired/i.test(msg)) {
    return 'BLOB_TOKEN_EXPIRED';
  }
  if (
    name === 'BlobAccessError' ||
    /Vercel Blob:.*Access denied/i.test(msg) ||
    /\b403\b|Forbidden/i.test(msg)
  ) {
    return 'BLOB_ACCESS_DENIED';
  }
  if (
    name === 'BlobPreconditionFailedError' ||
    internalError?.status === 412 ||
    /\b412\b|PRECONDITION_FAILED/i.test(msg)
  ) {
    return 'PRECONDITION_FAILED';
  }
  if (
    name === 'BlobServiceNotAvailable' ||
    name === 'BlobServiceRateLimited' ||
    /Vercel Blob:/i.test(msg) ||
    /BlobError|BlobUnknownError/i.test(name) ||
    /BlobError|BlobUnknownError/i.test(msg)
  ) {
    return 'BLOB_UNAVAILABLE';
  }
  if (msg.includes('Google Drive bridge returned non-JSON')) return 'GDRIVE_NON_JSON';
  if (msg.includes('Google Drive bridge error') || name === 'AbortError' || name === 'TimeoutError') {
    return 'GDRIVE_BRIDGE_ERROR';
  }
  if (code === 'ENOENT' || causeCode === 'ENOENT') return 'SEED_OR_FILE_MISSING';
  if (
    /fetch failed/i.test(msg) ||
    ['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'].includes(code) ||
    ['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'].includes(causeCode)
  ) {
    return 'NETWORK_FETCH_FAILED';
  }
  if (code === 'ERR_BUFFER_TOO_LARGE') return 'DECOMPRESS_TOO_LARGE';
  if (code === 'Z_DATA_ERROR' || code === 'Z_BUF_ERROR') return 'DECOMPRESS_DATA_ERROR';
  if (name === 'SyntaxError' || internalError instanceof SyntaxError) return 'JSON_PARSE_ERROR';
  return 'INTERNAL_ERROR';
}

export function isStorageUnavailableError(internalError) {
  return STORAGE_UNAVAILABLE_CODES.has(classifySafeErrorCode(internalError));
}

/**
 * Masked Error Dispatcher (CWE-209 - Zero Internal Stack Trace Leakage)
 */
export function sendSanitizedError(res, statusCode, publicMessage, internalError = null) {
  const body = {
    success: false,
    error: publicMessage,
    timestamp: new Date().toISOString()
  };
  if (internalError) {
    const code = classifySafeErrorCode(internalError);
    body.code = code;
    const stage =
      typeof internalError?.stage === 'string' && SAFE_STAGE_REGEX.test(internalError.stage)
        ? internalError.stage
        : null;
    if (code === 'INTERNAL_ERROR' && stage) {
      body.stage = stage;
    }
    console.error('[api-error]', code, stage || '-', internalError?.name || 'Error');
  }
  return res.status(statusCode).json(body);
}

// ============================================================================
// SERVER-SIDE SESSION COOKIES & PASSWORD HASHING (OWASP A02 / A07 / CWE-328)
// ============================================================================
export const SESSION_COOKIE_NAME = 'cj_session';
let devEphemeralSecret = null;

function getSessionSecret() {
  const configured = String(process.env.SESSION_SECRET || '').trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET is required in production environment.');
  }
  if (!devEphemeralSecret) {
    // Ephemeral process secret for offline dev/test only (never hardcoded static secret)
    devEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralSecret;
}

export function parseCookies(req) {
  const raw = req?.headers?.cookie;
  if (!raw || typeof raw !== 'string') return {};
  const cookies = {};
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function signSessionToken(payloadObj, ttlSeconds = 43200) {
  const secret = getSessionSecret();
  const body = {
    ...payloadObj,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  try {
    if (!token || typeof token !== 'string' || token.length > 4096) return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const encoded = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!encoded || !sig) return null;

    const secret = getSessionSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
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

export function verifySessionCookie(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(token);
}

export function setSessionCookie(res, token, maxAgeSeconds = 43200) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (isProd) parts.push('Secure');
  const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
  const cookieVal = parts.join('; ');
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieVal]);
  } else if (existing) {
    res.setHeader('Set-Cookie', [existing, cookieVal]);
  } else {
    res.setHeader('Set-Cookie', cookieVal);
  }
}

export function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function generateTemporaryPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%^&*';
  let pwd = '';
  const bytes = crypto.randomBytes(16);
  for (let i = 0; i < 16; i++) {
    pwd += chars[bytes[i] % chars.length];
  }
  return pwd.slice(0, 12);
}

export function hashPassword(password, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordHash(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(String(password), String(salt), 64);
    const expectedBuf = Buffer.from(String(expectedHash), 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function verifyAuthorizedAdminOrSession(req) {
  if (verifyAdminAuthorization(req)) return true;
  const session = verifySessionCookie(req);
  return Boolean(session && session.role === 'admin');
}
