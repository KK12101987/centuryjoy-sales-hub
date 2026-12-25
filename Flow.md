# System Flow & Data Journey

## 1. Server-Backed Authentication & Delta Bootstrap Flow
```
User opens portal
  │
  ├─► GET /api/auth (checks HttpOnly 'cj_session' cookie + returns synced publicModulesConfig)
  │     ├── Authenticated ──► Read IndexedDB cache ('CenturyJoyCloudCache') for instant render
  │     │                     └──► GET /api/state?vt=...&vtel=...&vqa=...&vgov=... (delta only)
  │     └── Unauthenticated ──► Show LoginPage
  │                             ├── POST /api/auth { action: 'login', email, password }
  │                             │     ├── Manager/Captain still on '123456' ──► Password Reset Challenge
  │                             │     │     └──► POST /api/auth { action: 'complete_password_change' }
  │                             │     └── Valid credentials ──► Sets HttpOnly 'cj_session' cookie
  │                             └──► Hydrate scoped datasets via GET /api/state
  │
  └─► Initialize Rule 22 Anti-Tamper Watcher
        ├── Attach debounced MutationObserver to document.body
        └── Start 1,200ms interval + financial checksum verification
```

## 2. Module Access & Staging Release Flow
```
Authenticated user renders App.jsx & Navbar.jsx
  │
  ├── getPermittedModules(currentUser, publicModulesConfig)
  │     ├── Developer Unlocked (logged in as developer without Public Preview) ──► Full role modules
  │     └── Standard / Outside Browser ──► Intersection of user role permissions AND cloud publicModulesConfig
  │
  └── App.jsx strictly renders only effectiveModule within permittedModules
        └── Never falls back to L2 Financial Dashboard for QA Auditors
```

## 3. Cloud Data Ingestion & Cross-Browser Sync Flow
```
Authorized uploader imports Excel (.xlsx/.csv) in UploadCenterModal (cellDates: false, UTC serial dates)
  │
  ├── Compresses parsed records with browser CompressionStream('gzip') -> gzRows
  ├── POST /api/mutate { action: 'import_tickets' | 'import_telephony' | 'import_qa' | 'import_dialer', gzRows, uploadMeta }
  │     ├── Validates DRM header + session cookie + role permission
  │     ├── Atomically updates domain blob + increments manifest version in Private Vercel Blob
  │     └── Records audit trail entry in qaOps.uploadHistory
  │
  └── Any other signed-in user (e.g. Tanmoy Kar in Edge) opens app or clicks Refresh
        └── GET /api/state detects bumped manifest version -> downloads updated domain blob only -> synced live!
```

## 4. Mandatory Security & Governance Mutation Flow
```
Admin performs User CRUD, Public Gate Toggle, RM Mapping, Offboarding, or Team Mutation
```

## 5. Authentication Module Access Control Flow (Updated 2026-12-25)

### Current (Fixed) Flow

```
/api/auth (POST) ─ Login handler
    │
    ├─> verifyWatermarkIntegrityHeader(req)  (Rule 22)
    ├─> sanitizePayload(req.body)
    ├─> findUserByIdentifier(gov.users, email)
    ├─> verifyPasswordHash(password, user.passwordSalt, user.passwordHash)
    │
    ├─> [FIXED] derivePublicModulesFromRole(user) ◄─── KEY CHANGE
    │       │
    │       └─► user.permittedModules → publicModulesConfig
    │
    └─> setSessionCookie(res, sessionToken)
        res.json({ success: true, user, publicModulesConfig })

/api/auth (GET) ─ Session restoration
    │
    ├─> verifySessionCookie(req) - reads session from cookie
    ├─> [FIXED] derivePublicModulesFromRole(fresh) - for authenticated users
    │       │
    │       └─► fresh.permittedModules → publicModulesConfig
    │
    └─> res.json({ authenticated: true, user, publicModulesConfig })
```

### Key Function: derivePublicModulesFromRole(user)

