# Cloudflare Workers Migration - Complete Documentation

## Executive Summary

**Problem:** Vercel Hobby Plan limit of 12 Serverless Functions is blocking deployment.

**Solution:** Migrate to Cloudflare Workers (unlimited functions) + KV Store (unlimited storage).

**ETA:** 2.5 hours total

## Files Created

| File | Purpose |
|------|---------|
| `wrangler.toml` | Cloudflare Workers configuration |
| `src/index.js` | Single Worker handling all API routes |
| `src/store.js` | KV Store implementation |
| `package-workers.json` | Workers package.json |
| `CF_WORKERS_MIGRATION_GUIDE.md` | Step-by-step migration guide |
| `CLOUDFLARE_MIGRATION_PLAN.md` | Detailed technical plan |
| `scripts/upload-seed-data.js` | Seed data upload utility |

## Architecture Comparison

### Before (Vercel)
```
┌─────────────────────────────────────────┐
│ Vercel Hobby Plan (12 function limit) │
├─────────────────────────────────────────┤
│ api/auth.js           → Serverless Fn │
│ api/state.js          → Serverless Fn │
│ api/mutate.js           → Serverless Fn │
│ api/sync-governance.js  → Serverless Fn │
│ api/prod-consolidated.js → Serverless Fn│
│ api/backup.js           → Serverless Fn │
│ api/audio-proxy.js      → Serverless Fn │
│ _security.js          → Internal      │
│ _store.js               → Internal      │
│ TOTAL: 10 functions (at limit!)       │
└─────────────────────────────────────────┘
```

### After (Cloudflare Workers)
```
┌─────────────────────────────────────────┐
│ Cloudflare Workers                    │
├─────────────────────────────────────────┤
│ src/index.js → Single Worker         │
│   - Routes: /auth, /state, /mutate... │
│   - NO FUNCTION LIMIT!                │
│                                       │
│ KV Store (GOVERNANCE namespace)       │
│   - governance__governance.json.gz   │
│   - governance__l2_tickets.json.gz   │
│   - governance__telephony.json.gz    │
└─────────────────────────────────────────┘
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/auth` | GET, POST | User authentication & session management |
| `/state` | GET | Read governance and tickets state |
| `/mutate` | POST | Data mutations (tickets, telephony, etc.) |
| `/sync-governance` | POST | Sync governance data |
| `/prod-consolidated` | POST | Production consolidated operations |
| `/backup` | POST | Create backup |
| `/audio-proxy` | GET | Audio file proxy |
| `/` | GET | Health check |

## Migration Steps

### 1. Install Wrangler
```bash
npm install -g wrangler
```

### 2. Create KV Namespaces
```bash
wrangler kv:namespace create "GOVERNANCE"
```

### 3. Configure wrangler.toml
Update namespace IDs after creation.

### 4. Upload Seed Data
```bash
node scripts/upload-seed-data.js
# Or manually:
wrangler kv:put GOVERNANCE "governance__governance.json.gz" --value <base64>
```

### 5. Set Secrets
```bash
wrangler secret put SESSION_SECRET
wrangler secret put ADMIN_KEY
```

### 6. Deploy
```bash
wrangler deploy
```

## Quota Analysis

| Resource | Your Usage | Free Tier | Status |
|----------|------------|-----------|--------|
| Requests/Day | ~1,600 | 100,000 | ✅ 62x room |
| KV Reads/Day | ~800-1,600 | 500,000 | ✅ 300x room |
| KV Writes/Day | ~800 | 100,000 | ✅ 125x room |

## Environment Variables

| Variable | Value | Notes |
|----------|-------|-------|
| SESSION_SECRET | Same as Vercel | Set via `wrangler secret put` |
| ADMIN_KEY | Same as Vercel | Set via `wrangler secret put` |
| GDRIVE_BRIDGE_URL | (optional) | For Google Drive bridge |
| GDRIVE_BRIDGE_SECRET | (optional) | For Google Drive bridge |

## Testing Commands

```bash
# Local development
wrangler dev

# Test auth endpoint
curl https://century-joy-dashboard.workers.dev/auth

# Test state endpoint
curl https://century-joy-dashboard.workers.dev/state

# Deploy to production
wrangler deploy
```

## Expected Auth Response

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

## Cost Analysis

| Feature | Cloudflare Free | Your Needs |
|---------|-----------------|------------|
| Workers | Unlimited | ✅ 1-2 workers needed |
| KV Store | 100,000 read/writes | ✅ Way more than needed |
| Bandwidth | 100GB | ✅ More than enough |
| Requests | 100,000/day | ✅ Only ~1,600/day |

**Monthly Cost: $0** (fully covered by free tier)

## Contact / Support

If you need help:
1. Cloudflare Docs: https://developers.cloudflare.com/workers/
2. Wrangler CLI: https://developers.cloudflare.com/workers/cli-wrangler/
3. KV Store: https://developers.cloudflare.com/kv/

---

**Ready to proceed with migration? Run the commands in `CF_WORKERS_MIGRATION_GUIDE.md` and let me know if you encounter any issues!