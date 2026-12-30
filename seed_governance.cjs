// Seed governance blob to Vercel Blob storage
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

// Load the seed data and create governance.json
const initialData = JSON.parse(fs.readFileSync('src/data/initialData.json', 'utf8'));
const hierarchy = JSON.parse(fs.readFileSync('src/data/hierarchy.json', 'utf8'));
const rmDirectory = JSON.parse(fs.readFileSync('src/data/rmDirectory.json', 'utf8'));

// Create seed users with precomputed hashes for kushal.centuryply@gmail.com
function createSeedUsers() {
  const profiles = [
    { name: 'Kushal Kar', email: 'kushal.centuryply@gmail.com', role: 'admin', designation: 'Developer & Super Admin (Full Access)' }
  ];
  
  return profiles.map(p => {
    const emailLower = p.email.toLowerCase();
    // Use precomputed hash for kushal.centuryply@gmail.com
    const precomputed = {
      'kushal.centuryply@gmail.com': { salt: '7fb84b872958104ef67af87c0f747293', hash: 'a99c28933bf3edf04dfb1d405fd2ee03cd51834768e18ebaba648eab7ec0297695a4e23c91e3e26ec62ec3e45b248eac008c7322def843796b5d36b39195e007' }
    }[emailLower];
    
    const rawPwd = precomputed ? undefined : 'temp123';
    const cred = precomputed || { salt: crypto.randomBytes(16).toString('hex'), hash: crypto.pbkdfSync(rawPwd, precomputed ? undefined : crypto.randomBytes(16).toString('hex'), 100000, 64).toString('base64') };
    return {
      ...p,
      status: 'active',
      mustChangePassword: true,
      passwordChanged: false,
      passwordSalt: cred.salt,
      passwordHash: cred.hash
    };
  });
}

const users = createSeedUsers();
const governance = {
  governanceSyncVersion: '2026-12-15-test',
  users,
  loginLogs: [],
  hierarchy,
  rmDirectory,
  customTeams: [],
  removedTeams: [],
  lastOffboardAction: null,
  publicModulesConfig: {
    consolidated: false,
    divisions: false,
    l2: true,
    productivity: false,
    qa: false,
    qc_insights: false,
    training: true
  }
};

// Write and gzip
const jsonBuf = Buffer.from(JSON.stringify(governance), 'utf8');
const gzBuf = zlib.gzipSync(jsonBuf, { level: 6 });
fs.writeFileSync('governance_seed.json.gz', gzBuf);
console.log('Created governance_seed.json.gz, size:', gzBuf.length, 'bytes');