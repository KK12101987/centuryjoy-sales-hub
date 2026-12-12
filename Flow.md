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
  │                             │     ├── Manager/Captain on auto-generated password ──► Password Reset Challenge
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
  │
  ├── DataContext invokes POST /api/mutate (with X-CJ-Integrity-Token + HttpOnly cj_session)
  ├── Recomputes new state inside Private Vercel Blob via ETag optimistic concurrency
  └── Updates React state & IndexedDB snapshot
```
