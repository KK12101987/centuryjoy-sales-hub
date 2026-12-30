// Decode the Google Bridge governance payload
import fs from 'fs';
import zlib from 'zlib';

// Read the sync payload
const payload = fs.readFileSync('sync_governance_payload.json', 'utf8');
const data = JSON.parse(payload);

const base64 = data.base64;
const buffer = Buffer.from(base64, 'base64');
const decompressed = zlib.gunzipSync(buffer);
const governance = JSON.parse(decompressed.toString());

console.log('=== GOVERNANCE SUMMARY ===');
console.log('Sync Version:', governance.governanceSyncVersion);
console.log('Public Modules Config:', governance.publicModulesConfig);
console.log('\n=== USERS ===');
governance.users.forEach(u => {
  console.log(`\n${u.name} (${u.email})`);
  console.log(`  Role: ${u.role}`);
  console.log(`  Status: ${u.status}`);
  if (u.permittedModules) {
    console.log(`  permittedModules: ${JSON.stringify(u.permittedModules)}`);
  }
  if (u.designation) console.log(`  Designation: ${u.designation}`);
});