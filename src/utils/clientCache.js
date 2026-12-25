/**
 * IndexedDB Cloud State Cache & Browser Gzip Compression Utilities
 * Replaces 5 MB localStorage data storage with high-capacity IndexedDB cache
 * paired with Private Vercel Blob authoritative persistence.
 */

const DB_NAME = 'CenturyJoyCloudCache_v2';
const DB_VERSION = 1;
const STORE_NAME = 'state';

function openCacheDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

export async function readCloudCache(cacheKey) {
  if (!cacheKey) return null;
  try {
    const db = await openCacheDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(cacheKey);
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function writeCloudCache(cacheKey, payload) {
  if (!cacheKey || !payload) return;
  try {
    const db = await openCacheDb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        key: cacheKey,
        versions: payload.versions || {},
        data: payload.data || {},
        updatedAt: payload.updatedAt || new Date().toISOString()
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal: cache miss simply refetches on next login
  }
}

export async function clearCloudCache(cacheKey = null) {
  try {
    const db = await openCacheDb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (cacheKey) {
        store.delete(cacheKey);
      } else {
        store.clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore cleanup errors
  }
}

function uint8ToBase64(bytes) {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary);
}

/**
 * Compresses large upload arrays/objects with native browser gzip CompressionStream
 * so Excel imports stay well below Vercel Serverless 4.5 MB request body limits.
 */
export async function compressPayloadForUpload(value) {
  if (typeof CompressionStream === 'undefined') {
    return { compressed: false, data: value };
  }
  try {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(value));
    const stream = new Blob([jsonBytes]).stream().pipeThrough(new CompressionStream('gzip'));
    const ab = await new Response(stream).arrayBuffer();
    return {
      compressed: true,
      gzBase64: uint8ToBase64(new Uint8Array(ab))
    };
  } catch {
    return { compressed: false, data: value };
  }
}
