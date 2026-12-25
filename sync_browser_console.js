// Run this in browser console on the deployed app while signed in as Super Admin.
// Never embed GDRIVE_BRIDGE_URL or GDRIVE_BRIDGE_SECRET in client scripts.

(async () => {
  const wmEl =
    document.getElementById('antigravity-watermark-kushalkar') ||
    document.getElementById('antigravity-watermark-kushalkar-anchor');
  if (!wmEl) {
    throw new Error('Author watermark element not found in DOM.');
  }

  const watermarkText = (wmEl.textContent || '').trim();
  const digestBuf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${watermarkText}:centuryjoy:drm-anti-tamper:2026`)
  );
  const integrityToken = Array.from(new Uint8Array(digestBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const r = await fetch('/api/sync-governance', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CJ-Integrity-Token': integrityToken
    }
  });
  const text = await r.text();
  try {
    console.log('Sync result:', { status: r.status, body: JSON.parse(text) });
  } catch {
    console.log('Sync result:', { status: r.status, body: text });
  }
})().catch((err) => console.error('Sync error:', err));
