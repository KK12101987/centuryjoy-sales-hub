// api/apr-archive.js
// Original APR File Archive & Download API (Rule 22/23 compliant)

import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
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
  if (!checkRateLimit(clientIp, 40, 60000)) {
    return res.status(429).json({ error: 'Too many requests.' });
  }

  try {
    const sessionUser = verifySessionCookie(req);
    if (!sessionUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (req.method === 'GET') {
      if (req.query?.action === 'download' && req.query?.id) {
        const archive = await getAprArchive(String(req.query.id));
        if (!archive) {
          return res.status(404).json({ error: 'Archived APR file not found.' });
        }
        return res.status(200).json({ ok: true, archive });
      }
      const archives = await listAprArchives();
      return res.status(200).json({ ok: true, archives });
    }

    if (req.method === 'POST') {
      if (!verifyWatermarkIntegrityHeader(req)) {
        return res.status(403).json({ error: 'Integrity verification failed (Rule 22).' });
      }
      const canUpload = sessionUser.role === 'admin' || Boolean(sessionUser.canUploadTelephony);
      if (!canUpload) {
        return res.status(403).json({ error: 'Forbidden: Telephony upload permission required.' });
      }

      const body = req.body || {};
      const result = await saveAprArchive({
        fileName: body.fileName,
        mimeType: body.mimeType,
        base64Content: body.base64Content,
        uploadedBy: sessionUser.name || sessionUser.email || 'uploader',
        rowCount: body.rowCount
      });
      return res.status(200).json({ ok: true, ...result });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    return sendSanitizedError(res, err, 500, 'APR archive operation failed.');
  }
}
