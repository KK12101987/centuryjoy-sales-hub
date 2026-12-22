// api/sync-governance.js
// Server-side endpoint to sync governance data to Google Drive
// Bypasses CSP by making the Google Apps Script call from Vercel server (not browser)

import { applyCorsHeaders, verifySessionCookie, sendSanitizedError, getTrustedClientIp, checkRateLimit, verifyWatermarkIntegrityHeader } from './_security.js';
import { readRawObject, writeRawObject, BLOB_PATHS, getStorageBackend } from './_store.js';
import fs from 'fs';
import path from 'path';

const PAYLOAD_PATH = path.join(process.cwd(), 'sync_governance_payload.json');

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
    // Read the pre-generated payload from committed file
    if (!fs.existsSync(PAYLOAD_PATH)) {
      return sendSanitizedError(res, 404, 'Payload file not found. Run sync_to_gdrive.py first.');
    }

    const payloadText = fs.readFileSync(PAYLOAD_PATH, 'utf8');
    const payload = JSON.parse(payloadText);

    // Validate payload structure
    if (!payload.base64 || payload.pathname !== 'state/governance.json.gz' || payload.action !== 'write') {
      return sendSanitizedError(res, 400, 'Invalid payload structure.');
    }

    // Verify storage backend is Google Drive
    const backend = getStorageBackend();
    if (backend !== 'gdrive') {
      return sendSanitizedError(res, 500, `Storage backend is ${backend}, expected gdrive. Check GDRIVE_BRIDGE_URL/SECRET.`);
    }

    // Send to Google Drive bridge (server-side, bypasses CSP)
    const bridgeUrl = process.env.GDRIVE_BRIDGE_URL;
    const bridgeSecret = process.env.GDRIVE_BRIDGE_SECRET;

    if (!bridgeUrl || !bridgeSecret) {
      return sendSanitizedError(res, 500, 'Google Drive bridge not configured (GDRIVE_BRIDGE_URL/SECRET missing).');
    }

    // Apps Script bridge expects secret in JSON body (body.secret), not Authorization header
    const bridgePayload = {
      ...payload,
      secret: bridgeSecret
    };

    const bridgeRes = await fetch(bridgeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(bridgePayload)
    });

    const bridgeResult = await bridgeRes.json();

    if (!bridgeRes.ok) {
      console.error('Bridge error:', bridgeResult);
      return sendSanitizedError(res, 500, `Bridge write failed: ${bridgeResult.error || 'Unknown error'}`);
    }

    // Also bump manifest
    const { bumpManifestVersions } = await import('./_store.js');
    await bumpManifestVersions(['governance']);

    // Parse the base64 to verify the content
    const jsonText = Buffer.from(payload.base64, 'base64').toString('utf8');
    const localGovData = JSON.parse(jsonText);

    const vibrantRms = (localGovData.rmDirectory || []).filter(
      (rm) => ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta'].includes(rm.rm_name)
    );

    return res.status(200).json({
      success: true,
      message: 'Governance data synced to Google Drive successfully',
      bridgeResponse: bridgeResult,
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