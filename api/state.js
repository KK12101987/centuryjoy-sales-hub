// api/state.js
// Authenticated Cloud Bootstrap & Incremental Delta Sync Endpoint
// Reads version manifest first to minimize Blob ops; scopes payloads strictly to authenticated user RBAC.

import {
  applyCorsHeaders,
  checkRateLimit,
  getTrustedClientIp,
  verifyWatermarkIntegrityHeader,
  sendSanitizedError,
  isStorageUnavailableError,
  verifySessionCookie
} from './_security.js';
import {
  getManifest,
  readDomain,
  sanitizeUserForClient,
  scopeBootstrapForUser
} from './_store.js';

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  if (!verifyWatermarkIntegrityHeader(req)) {
    return sendSanitizedError(
      res,
      403,
      'Security Exception: Access denied. Digital rights anti-tamper signature missing or invalid.'
    );
  }

  const clientIp = getTrustedClientIp(req);
  const rateLimit = checkRateLimit(`state_ip_${clientIp}`, 120, 60000);
  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return sendSanitizedError(res, 429, 'Sync rate limit exceeded. Please retry shortly.');
  }

  const session = verifySessionCookie(req);
  if (!session || !session.email || session.purpose !== 'session') {
    return sendSanitizedError(res, 401, 'Authentication required.');
  }

  try {
    const urlObj = new URL(req.url || '/api/state', 'http://localhost');
    const getParam = (k) => String(req.query?.[k] ?? urlObj.searchParams.get(k) ?? '');
    const force = getParam('force') === '1';
    const vTickets = getParam('vt');
    const vTele = getParam('vtel');
    const vQa = getParam('vqa');
    const vGov = getParam('vgov');

    const manifest = await getManifest();
    const vers = manifest.versions || {};

    // Always read governance to confirm live active user role/scope
    const { data: govData } = await readDomain('governance');
    const freshUser = (govData.users || []).find(
      (u) => (u.email || '').toLowerCase() === session.email.toLowerCase()
    );

    if (!freshUser || freshUser.status === 'suspended') {
      return sendSanitizedError(res, 401, 'Session user is inactive or missing.');
    }

    const needTickets = force || vTickets !== String(vers.tickets ?? '');
    const needTele = force || vTele !== String(vers.telephony ?? '');
    const needQa = force || vQa !== String(vers.qaOps ?? '');
    const needGov = force || vGov !== String(vers.governance ?? '');

    const rawBlobs = {};
    const fetches = [];

    if (needTickets) {
      fetches.push(readDomain('tickets').then((r) => { rawBlobs.tickets = r.data; }));
    }
    if (needTele) {
      fetches.push(readDomain('telephony').then((r) => { rawBlobs.telephony = r.data; }));
    }
    if (needQa) {
      fetches.push(readDomain('qaOps').then((r) => { rawBlobs.qaOps = r.data; }));
    }
    if (needGov) {
      rawBlobs.governance = govData;
    }

    await Promise.all(fetches);

    // Ensure dialerCalls scoping always has rmDirectory context
    const scopingInput = { ...rawBlobs, governance: govData };
    const scoped = scopeBootstrapForUser(freshUser, scopingInput);
    if (!needGov) {
      delete scoped.governance;
    }

    res.setHeader('Cache-Control', 'private, no-store, no-cache');
    return res.status(200).json({
      success: true,
      versions: vers,
      updatedAt: manifest.updatedAt,
      user: sanitizeUserForClient(freshUser),
      changed: {
        tickets: needTickets,
        telephony: needTele,
        qaOps: needQa,
        governance: needGov
      },
      data: scoped
    });
  } catch (err) {
    const storageUnavailable = isStorageUnavailableError(err);
    return sendSanitizedError(
      res,
      storageUnavailable ? 503 : 500,
      storageUnavailable
        ? 'Cloud storage service is currently unavailable. Please verify cloud storage configuration.'
        : 'Unable to load cloud operational state.',
      err
    );
  }
}
