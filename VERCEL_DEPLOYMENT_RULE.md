# Vercel Hobby Plan Deployment Rule
## Consolidate API Routes to Fit Within 12 Serverless Functions Limit

**CRITICAL**: Vercel Hobby plan allows only 12 Serverless Functions per deployment. All projects deployed to this plan MUST consolidate API routes to avoid deployment failures.

---

## Rule: API Route Consolidation Protocol

### 1. Function Count Monitoring
```bash
# Before every deployment, run:
cd <project-root>
ls api/*.js | wc -l  # Windows: dir api\*.js /b | measure-object
```

If count >= 10, begin consolidation immediately.

### 2. Consolidation Strategies (Priority Order)

| Priority | Strategy | Functions Saved |
|----------|----------|-----------------|
| 1 | Merge admin/utility endpoints into single handler | 1-2 |
| 2 | Combine read-only data endpoints | 2-3 |
| 3 | Use dynamic routing (api/[...path].js) | 4-8 |
| 4 | Route consolidation via middleware | 1-2 |

### 3. Dynamic Route Consolidation Pattern

Create `api/proxy.js` to replace specific endpoints:

```javascript
// api/proxy.js - Dynamic router for multiple endpoints
export default async function handler(req, res) {
  const { path } = req.query;

  // Route to appropriate handlers based on path parameter
  if (path === 'users') return handleUsers(req, res);
  if (path === 'productivity') return handleProductivity(req, res);
  if (path === 'sync-governance') return handleSyncGovernance(req, res);

  return res.status(404).json({ error: 'Not found' });
}
```

Then access via: `/api/proxy?path=users` or `/api/proxy/users`

**Or use the better dynamic route pattern:**

```javascript
// api/[...action].js - Catch-all dynamic route
export default async function handler(req, res) {
  const { action } = req.query;
  // Route based on action parameter
  // Consolidates 8+ endpoints into 1 function
}
```

### 4. POST-Only Consolidation

For endpoints that only handle POST requests:

```javascript
// Single consolidated mutation endpoint
export default async function handler(req, res) {
  const { type } = req.body;
  
  switch (type) {
    case 'logout': /* handle logout */ break;
    case 'login': /* handle login */ break;
    case 'upload_qa': /* handle QA upload */ break;
    case 'upload_l2': /* handle L2 upload */ break;
    // ... all actions in one handler
  }
}
```

### 5. Route Aliasing in vercel.json

```json
{
  "functions": {
    "api/prod-consolidated.js": {
      "runtime": "nodejs18.x"
    },
    "api/l2-consolidated.js": {
      "runtime": "nodejs18.x"
    }
  },
  "redirects": [
    { "source": "/api/users", "destination": "/api/proxy" },
    { "source": "/api/productivity", "destination": "/api/proxy" }
  ]
}
```

### 6. Pre-Deployment Checklist

- [ ] Run `ls api/*.js | wc -l` (must be < 10)
- [ ] Review each endpoint - identify read-only vs write operations
- [ ] Group related endpoints (auth, data, mutations)
- [ ] Create consolidation plan BEFORE adding new features
- [ ] Test all routes after consolidation
- [ ] Update API documentation

---

## Current State (After Consolidation)

**Functions: 9 (under limit)**

### Existing Functions:
1. `auth.js` - Authentication ✅ KEEP SEPARATE
2. `mutate.js` - Mutations ✅ KEEP SEPARATE (large file)
3. `state.js` - State management ✅ KEEP SEPARATE
4. `prod-consolidated.js` - Users + Productivity endpoints ✅
5. `backup.js` - Backup/restore ✅ KEEP SEPARATE
6. `sync-governance.js` - Google Drive sync ✅ KEEP SEPARATE
7. `_security.js` - Shared middleware (not a function)
8. `_store.js` - Shared storage (not a function)

### Redirect Mappings (from vercel.json):
- `/api/users` → `/api/prod-consolidated/users`
- `/api/productivity` → `/api/prod-consolidated/productivity`

### Actions for This Project:
- ✅ DELETE `api/users.js` - consolidated into prod-consolidated.js
- ✅ DELETE `api/productivity.js` - consolidated into prod-consolidated.js
- ✅ Keep `api/prod-consolidated.js` - handles users and productivity

### For New Features:
If adding a new API endpoint, first consolidate an existing unused or combined endpoint.

---

## Alternative: Upgrade to Pro Plan

**Recommended long-term solution:**
```bash
vercel teams add
# Create a Pro team to get unlimited functions
```

Pro plan: ~$25/month per seat with unlimited serverless functions.

---

## Blob Storage Configuration

If getting "Vercel Blob: Access denied, please provide a valid token" error:

1. Run `vercel blob create-store` to create a blob store
2. Set `BLOB_STORE_ID` environment variable
3. If `vercel blob create-store` fails with "usage threshold limit reached", contact Vercel support
4. Alternatively, configure Google Drive bridge with `GDRIVE_BRIDGE_URL` and `GDRIVE_BRIDGE_SECRET` env vars