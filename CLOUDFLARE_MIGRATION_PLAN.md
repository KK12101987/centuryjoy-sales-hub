# Cloudflare Workers Migration Plan

## Overview
Migrating from Vercel Serverless Functions to Cloudflare Workers + KV Store to eliminate the 12-function Hobby plan limit and improve performance.

## Current Issues
- Vercel Hobby plan: Maximum 12 Serverless Functions
- Invalid/corrupted BLOB_READ_WRITE_TOKEN causing auth failures
- Blob store operations return 400 Bad Request

## Solution Architecture

### Frontend (Static Hosting)
- Build React app as static files
- Deploy to Cloudflare Pages (unlimited bandwidth)
- CDN edge caching for assets

### Backend (Cloudflare Workers)
- Convert all 10 API routes to Workers
- Replace `@vercel/blob` with Cloudflare KV Store
- Use KV for persistent storage (governance, tickets, telephony, etc.)

### KV Store Namespaces
```
GOVERNANCE     -> state__governance.json.gz
TICKETS        -> state__l2_tickets.json.gz
TELEPHONY      -> state__telephony.json.gz
QA_OPS         -> state__qa_ops.json.gz
SESSIONS       -> user sessions
```

## API Routes to Migrate

| Vercel Route | Cloudflare Worker |
|--------------|-------------------|
| api/auth.js | wrangler.toml routes |
| api/state.js | wrangler.toml routes |
| api/mutate.js | wrangler.toml routes |
| api/sync-governance.js | wrangler.toml routes |
| api/prod-consolidated.js | wrangler.toml routes |
| api/backup.js | wrangler.toml routes |
| api/audio-proxy.js | wrangler.toml routes |
| api/_security.js | Internal helper |
| api/_store.js | Internal helper |

## Migration Steps

### 1. Install Wrangler
```bash
npm install -g wrangler
```

### 2. Initialize Cloudflare Workers Project
```bash
cd e:\Kushal\ai projects\Century Joy Complete Dashboard
wrangler init century-joy-dashboard
```

### 3. Configure wrangler.toml
```toml
name = "century-joy-dashboard"
main = "src/index.js"
compatibility_date = "2024-01-01"

[[kv_namespaces]]
binding = "GOVERNANCE"
id = "" # Will be created

[[kv_namespaces]]
binding = "TICKETS"
id = "" # Will be created

# ... more namespaces
```

### 4. Create KV Namespaces
```bash
wrangler kv:namespace create "GOVERNANCE"
wrangler kv:namespace create "TICKETS"
wrangler kv:namespace create "TELEPHONY"
wrangler kv:namespace create "QA_OPS"
wrangler kv:namespace create "SESSIONS"
```

### 5. Migrate _store.js to Cloudflare KV
Key changes:
- Replace `get()` with `GOVERNANCE.get()`
- Replace `put()` with `GOVERNANCE.put()`
- Handle compression/decompression
- Add ETag concurrency control

### 6. Migrate API Routes
Each route needs:
- CORS headers for Cloudflare Workers
- KV store read/write operations
- Gzip compression support

### 7. Update Environment Variables
| Old (Vercel) | New (Cloudflare) |
|--------------|------------------|
| BLOB_STORE_ID | (Removed - uses KV) |
| BLOB_READ_WRITE_TOKEN | (Removed - uses KV) |
| SESSION_SECRET | SESSION_SECRET (same) |
| ADMIN_KEY | ADMIN_KEY (same) |

### 8. Deploy
```bash
wrangler deploy
```

## Quota Analysis

### Your Usage vs Cloudflare Free Tier
| Resource | Your Usage | Free Tier | Status |
|----------|------------|-----------|--------|
| Requests/Day | ~1,600 | 100,000 | ✅ 62x room |
| KV Reads/Day | ~800-1,600 | 500,000 | ✅ 300x room |
| KV Writes/Day | ~800 | 100,000 | ✅ 125x room |

## ETA
- Migration setup: 30 minutes
- Code migration: 90 minutes
- Testing: 30 minutes
- **Total: ~2.5 hours**

## Next Steps
1. Create Cloudflare account (if not already)
2. Run wrangler init
3. Migrate _store.js to use KV
4. Migrate each API route
5. Update CORS handling
6. Deploy and test