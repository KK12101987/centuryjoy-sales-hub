// api/apr-archive.js
// Agent Performance Report (APR) File Archive API
// Upload, list, and download original APR/CSV files
// Security: RBAC + Rate Limiting + Rule 22 DRM Anti-Tamper

import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  sanitizePayload,
  sendSanitizedError,
  verifySessionCookie
} from './_security.js';
import {
  listAprArchives,
  saveAprArchive,
  getAprArchive
} from './_store.js';

export default async function handler(req, res) {
  if (applyCorsHeaders(req, res, ['GET', 'POST', 'OPTIONS'])) return;

  const clientIp = getTrustedClientIp(req);
  const rateLimitResult = checkRateLimit(clientIp, 40, 60000);
  if (!rateLimitResult.allowed) {
    return res.status(429).json({ error: 'Too many requests.' });
  }

  try {
    // 1. Verify authentication via session cookie
    const sessionUser = verifySessionCookie(req);
    if (!sessionUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    // 2. Check authorization - any authenticated user can access APR archives
    // (APR files are typically business data, not sensitive L2 financial data)
    const actorEmail = (sessionUser.email || '').toLowerCase().trim();

    // 3. Handle OPTIONS preflight
    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    // 4. GET requests - list archives or download specific archive
    if (req.method === 'GET') {
      // Download action: GET /api/apr-archive?action=download&id=<archiveId>
      if (req.query?.action === 'download' && req.query?.id) {
        const archiveId = String(req.query.id).trim();
        const archive = await getAprArchive(archiveId);
        
        if (!archive) {
          return res.status(404).json({ error: 'APR archive not found.' });
        }

        // Return the archive with base64 content for download
        return res.status(200).json({
          ok: true,
          archive: {
            id: archive.id,
            fileName: archive.fileName,
            mimeType: archive.mimeType,
            base64Content: archive.base64Content,
            uploadedAt: archive.uploadedAt,
            uploadedBy: archive.uploadedBy,
            rowCount: archive.rowCount,
            sizeBytes: archive.sizeBytes
          }
        });
      }

      // List action: GET /api/apr-archive
      const archives = await listAprArchives();
      return res.status(200).json({ ok: true, archives });
    }

    // 5. POST requests - upload/save APR archive
    if (req.method === 'POST') {
      // Rule 22 DRM verification required for mutations
      if (!verifyWatermarkIntegrityHeader(req)) {
        return res.status(403).json({ error: 'Integrity verification failed (Rule 22).' });
      }

      const body = sanitizePayload(req.body || {});
      const { fileName, mimeType, base64Content, rowCount } = body;

      if (!fileName || !base64Content) {
        return res.status(400).json({ error: 'Missing required fields: fileName, base64Content.' });
      }

      // Sanitize and validate inputs
      const safeFileName = String(fileName).slice(0, 200);
      const safeMimeType = String(mimeType || 'text/csv').slice(0, 120);
      const safeRowCount = Number(rowCount) || 0;

      try {
        const result = await saveAprArchive({
          fileName: safeFileName,
          mimeType: safeMimeType,
          base64Content,
          uploadedBy: actorEmail,
          rowCount: safeRowCount
        });

        return res.status(200).json({
          ok: true,
          archive: result.archive,
          archives: result.archives
        });
      } catch (saveErr) {
        return sendSanitizedError(res, 500, 'Failed to save APR archive.', saveErr);
      }
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    return sendSanitizedError(res, 500, 'APR archive operation failed.', err);
  }
}