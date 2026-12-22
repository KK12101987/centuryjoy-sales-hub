// api/sync-governance.js
// Server-side endpoint to sync governance data to Google Drive
// Bypasses CSP by making the Google Apps Script call from Vercel server (not browser)

import { applyCorsHeaders, verifySessionCookie, sendSanitizedError, getTrustedClientIp, checkRateLimit, verifyWatermarkIntegrityHeader } from './_security.js';
import { readRawObject, writeRawObject, BLOB_PATHS, getStorageBackend } from './_store.js';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const LOCAL_STORE_DIR = path.join(process.cwd(), '.local_cloud_store');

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

  // Check if user is admin
  const { data: govData } = await readRawObject(BLOB_PATHS.governance);
  if (!govData) {
    return sendSanitizedError(res, 500, 'Unable to load governance data for auth check.');
  }
  const freshUser = (govData.users || []).find(
    (u) => (u.email || '').toLowerCase() === session.email.toLowerCase()
  );
  if (!freshUser || freshUser.role !== 'admin') {
    return sendSanitizedError(res, 403, 'Admin access required for governance sync.');
  }

  try {
    // Read the corrected governance data from local store
    const localGovPath = path.join(LOCAL_STORE_DIR, 'state__governance.json.gz');
    if (!fs.existsSync(localGovPath)) {
      return sendSanitizedError(res, 404, 'Local governance file not found. Run fix script first.');
    }

    const rawBuf = fs.readFileSync(localGovPath);
    const jsonText = zlib.gunzipSync(rawBuf).toString('utf8');
    const localGovData = JSON.parse(jsonText);

    // Verify the Vibrant team corrections are present
    const vibrantRms = (localGovData.rmDirectory || []).filter(
      (rm) => ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta'].includes(rm.rm_name)
    );

    if (vibrantRms.length !== 3) {
      return sendSanitizedError(res, 400, 'Expected 3 Vibrant RMs in local data.');
    }

    const issues = [];
    for (const rm of vibrantRms) {
      if (rm.team_name !== 'Vibrant') issues.push(`${rm.rm_name}: team_name is "${rm.team_name}", expected "Vibrant"`);
      if (!rm.isPhysical) issues.push(`${rm.rm_name}: isPhysical is false, expected true`);
    }

    if (issues.length > 0) {
      return sendSanitizedError(res, 400, `Local data validation failed: ${issues.join('; ')}`);
    }

    // Write to Google Drive via bridge (server-side, bypasses CSP)
    const backend = getStorageBackend();
    if (backend !== 'gdrive') {
      return sendSanitizedError(res, 500, `Storage backend is ${backend}, expected gdrive. Check GDRIVE_BRIDGE_URL/SECRET.`);
    }

    const jsonBuf = Buffer.from(JSON.stringify(localGovData), 'utf8');
    const bodyBuf = zlib.gzipSync(jsonBuf, { level: 6 });

    const { etag } = await writeRawObject(BLOB_PATHS.governance, localGovData, 1);

    // Also bump manifest
    const { bumpManifestVersions } = await import('./_store.js');
    await bumpManifestVersions(['governance']);

    return res.status(200).json({
      success: true,
      message: 'Governance data synced to Google Drive successfully',
      etag,
      vibrantRms: vibrantRms.map(r => ({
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