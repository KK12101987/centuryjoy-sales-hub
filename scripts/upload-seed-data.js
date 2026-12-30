import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Cloudflare KV Seed Upload Script
// Reads from src/data/, compresses with gzip, and uploads to the 5 KV namespaces via Cloudflare API

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

// Namespace IDs from environment or wrangler.toml
const NAMESPACES = {
  GOVERNANCE: process.env.KV_GOVERNANCE_ID || 'd899a59f-8f4c-4c9d-9c9d-8f4c4c9d9c9d',
  TICKETS: process.env.KV_TICKETS_ID || 'd899a59f-8f4c-4c9d-9c9d-8f4c4c9d9c9e',
  TELEPHONY: process.env.KV_TELEPHONY_ID || 'd899a59f-8f4c-4c9d-9c9d-8f4c4c9d9c9f',
  QA_OPS: process.env.KV_QA_OPS_ID || 'd899a59f-8f4c-4c9d-9c9d-8f4c4c9d9ca0',
  SESSIONS: process.env.KV_SESSIONS_ID || 'd899a59f-8f4c-4c9d-9c9d-8f4c4c9d9ca1'
};

// Mapping of files to namespaces and keys
const MAPPINGS = [
  { namespace: 'GOVERNANCE', file: 'hierarchy.json', key: 'hierarchy' },
  { namespace: 'GOVERNANCE', file: 'rosterSeed.json', key: 'roster' },
  { namespace: 'GOVERNANCE', file: 'rmDirectory.json', key: 'rm_directory' },
  { namespace: 'TICKETS', file: 'initialData.json.gz', key: 'initial_data' }, // Prefer gzipped if available
  { namespace: 'TICKETS', file: 'novemberData.json', key: 'november_data' },
  { namespace: 'TELEPHONY', file: 'seedTelephony.json', key: 'telephony' },
  { namespace: 'TELEPHONY', file: 'seedDialerData.json', key: 'dialer' },
  { namespace: 'QA_OPS', file: 'seedQaAudits.json', key: 'qa_audits' },
  { namespace: 'SESSIONS', file: null, key: 'active_sessions' } // SESSIONS might be empty initially
];

async function uploadToKV(namespaceId, key, buffer) {
  if (!ACCOUNT_ID || !API_TOKEN) {
    console.warn(`[Mock] Would upload key "${key}" to namespace "${namespaceId}" (${buffer.length} bytes gzipped)`);
    return true;
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/storage/kv/namespaces/${namespaceId}/values/${key}`;
  
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: buffer
  });

  const result = await response.json();
  if (!result.success) {
    throw new Error(`Failed to upload ${key}: ${JSON.stringify(result.errors)}`);
  }
  return true;
}

async function main() {
  const dataDir = path.join(process.cwd(), 'src', 'data');
  console.log(`Reading seed data from ${dataDir}...`);

  if (!fs.existsSync(dataDir)) {
    console.error(`Data directory not found: ${dataDir}`);
    process.exit(1);
  }

  for (const mapping of MAPPINGS) {
    let buffer;
    
    if (mapping.file) {
      const filePath = path.join(dataDir, mapping.file);
      const altFilePath = filePath.endsWith('.gz') ? filePath.slice(0, -3) : filePath + '.gz';

      let targetPath = null;
      let isAlreadyGzipped = false;

      if (fs.existsSync(filePath)) {
        targetPath = filePath;
        isAlreadyGzipped = filePath.endsWith('.gz');
      } else if (fs.existsSync(altFilePath)) {
        targetPath = altFilePath;
        isAlreadyGzipped = altFilePath.endsWith('.gz');
      }

      if (!targetPath) {
        console.warn(`Warning: File for key "${mapping.key}" not found (checked ${filePath} and ${altFilePath})`);
        continue;
      }

      console.log(`Processing ${path.basename(targetPath)} for namespace ${mapping.namespace} (key: ${mapping.key})...`);
      const fileBuffer = fs.readFileSync(targetPath);

      if (isAlreadyGzipped) {
        buffer = fileBuffer;
        console.log(`  -> Already gzipped (${buffer.length} bytes)`);
      } else {
        buffer = zlib.gzipSync(fileBuffer);
        console.log(`  -> Compressed from ${fileBuffer.length} to ${buffer.length} bytes`);
      }
    } else {
      const dummyData = JSON.stringify({ initialized_at: new Date().toISOString(), sessions: [] });
      buffer = zlib.gzipSync(Buffer.from(dummyData));
      console.log(`Processing dummy data for namespace ${mapping.namespace} (key: ${mapping.key})...`);
    }

    const namespaceId = NAMESPACES[mapping.namespace];
    if (!namespaceId) {
      console.error(`Namespace ID for ${mapping.namespace} is not defined!`);
      continue;
    }

    try {
      await uploadToKV(namespaceId, mapping.key, buffer);
      console.log(`  -> Successfully uploaded key "${mapping.key}" to ${mapping.namespace}`);
    } catch (err) {
      console.error(`  -> Error uploading ${mapping.key}:`, err.message);
    }
  }

  console.log('Seed data upload process completed.');
}

main().catch(err => {
  console.error('Fatal error in upload script:', err);
  process.exit(1);
});
