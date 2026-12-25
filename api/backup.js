// api/backup.js
// Daily Full-Data Backup & Restore API (Super Admin + Vercel Cron + Rule 22/23)

import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  sanitizePayload,
  sendSanitizedError,
  verifySessionCookie,
  constantTimeCompare
} from './_security.js';
import {
  listBackups,
  createFullBackupSnapshot,
  getBackupSnapshot,
  restoreFullBackupSnapshot
} from './_store.js';

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const clientIp = getTrustedClientIp(req);
  const rateLimit = checkRateLimit(`backup_ip_${clientIp}`, 40, 60000);
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return res.status(429).json({ error: 'Too many requests.' });
  }

  try {
    // 1. Handle scheduled Vercel Cron trigger (GET /api/backup?action=cron)
    if (req.method === 'GET' && req.query?.action === 'cron') {
      const cronSecret = String(process.env.CRON_SECRET || '').trim();
      const authHeader = String(req.headers.authorization || '').trim();
      const isVercelCron = req.headers['x-vercel-cron'] === '1';
      const isValidCron = cronSecret
        ? constantTimeCompare(authHeader, `Bearer ${cronSecret}`)
        : isVercelCron;

      const sessionUser = verifySessionCookie(req);
      if (!isValidCron && sessionUser?.role !== 'admin') {
        return res.status(401).json({ error: 'Unauthorized cron or backup request.' });
      }

      const result = await createFullBackupSnapshot({
        trigger: 'cron',
        createdBy: sessionUser?.email || 'vercel-cron',
        onlyIfMissingToday: true
      });
      return res.status(200).json({ ok: true, ...result });
    }

    // 2. All interactive backup/restore endpoints require authenticated Super Admin
    const sessionUser = verifySessionCookie(req);
    if (!sessionUser || sessionUser.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Super Admin access required for backups.' });
    }

    if (req.method === 'GET') {
      if (req.query?.action === 'download' && req.query?.id) {
        const snapshot = await getBackupSnapshot(String(req.query.id));
        if (!snapshot) {
          return res.status(404).json({ error: 'Backup snapshot not found.' });
        }
        return res.status(200).json({ ok: true, snapshot });
      }

      const backups = await listBackups();
      return res.status(200).json({ ok: true, backups });
    }

    if (req.method === 'POST') {
      if (!verifyWatermarkIntegrityHeader(req)) {
        return res.status(403).json({ error: 'Integrity verification failed (Rule 22).' });
      }

      const body = sanitizePayload(req.body || {});
      const action = String(body.action || 'create');
      const actor = sessionUser.email || sessionUser.name || 'admin';

      if (action === 'ensure_daily') {
        const result = await createFullBackupSnapshot({
          trigger: 'auto',
          createdBy: actor,
          onlyIfMissingToday: true
        });
        return res.status(200).json({ ok: true, ...result });
      }

      if (action === 'create') {
        const result = await createFullBackupSnapshot({
          trigger: 'manual',
          createdBy: actor,
          onlyIfMissingToday: false
        });
        return res.status(200).json({ ok: true, ...result });
      }

      if (action === 'restore') {
        const backupId = String(body.backupId || '').trim();
        if (!backupId) {
          return res.status(400).json({ error: 'Missing backupId.' });
        }
        const result = await restoreFullBackupSnapshot(backupId, actor);
        return res.status(200).json({ ok: true, ...result });
      }

      return res.status(400).json({ error: 'Unsupported backup action.' });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    return sendSanitizedError(res, 500, 'Backup operation failed.', err);
  }
}
