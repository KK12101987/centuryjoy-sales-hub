# Architecture Document: Century Joy Complete Dashboard

## 1. Executive Summary
The **Century Joy Complete Dashboard** consolidates three executive operations portals into a unified React 18 + Vite web application backed by Vercel Serverless Functions and **Private Vercel Blob** cloud persistence:
1. **L2 Dashboard:** Financial reconciliation, ticket approvals, monetary value bifurcation (Auditable vs Non-Auditable), digital vs physical stream tracking, SLA turnaround metrics.
2. **RM Productivity Dashboard:** Telephony calling metrics, dialing volume, connectivity rates, talk time, and agent hierarchies.
3. **CenturyPly QA WebApp:** Call quality scorecards evaluating 41 standardized sub-parameters with 3-state evaluation (`Pass`, `Missed`, `N/A`), fatal parameter zero-overrides + email alerts (`/api/send-fatal-alert`), and the 7 QC Tools analytical suite.
4. **Consolidated Command Center:** Cross-functional synthesis reconciling L2 disbursements with telephony dials and QA compliance across all divisions and pods.
5. **User, Role & Supervisory Scope Governance Console:** Cloud-synced User CRUD, scrypt credential onboarding, Role-Based Access Control (RBAC), Public Module Release Gates, and live organizational reassignment.

---

## 2. System Architecture & Component Map

```mermaid
flowchart TD
    subgraph Client["Client Browser (React 18 + Vite SPA)"]
        Nav["Navbar + Month Switcher + Live Sync Refresh"]
        DRM["Watermark Anti-Tamper Engine (Rule 22)"]
        Cache[("IndexedDB Cache (CenturyJoyCloudCache)")]

        subgraph Views["Operational Modules"]
            ConsolidatedView["Consolidated Command Center"]
            L2View["L2 Financial Reconciliation"]
            TelephonyView["RM Calling Productivity"]
            QaView["QA Scorecard & 7 QC Tools"]
            UserMgmtView["User & Supervisory Scope Governance"]
        end
    end

    subgraph State["Global React Context (DataContext.jsx)"]
        AuthClient["HttpOnly Cookie Session & Scoped Scope State"]
        DeltaSync["Manifest Delta Sync + Gzip Upload Compressor"]
    end

    subgraph Serverless["Vercel Serverless Layer (/api/*)"]
        AuthAPI["/api/auth (Scrypt Login, Auto-Generated Password Reset, HttpOnly Session)"]
        StateAPI["/api/state (Manifest Delta Sync + Server RBAC Filtering)"]
        MutateAPI["/api/mutate (Atomic Writes + Gzip Decompression)"]
        EmailAPI["/api/send-fatal-alert & /api/send-otp (Nodemailer)"]
        LegacyAPI["/api/users & /api/productivity (Admin Key / Cookie Guarded)"]
    end

    subgraph Persistence["Cloud Persistence (Mumbai bom1)"]
        Blob[("Private Vercel Blob: state/manifest.json + 4 Gzipped Domain Blobs")]
    end

    Nav --> Views
    Views --> State
    State <--> Cache
    State <--> Serverless
    Serverless <--> Blob
    DRM -.->|Continuous Integrity Watch & X-CJ-Integrity-Token| Client
```

---

## 3. Cloud Storage Domain Layout (`api/_store.js`)
* `state/manifest.json` — lightweight version counter + timestamp map (`tickets`, `telephony`, `qaOps`, `governance`) with ETag optimistic concurrency (`ifMatch`).
* `state/tickets.json.gz` — L2 ticket corpus (`initialData.json` Oct baseline + `novemberData.json` Nov corpus + user uploads).
* `state/telephony.json.gz` — RM daily telephony activity matrix.
* `state/qa-ops.json.gz` — QA audits, dialer queue, universal upload ledger (`uploadHistory`), fatal alert email chains & coaching logs.
* `state/governance.json.gz` — Scrypt-hashed user registry (stripped of hashes/salts before delivery via `sanitizeUserForClient`), org hierarchy, RM directory, custom teams, and synced `publicModulesConfig`.

---

## 4. Security, RBAC & Watermark Anti-Tamper Protocol (Rules 22 & 23)
* **Watermark Element:** `id="antigravity-watermark-kushalkar"` with exact text `"Crafted with ❤️ and Antigravity by KUSHAL KAR"`, hover-only visibility (`opacity: 0` -> `opacity: 1` on hover), continuous MutationObserver + 1,200ms integrity check + checksum poison pill in `DataContext.jsx`.
* **Authentication & Session:** Passwords hashed server-side with random 16-byte salt + `crypto.scryptSync`. Authenticated users receive HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure` cookie (`cj_session`). Users with initial auto-generated passwords must set a personal password via signed `challengeToken`.
* **Server-Side RBAC Scoping (`scopeBootstrapForUser`):** Non-admin users only receive tickets, telephony, QA audits, and dialer calls within their authorized division/pod/auditor scope, and never receive the user credential registry. QA Auditors receive zero L2 financial tickets.
