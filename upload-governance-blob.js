#!/usr/bin/env node
/**
 * Script to upload governance blob to Vercel Blob storage
 * This script uses the VERCEL_OIDC_TOKEN to authenticate
 */

import { put } from '@vercel/blob';
import fs from 'fs';
import zlib from 'zlib';

async function uploadGovernanceBlob() {
  const storeId = process.env.BLOB_STORE_ID || 'governance-store';
  const governanceJsonPath = process.cwd() + '/governance_seed.json';
  const blobPath = 'state/governance.json.gz';
  
  console.log('Reading governance data from:', governanceJsonPath);
  const governanceData = JSON.parse(fs.readFileSync(governanceJsonPath, 'utf8'));
  console.log('Governance data loaded, users:', governanceData.users?.length);
  
  // Convert to gzipped buffer
  const jsonBuffer = Buffer.from(JSON.stringify(governanceData), 'utf8');
  const gzippedBuffer = zlib.gzipSync(jsonBuffer, { level: 6 });
  console.log('Compressed to', gzippedBuffer.length, 'bytes');
  
  console.log('Uploading to:', blobPath, 'in store:', storeId);
  const result = await put(blobPath, gzippedBuffer, {
    access: 'private',
    contentType: 'application/gzip',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
    storeId: storeId
  });
  
  console.log('Upload successful! ETag:', result.etag);
  return result;
}

uploadGovernanceBlob()
  .then(() => {
    console.log('Done!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Upload failed:', err.message);
    console.error(err.stack);
    process.exit(1);
  });