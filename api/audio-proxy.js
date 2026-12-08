// api/audio-proxy.js
// Authenticated, origin-whitelisted proxy to stream Deepijatel .WAV recordings inline (avoiding forced downloads)

import { applyCorsHeaders, verifySessionCookie, sendSanitizedError } from './_security.js';

const ALLOWED_HOST = 'centuryply.deepijatel.in';

export default async function handler(req, res) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendSanitizedError(res, 405, `Method ${req.method} not allowed.`);
  }

  // Require authenticated session cookie
  const session = verifySessionCookie(req);
  if (!session) {
    return sendSanitizedError(res, 401, 'Authentication required to stream call recordings.');
  }

  const rawUrl = String(req.query?.url || '').trim();
  if (!rawUrl || rawUrl.length > 512) {
    return sendSanitizedError(res, 400, 'Valid recording URL is required.');
  }

  const normalized = rawUrl.replace(/^https?:\/\/172\.21\.21\.132\//i, `https://${ALLOWED_HOST}/`);
  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return sendSanitizedError(res, 400, 'Malformed recording URL.');
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname.toLowerCase() !== ALLOWED_HOST ||
    !parsed.pathname.startsWith('/calls/') ||
    parsed.pathname.includes('..') ||
    !/\.wav$/i.test(parsed.pathname)
  ) {
    return sendSanitizedError(res, 403, 'Recording URL is outside the permitted Deepijatel audio path.');
  }

  try {
    const fetchHeaders = {};
    if (req.headers?.range) {
      fetchHeaders.Range = String(req.headers.range);
    }

    const upstream = await fetch(parsed.toString(), {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: fetchHeaders
    });

    if (!upstream.ok && upstream.status !== 206) {
      return sendSanitizedError(res, upstream.status === 404 ? 404 : 502, 'Unable to retrieve call recording from dialer server.');
    }

    res.statusCode = upstream.status;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=300');

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    if (req.method === 'HEAD') {
      return res.end();
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.end(buf);
  } catch (err) {
    return sendSanitizedError(res, 502, 'Failed to stream recording from dialer server.', err);
  }
}
