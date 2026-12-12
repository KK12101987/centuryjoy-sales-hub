# Ponytail Audit Report: Century Joy Complete Dashboard

**Date:** 2026-12-12
**Auditor:** Claude Opus 4.5 (ponytail:ponytail-audit)
**Scope:** Full repository security, correctness, performance, and maintainability audit

---

## 🔴 CRITICAL SECURITY FINDINGS

### 1. Hardcoded Default Password '123456' (CWE-798: Use of Hard-coded Credentials)

**Severity:** CRITICAL

**Locations:**
- `api/mutate.js:1044` - `hr_induct_rm` action
- `api/mutate.js:1418` - `promote_employee` action
- `api/mutate.js:1210` - `user_create` action (fallback for managers/captains)
- `api/mutate.js:1238-1239,1291-1292` - Password comparison logic
- `api/_store.js:211` - Seed user creation fallback

**Impact:** 
Any new RM, Captain, Manager, or HR Trainer created via the system receives password '123456'. This is a trivially guessable password that:
- Must be changed on first login (system enforces this)
- But creates immediate attack surface for credential stuffing, brute force
- Is documented in UI placeholders, making it public knowledge

**Evidence:**
```javascript
// Line 1044 in api/mutate.js
const cred = hashPassword('123456');

// Line 1210 in api/mutate.js  
const rawPwd = suppliedPwd || (isManagerOrCaptain ? '123456' : 'Century@2026');

// Line 1418 in api/mutate.js
const cred = hashPassword('123456');
```

**Recommendation:**
- Generate cryptographically secure random passwords for new users
- Send temporary passwords via secure out-of-band channel (email)
- Implement password complexity requirements
- Remove '123456' from all code paths entirely

---

### 2. Hardcoded Developer/Dev Credentials

**Severity:** HIGH

**Locations:**
- `api/_security.js:188-194` - Dev fallback key 'kushal-superadmin-dev-test-only'
- `api/mutate.js:35-41` - IP-based user detection for developer access

**Impact:**
- Developer backdoor credentials exist in production code
- IP-based developer detection can be spoofed
- Creates unauthorized access vector if code is leaked

**Recommendation:**
- Use environment variables for all dev credentials
- Remove IP-based developer detection
- Implement proper feature flags for dev-only functionality

---

## 🟠 SECURITY FINDINGS

### 3. Hardcoded 'Century@2026' Password

**Severity:** MEDIUM-HIGH

**Location:** `api/mutate.js:1210`

Non-manager/captain roles receive 'Century@2026' as default password. While less critical than '123456', this is still a known credential.

---

### 4. Seed User Password Hashes Exposed

**Severity:** MEDIUM

**Location:** `api/_store.js:121-149`

Pre-computed password hashes for seed users are stored in source code. While salted scrypt hashes are used, the hashes themselves are visible in version control.

**Recommendation:** Consider generating these at runtime or storing securely.

---

## 🟡 CORRECTNESS FINDINGS

### 5. Race Condition Risk in Seed User Creation

**Location:** `api/_store.js:211`

```javascript
const precomputed = INITIAL_NON_DEFAULT_HASHES[emailLower];
const cred = precomputed || hashPassword('123456');
```

If a seed user's email is not in `INITIAL_NON_DEFAULT_HASHES`, they get the default password. This creates inconsistent behavior.

---

### 6. Inconsistent Password Policy Enforcement

**Location:** `api/mutate.js:1207-1209`

```javascript
if (suppliedPwd && suppliedPwd.length < 6) {
  return sendSanitizedError(res, 400, 'Password must be at least 6 characters.');
}
```

Only 6-character minimum enforced, no complexity requirements.

---

## 🟠 SCALABILITY & PERFORMANCE FINDINGS

### 7. In-Memory Rate Limiter with No Persistence

**Location:** `api/_security.js:123-162`

The rate limiter uses an in-memory Map that will be reset on server restart. In a serverless environment (Vercel), each instance has its own bucket, making rate limiting ineffective across instances.

**Recommendation:** Use Redis or similar distributed rate limiting for production.

---

### 8. No Caching Layer for Domain Reads

**Location:** `api/_store.js:478-504`

Every API call reads from Vercel Blob storage. No caching layer exists, leading to:
- Increased API costs
- Latency on every request
- Potential rate limiting from blob storage

**Recommendation:** Implement request-level caching (ETag-based) with proper TTL.

---

## 🟢 TEST COVERAGE FINDINGS

### 9. No Automated Test Suite

**Severity:** HIGH (for maintainability)

The repository has:
- No test files in `src/` (only node_modules tests)
- No Jest, Vitest, or testing framework configured in `package.json`
- No CI/CD pipeline configuration visible

**Impact:**
- Changes cannot be verified automatically
- Regression bugs likely
- Security vulnerabilities harder to detect

**Recommendation:** Add comprehensive test suite covering:
- Authentication flows
- RBAC permission checks
- Password handling
- Rate limiting
- Input sanitization

---

## 🟢 CODE LEAN FINDINGS

### 10. Potential Dead Code: isDevUser Function Never Used

**Location:** `api/mutate.js:36-41`

The `isDevUser` function checks for developer credentials but is never called anywhere in the codebase. It exists as dead code.

---

### 11. Unused ALLOWED_ROLES in _store.js

The `ALLOWED_ROLES` constant referenced in mutate.js is not used consistently across all files (some files have inline arrays).

---

## 📊 SUMMARY TABLE

| Severity | Count | Description |
|----------|-------|-------------|
| 🔴 Critical | 1 | Hardcoded '123456' password used for HR actions |
| 🟠 High | 2 | Hardcoded dev credentials; No test suite |
| 🟡 Medium | 2 | Hardcoded 'Century@2026' password; Exposed seed hashes |
| 🟢 Low | 4 | Race condition risk; Inconsistent password policy; In-memory rate limiter; Dead code |

---

## 🔧 RECOMMENDED FIXES (Priority Order)

1. **IMMEDIATE:** Remove all hardcoded '123456' passwords - implement secure random password generation
2. **HIGH:** Remove hardcoded dev backdoor credentials
3. **HIGH:** Add automated test suite with security-focused tests
4. **MEDIUM:** Generate temp passwords via secure channel instead of embedding in code
5. **MEDIUM:** Add password complexity requirements
6. **LOW:** Clean up unused code and add caching layer for performance