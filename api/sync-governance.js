// api/sync-governance.js
// Server-side endpoint to sync governance data to Google Drive
// Bypasses CSP by making the Google Apps Script call from Vercel server (not browser)

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { applyCorsHeaders, verifySessionCookie, sendSanitizedError, getTrustedClientIp, checkRateLimit, verifyWatermarkIntegrityHeader } from './_security.js';
import { readDomain, writeRawObject, bumpManifestVersions, BLOB_PATHS, getStorageBackend, MAX_DECOMPRESSED_BYTES } from './_store.js';

const PAYLOAD_PATH = path.join(process.cwd(), 'sync_governance_payload.json');
const MAX_PAYLOAD_BASE64_LEN = 4 * 1024 * 1024;

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  // Verify watermark integrity (anti-tamper)
  if (!verifyWatermarkIntegrityHeader(req)) {
    return sendSanitizedError(
      res,
      403,
      'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
    );
  }

  // Rate limiting
  const clientIp = getTrustedClientIp(req);
  const rateLimit = checkRateLimit(`sync_gov_ip_${clientIp}`, 10, 60000);
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return sendSanitizedError(res, 429, 'Sync rate limit exceeded. Please retry shortly.');
  }

  // Require admin authentication
  const session = verifySessionCookie(req);
  if (!session || !session.email || session.purpose !== 'session') {
    return sendSanitizedError(res, 401, 'Authentication required.');
  }

  try {
    // Check if user is admin via readDomain (handles cold-boot/null safely)
    const { data: govData } = await readDomain('governance', { forceFresh: true });
    if (!govData) {
      return sendSanitizedError(res, 500, 'Unable to load governance data for auth check.');
    }
    const freshUser = (govData.users || []).find(
      (u) => (u.email || '').toLowerCase() === session.email.toLowerCase()
    );
    if (!freshUser || freshUser.role !== 'admin') {
      return sendSanitizedError(res, 403, 'Admin access required for governance sync.');
    }

    // Read the pre-generated payload from committed file
    if (!fs.existsSync(PAYLOAD_PATH)) {
      return sendSanitizedError(res, 404, 'Payload file not found. Run sync_to_gdrive.py first.');
    }

    const payloadText = fs.readFileSync(PAYLOAD_PATH, 'utf8');
    const payload = JSON.parse(payloadText);

    // Validate payload structure
    if (!payload.base64 || typeof payload.base64 !== 'string' || payload.base64.length > MAX_PAYLOAD_BASE64_LEN || payload.pathname !== BLOB_PATHS.governance || payload.action !== 'write') {
      return sendSanitizedError(res, 400, 'Invalid payload structure.');
    }

    // Decompress (supports RFC 1952 GZIP and RFC 1950 ZLIB) with strict 16 MB output bound before parsing
    const compressedBuf = Buffer.from(payload.base64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    const decompressedBuf = zlib.unzipSync(compressedBuf, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
    const localGovData = JSON.parse(decompressedBuf.toString('utf8'));

    // Verify storage backend is Google Drive
    const backend = getStorageBackend();
    if (backend !== 'gdrive') {
      return sendSanitizedError(res, 500, `Storage backend is ${backend}, expected gdrive. Check GDRIVE_BRIDGE_URL/SECRET.`);
    }

    // Write via writeRawObject so RFC 1952 GZIP encoding, non-JSON bridge error handling, and warm cache invalidation apply
    const writeResult = await writeRawObject(
      BLOB_PATHS.governance,
      localGovData,
      payload.expectedEtag ? String(payload.expectedEtag) : null
    );

    await bumpManifestVersions(['governance']);

    const vibrantRms = (localGovData.rmDirectory || []).filter(
      (rm) => ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta'].includes(rm.rm_name)
    );

    return res.status(200).json({
      success: true,
      message: 'Governance data synced to Google Drive successfully',
      etag: writeResult?.etag || null,
      vibrantRms: vibrantRms.map((r) => ({
        name: r.rm_name,
        dialerId: r.dialer_id,
        team: r.team_name,
        isPhysical: r.isPhysical
      }))
    });
  } catch (err) {
    console.error('Sync governance error:', err);
    return sendSanitizedError(res, 500, 'Failed to sync governance data to Google Drive.', err);
  }
}