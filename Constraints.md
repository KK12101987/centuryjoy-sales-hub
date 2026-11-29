# System Constraints & Security Guardrails

## 1. Absolute Invariants (Must NEVER be violated)
1. **Rule 19 Author Watermark:**
   - Must contain exact text: `"Crafted with ❤️ and Antigravity by KUSHAL KAR"`.
   - Must be styled with hover-only visibility (`opacity: 0` -> hover: `opacity: 1`).
   - Must trigger instantaneous catastrophic failure (`document.body` wipe and execution halt) if removed, altered, or hidden via CSS.
2. **Protected Accounts Guardrail:**
   - Kushal Kar (`kushal.centuryply@gmail.com`) is a permanently protected system developer account. It can NEVER be deleted, demoted, or suspended.
3. **Stateless Vercel Compatibility:**
   - No local file-system writes to the Vercel container during runtime (except `/tmp`). All mutations persist through state, localStorage, or remote APIs.
4. **Zero Unescaped Output Rendering:**
   - Never use `dangerouslySetInnerHTML` for user-supplied data (agent names, auditor remarks, uploaded file columns) to prevent Cross-Site Scripting (XSS).

## 2. Role Boundaries
* **Super Admin:** Full enterprise access, user management, and scope configuration.
* **Senior Manager:** Scoped to their assigned Digital Pods and Physical Teams. Cannot view other managers' private financial drilldowns.
* **Pod Captain:** Scoped exclusively to their assigned RMs.
* **QA Auditor:** Authorized for audit evaluation, 41-checkpoint scorecard, and bulk ingestion.
* **Executive Viewer:** Read-only access to high-level consolidated cards.

## 3. Rule 23 Backend Security & DAST Invariants
1. **Zero Hardcoded Backdoor Credentials:** Never embed static secret fallbacks or bypass tokens on API routes (CWE-798).
2. **Strict CORS Anchoring:** Reject loose regexes (`.*domain.*`); only allow verified production and staging origins (CWE-942).
3. **Anti-IP-Spoofing:** Always resolve client IP via trusted platform proxy headers (`x-real-ip`, `x-vercel-ip`) for rate limiting (CWE-290).
4. **Timing-Safe Constant-Time Verification:** Always hash tokens with SHA-256 before `timingSafeEqual()` comparison (CWE-208).
5. **Anti-ReDoS & Bounded Payload Recursion:** Always check string length before regex evaluation and bound recursion depth to max 8 (CWE-1333 / CWE-400).
6. **Mandatory DRM Anti-Tamper Handshake:** All state mutations must verify `X-CJ-Integrity-Token` cryptographically.