```javascript
// Input: user object with role and/or permittedModules
// Output: { consolidated: bool, divisions: bool, l2: bool, productivity: bool, qa: bool, qc_insights: false, training: bool }

function derivePublicModulesFromRole(user) {
  // No longer uses global governanceConfig - always uses user's roles/permModules
  
  if (!user) return { consolidated: false, divisions: false, l2: true, productivity: false, qa: false, qc_insights: false, training: false };
  
  const permittedModules = user.permittedModules;
  
  // Use user's custom permittedModules if set, else fall back to role-based defaults
  const assignedModules = permittedModules || roleModules[user.role] || ['consolidated'];
  
  return {
    consolidated: assignedModules.includes('consolidated'),
    divisions: assignedModules.includes('divisions'),
    l2: assignedModules.includes('l2'),
    productivity: assignedModules.includes('productivity'),
    qa: assignedModules.includes('qa'),
    qc_insights: false,  // Always false in seed
    training: assignedModules.includes('training')
  };
}
```

### User Module Permissions (Reference)

| Email | permittedModules |
|-------|------------------|
| nabonita.roy@centuryply.com | ['consolidated', 'divisions', 'l2', 'productivity', 'qa'] |
| Arindam Mitra | ['productivity', 'qa', 'training'] |
| RMs | ['l2', 'productivity', 'qa'] |
| Trainers/HR | ['training'] |
| Tanmoy Kar | ['l2', 'consolidated'] |
| Admin | ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users'] |

### What Was Fixed

The bug was in the conditional logic:
```javascript
// BUGGY CODE:
const governanceConfig = gov?.publicModulesConfig;
const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
const isConfigRestrictive = configTrueCount <= 2;
const publicModulesConfig = isConfigRestrictive
  ? derivePublicModulesFromRole(user)
  : governanceConfig;  // ❌ ALWAYS used when configTrueCount > 2
```

The fix:
```javascript
// FIXED CODE:
const publicModulesConfig = derivePublicModulesFromRole(user);  // ✅ Always use user's permissions
```
  │
  ├── DataContext invokes POST /api/mutate (with X-CJ-Integrity-Token + HttpOnly cj_session)
  ├── Recomputes new state inside Private Vercel Blob via ETag optimistic concurrency
  └── Updates React state & IndexedDB snapshot
```

## 5. Cloud Storage Decompression, Sync Guard & CWE-209 Error Telemetry Flow
```
API Endpoint (auth / state / mutate / send-otp / sync-governance / backup / apr-archive)
  │
  ├── getStorageBackend() reads trimmed env vars via getEnvTrimmed()
  │     └── 'gdrive' | 'blob' | 'local' (fail-closed in production if unconfigured)
  │
  ├── readDomain(domainKey) ──► readRawObject(pathname)
  │     ├── decompressStoredJson(rawBuf, pathname) [16 MB bound]
  │     │     ├── Primary: zlib.gunzipSync (RFC 1952 GZIP)
  │     │     ├── Fallback (Z_DATA_ERROR / 0x78): zlib.unzipSync (RFC 1950 ZLIB)
  │     │     └── Fallback: UTF-8 JSON (with optional BOM strip)
  │     └── Version Guards:
  │           ├── isGovernanceSyncApplied(version) [>= 2026-12-15]
  │           └── isQaOpsSyncApplied(version) [>= 2026-12-10]
  │                 └── Preserves newer cloud snapshots; migrates legacy schemas & rewrites RFC 1952 GZIP
  │
  └── Error Path ──► sendSanitizedError(res, status, publicMsg, err)
        ├── classifySafeErrorCode(err) ──► fixed CWE-209 code (e.g. GDRIVE_UNAUTHORIZED, GDRIVE_INVALID_URL)
        ├── Emits SAFE_STAGE_REGEX (STAGE_*) only when code === 'INTERNAL_ERROR'
        └── Client (DataContext.parseJsonResponse) safely parses JSON or surfaces clean status error
```
