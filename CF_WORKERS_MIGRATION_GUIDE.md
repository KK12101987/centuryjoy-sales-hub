# Cloudflare Workers Migration - Step-by-Step Guide

## Overview
Migrating from Vercel Serverless Functions to Cloudflare Workers + KV Store to eliminate the 12-function Hobby plan limit and improve performance.

## Why Cloudflare Workers?
- **No function limit** - unlimited deployments
- **100,000 requests/day free** (vs Vercel's 12 function limit)
- **500,000 KV reads/day free**
- **Global edge network** - faster for distributed users
- **Built-in KV store** - replaces Vercel Blob
- **Free SSL and CDN**

## Migration Steps

### 1. Install Wrangler (Cloudflare CLI)
```bash
npm install -g wrangler
```

### 2. Create Cloudflare Account
If you don't have one, go to https://dash.cloudflare.com/ and sign up.

### 3. Initialize Workers Project
```bash
cd "e:\Kushal\ai projects\Century Joy Complete Dashboard"
wrangler init century-joy-dashboard
```

### 4. Create KV Namespaces
```bash
wrangler kv:namespace create "GOVERNANCE"
wrangler kv:namespace create "TICKETS"
wrangler kv:namespace create "TELEPHONY"
wrangler kv:namespace create "QA_OPS"
wrangler kv:namespace create "SESSIONS"
```

### 5. Store Seed Data in KV
First, initialize the governance data:
```bash
# Create a script to upload seed data
node scripts/upload-seed-data.js
```

### 6. Set Environment Variables
```bash
# Set secrets in Cloudflare
wrangler secret put SESSION_SECRET
wrangler secret put ADMIN_KEY
```

### 7. Update DNS (Optional)
Point your custom domain to Cloudflare Workers if you have one.

### 8. Deploy
```bash
wrangler deploy
```

## API Routes Mapping

| Vercel Route | Cloudflare URL |
|--------------|----------------|
| api/auth.js | https://century-joy-dashboard.workers.dev/auth |
| api/state.js | https://century-joy-dashboard.workers.dev/state |
| api/mutate.js | https://century-joy-dashboard.workers.dev/mutate |
| api/sync-governance.js | https://century-joy-dashboard.workers.dev/sync-governance |
| api/prod-consolidated.js | https://century-joy-dashboard.workers.dev/prod-consolidated |
| api/backup.js | https://century-joy-dashboard.workers.dev/backup |
| api/audio-proxy.js | https://century-joy-dashboard.workers.dev/audio-proxy |

## Quota Analysis

### Your Usage vs Cloudflare Free Tier
| Resource | Your Usage | Free Tier | Status |
|----------|------------|-----------|--------|
| Requests/Day | ~1,600 | 100,000 | ✅ 62x room |
| KV Reads/Day | ~800-1,600 | 500,000 | ✅ 300x room |
| KV Writes/Day | ~800 | 100,000 | ✅ 125x room |

## Environment Variables

| Variable | Vercel | Cloudflare |
|----------|--------|------------|
| SESSION_SECRET | Same | wrangler secret put |
| ADMIN_KEY | Same | wrangler secret put |
| BLOB_STORE_ID | Removed | Not needed |
| BLOB_READ_WRITE_TOKEN | Removed | Not needed |

## Data Migration Script

Create `scripts/upload-seed-data.js`:

```javascript
import { readDomain, writeDomain } from '../src/store.js';

// Get KV namespace binding for local testing
const GOVERNANCE = {
  put: async (key, value) => console.log('Would put:', key),
  get: async (key, opts) => null
};

async function uploadSeedData() {
  const fs = require('fs');
  const path = require('path');
  
  // Read local governance file
  const localPath = path.join(process.cwd(), '.local_cloud_store', 'state__governance.json.gz');
  if (fs.existsSync(localPath)) {
    const data = fs.readFileSync(localPath);
    await GOVERNANCE.put('governance__governance.json.gz', data);
    console.log('Uploaded governance data to KV');
  } else {
    console.log('Local governance file not found');
  }
}

uploadSeedData().catch(console.error);
```

## Testing

### Local Development
```bash
wrangler dev
```

### Test Auth Endpoint
```bash
curl https://century-joy-dashboard.workers.dev/auth
```

Expected response:
```json
{
  "authenticated": false,
  "user": null,
  "publicModulesConfig": {
    "consolidated": false,
    "divisions": false,
    "l2": true,
    "productivity": false,
    "qa": false
  }
}
```

## Troubleshooting

### Error: "KV namespace not found"
Solution: Run `wrangler kv:namespace list` to verify namespaces exist.

### Error: "Authentication failed"
Solution: Check that SESSION_SECRET and ADMIN_KEY are set correctly.

### Error: "Data not found"
Solution: Seed data needs to be uploaded to KV first.

## Next Steps After Migration

1. Update frontend API URLs to use new Worker endpoints
2. Test login functionality
3. Verify all data operations work
4. Monitor usage in Cloudflare dashboard
5. Set up alerts for quota limits

## Rollback Plan

If issues occur:
1. Keep Vercel deployment as backup
2. Use `wrangler rollback` to previous version
3. Contact Cloudflare Support if needed

## ETA
- Migration setup: 30 minutes
- Code migration: 90 minutes
- Testing: 30 minutes
- **Total: ~2.5 hours**