// Check blob store configuration and try to fix
const fs = require('fs');

// Read .env.local fully
const envContent = fs.readFileSync('.env.local', 'utf8');

// Print all env vars related to blob
console.log('📋 All BLOB-related env vars from .env.local:');
const lines = envContent.split('\n');
lines.forEach((line, i) => {
  if (line.toUpperCase().includes('BLOB') || line.toUpperCase().includes('STORE')) {
    console.log(`  Line ${i + 1}: ${line}`);
  }
});

// Also check for any token-related vars
console.log();
console.log('📋 All token-related env vars:');
lines.forEach((line, i) => {
  if (line.toUpperCase().includes('TOKEN') || line.toUpperCase().includes('KEY')) {
    console.log(`  Line ${i + 1}: ${line}`);
  }
});

// Try to understand the BLOB_READ_WRITE_TOKEN issue
console.log();
console.log('🔍 BLOB_READ_WRITE_TOKEN analysis:');
const tokenMatch = envContent.match(/BLOB_READ_WRITE_TOKEN="([^"]*)"/);
if (tokenMatch) {
  const token = tokenMatch[1];
  console.log('  - Raw value in .env.local:', token);
  console.log('  - Length:', token.length);
  console.log('  - First 20 chars:', token.substring(0, 20));
  console.log('  - Looks like UUID?:', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token) ? 'YES' : 'NO');
  console.log('  - Looks like base64?:', /^[A-Za-z0-9+/]+={0,2}$/.test(token) ? 'YES' : 'NO');
}

// Check if there's a .env.production or .env.preview
console.log();
console.log('🔍 Checking for environment-specific env files...');
try {
  if (fs.existsSync('.env.production')) {
    console.log('  .env.production exists');
    const prodEnv = fs.readFileSync('.env.production', 'utf8');
    const prodTokenMatch = prodEnv.match(/BLOB_READ_WRITE_TOKEN="([^"]*)"/);
    if (prodTokenMatch) {
      console.log('  BLOB_READ_WRITE_TOKEN in production:', prodTokenMatch[1].substring(0, 20) + '...', '(' + prodTokenMatch[1].length + ' chars)');
    }
  }
} catch (e) {
  console.log('  .env.production does not exist');
}

try {
  if (fs.existsSync('.env.preview')) {
    console.log('  .env.preview exists');
  } else {
    console.log('  .env.preview does not exist');
  }
} catch (e) {
  console.log('  Error checking .env.preview');
}

// Summary of the issue
console.log();
console.log('📊 Summary:');
console.log('  1. VERCEL_OIDC_TOKEN: 1364 chars (valid OIDC token)');
console.log('  2. BLOB_STORE_ID: [SENSITIVE] (value hidden, may be governance-store)');
console.log('  3. BLOB_READ_WRITE_TOKEN: only 11 chars (PROBLEM - should be much longer)');
console.log('  4. The short BLOB_READ_WRITE_TOKEN (11 chars) is likely a placeholder');
console.log('  5. Need to get the real BLOB_READ_WRITE_TOKEN or use OIDC token properly');