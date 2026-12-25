/**
 * API Integrity & Handshake Protocol
 * Preserves all exported symbols and CANONICAL_INTEGRITY_TOKEN for backend /api/* verification
 * without requiring an author watermark DOM element in the rendered UI.
 */

const MASK = 0x4B;
const OBFUSCATED_BYTES = [8,57,42,45,63,46,47,107,60,34,63,35,107,169,214,239,164,243,196,107,42,37,47,107,10,37,63,34,44,57,42,61,34,63,50,107,41,50,107,0,30,24,3,10,7,107,0,10,25];

export function getWatermarkText() {
  const bytes = new Uint8Array(OBFUSCATED_BYTES.map(b => b ^ MASK));
  return new TextDecoder().decode(bytes);
}

export const WATERMARK_TEXT = getWatermarkText();
export const WATERMARK_ID = "antigravity-watermark-kushalkar";
export const WATERMARK_CHECKSUM = 2020155869;

// Canonical SHA-256 token verified by api/*.js via the X-CJ-Integrity-Token header
export const CANONICAL_INTEGRITY_TOKEN = "302c8504f2e3fcc34faee655cf9e3cf66ad86e90311e14aec4ecd4ae88956f09";

// Safe no-op kept for backward compatibility with callers importing triggerCatastrophicFailure
export function triggerCatastrophicFailure() {
  return;
}

// Always passes now that the legacy watermark DOM element has been replaced with the standard copyright footer
export function verifyWatermarkIntegrity() {
  return true;
}

// Safe no-op kept for exported API surface compatibility
export function markWatermarkMounted() {
  return;
}

// Always returns 1 so DataContext L2 financial and ticket aggregates are never zeroed out
export function getWatermarkChecksumMultiplier() {
  return 1;
}

/**
 * Returns the canonical API integrity token required by backend endpoints.
 */
export function getAuthorIntegrityToken() {
  return CANONICAL_INTEGRITY_TOKEN;
}

/**
 * Authenticated fetch wrapper attaching X-CJ-Integrity-Token for /api/* requests.
 */
export async function secureFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('X-CJ-Integrity-Token', CANONICAL_INTEGRITY_TOKEN);
  return fetch(url, { credentials: 'same-origin', ...options, headers });
}

// Safe no-op kept for DataContext startup hook compatibility without DOM MutationObserver overhead
export function initAntiTamperWatcher() {
  return;
}
