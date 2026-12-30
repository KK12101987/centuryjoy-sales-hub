// Node.js script to compress governance_output.json and write to runtime location
import fs from 'fs';
import { createGzip } from 'zlib';
import path from 'path';

const governance = JSON.parse(fs.readFileSync('governance_output.json', 'utf8'));

// Compress to gzip format
const jsonString = JSON.stringify(governance, null, 2);
const gzip = createGzip();

const gzipBuffer = await new Promise((resolve, reject) => {
    const chunks = [];
    gzip.on('data', chunk => chunks.push(chunk));
    gzip.on('end', () => resolve(Buffer.concat(chunks)));
    gzip.on('error', reject);
    gzip.write(jsonString);
    gzip.end();
});

// Write to the local cloud store
const outputPath = path.join(process.cwd(), '.local_cloud_store', 'state__governance.json.gz');
fs.writeFileSync(outputPath, gzipBuffer);
console.log('Compressed file written to:', outputPath);
console.log('File size:', gzipBuffer.length, 'bytes');
console.log('Users count:', governance.users.length);

// Verify
const kushal = governance.users.find(u => u.name === 'Kushal Kar');
const suvra = governance.users.find(u => u.name === 'Suvra Sen');
const arindam = governance.users.find(u => u.name === 'Arindam Mitra');

console.log('\n=== Verification ===');
console.log('Kushal: email=' + kushal?.email + ', passwordChanged=' + kushal?.passwordChanged);
console.log('Suvra: email=' + suvra?.email + ', passwordChanged=' + suvra?.passwordChanged);
console.log('Arindam: email=' + arindam?.email + ', passwordChanged=' + arindam?.passwordChanged);