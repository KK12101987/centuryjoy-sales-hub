/**
 * Century Joy Operations Suite — Google Drive Cloud Storage Bridge
 * Deploy at https://script.google.com as a Web App:
 *   - Execute as: Me (your Google account)
 *   - Who has access: Anyone (requests are authenticated via BRIDGE_SECRET)
 *
 * Step 1: Paste this code into Code.gs
 * Step 2: Select `setupBridge` from the toolbar and click Run once -> copy the printed BRIDGE_SECRET
 * Step 3: Deploy -> New deployment -> Web app -> copy the Web App URL
 * Step 4: Add GDRIVE_BRIDGE_URL and GDRIVE_BRIDGE_SECRET to Vercel Environment Variables
 */

const DEFAULT_FOLDER_NAME = 'CenturyJoy_Cloud_Store';

function setupBridge() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('BRIDGE_SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('BRIDGE_SECRET', secret);
  }
  const folder = getOrCreateStoreFolder_();
  Logger.log('=== COPY THESE TO VERCEL ENVIRONMENT VARIABLES ===');
  Logger.log('GDRIVE_BRIDGE_SECRET = ' + secret);
  Logger.log('Google Drive Folder ID = ' + folder.getId() + ' (' + folder.getName() + ')');
}

function getOrCreateStoreFolder_() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('FOLDER_ID');
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {}
  }
  const existing = DriveApp.getFoldersByName(DEFAULT_FOLDER_NAME);
  if (existing.hasNext()) {
    const f = existing.next();
    props.setProperty('FOLDER_ID', f.getId());
    return f;
  }
  const created = DriveApp.createFolder(DEFAULT_FOLDER_NAME);
  props.setProperty('FOLDER_ID', created.getId());
  return created;
}

function sanitizeFileName_(pathname) {
  return String(pathname || '').replace(/\//g, '__').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function computeSha1Hex_(bytes) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, bytes);
  return digest
    .map(function (b) {
      const v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut_({ ok: true, service: 'CenturyJoy Google Drive Storage Bridge' });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const expectedSecret = PropertiesService.getScriptProperties().getProperty('BRIDGE_SECRET');
    if (!expectedSecret || body.secret !== expectedSecret) {
      return jsonOut_({ ok: false, code: 'UNAUTHORIZED', error: 'Invalid bridge secret.' });
    }

    const action = body.action;
    if (action === 'ping') {
      return jsonOut_({ ok: true, pong: true });
    }

    const safeName = sanitizeFileName_(body.pathname);
    if (!safeName) {
      return jsonOut_({ ok: false, code: 'BAD_REQUEST', error: 'Missing pathname.' });
    }

    const folder = getOrCreateStoreFolder_();

    if (action === 'read') {
      const files = folder.getFilesByName(safeName);
      let newestFile = null;
      let newestTime = -1;
      while (files.hasNext()) {
        const f = files.next();
        if (!f.isTrashed()) {
          const ts = f.getLastUpdated().getTime();
          if (ts >= newestTime) {
            newestTime = ts;
            newestFile = f;
          }
        }
      }
      if (!newestFile) {
        return jsonOut_({ ok: true, exists: false });
      }
      const bytes = newestFile.getBlob().getBytes();
      return jsonOut_({
        ok: true,
        exists: true,
        base64: Utilities.base64Encode(bytes),
        etag: computeSha1Hex_(bytes)
      });
    }

    if (action === 'write') {
      const lock = LockService.getScriptLock();
      lock.waitLock(25000);
      try {
        const bytes = Utilities.base64Decode(String(body.base64 || ''));
        const contentType = String(body.contentType || 'application/octet-stream');
        const expectedEtag = body.expectedEtag || null;
        const files = folder.getFilesByName(safeName);
        const existingFiles = [];
        while (files.hasNext()) {
          const f = files.next();
          if (!f.isTrashed()) {
            existingFiles.push(f);
          }
        }
        existingFiles.sort(function (a, b) {
          return b.getLastUpdated().getTime() - a.getLastUpdated().getTime();
        });

        if (existingFiles.length > 0 && expectedEtag) {
          const curEtag = computeSha1Hex_(existingFiles[0].getBlob().getBytes());
          if (curEtag !== expectedEtag) {
            return jsonOut_({ ok: false, code: 'PRECONDITION_FAILED', error: 'ETag mismatch.' });
          }
        }

        const blob = Utilities.newBlob(bytes, contentType, safeName);
        const createdFile = folder.createFile(blob);
        const createdId = createdFile.getId();

        for (let i = 0; i < existingFiles.length; i++) {
          const prevFile = existingFiles[i];
          if (prevFile.getId() !== createdId) {
            prevFile.setTrashed(true);
          }
        }

        return jsonOut_({ ok: true, etag: computeSha1Hex_(bytes) });
      } finally {
        lock.releaseLock();
      }
    }

    return jsonOut_({ ok: false, code: 'BAD_REQUEST', error: 'Unsupported action.' });
  } catch (err) {
    return jsonOut_({ ok: false, code: 'INTERNAL_ERROR', error: String(err && err.message ? err.message : err) });
  }
}
