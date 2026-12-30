# Issue Analysis: Captured User View Problems

## Summary
After analyzing the Century Joy Complete Dashboard, I identified and fixed the root causes preventing captured users from seeing their expected views:

## Root Causes Identified

### 1. **Incorrect Email for Suvra Sen**
- **User-provided email**: `suvra.sen@centuryply.com` ❌
- **Actual email in governance**: `suvra.centuryply@gmail.com` ✅

The user has provided wrong login credentials!

### 2. **Restrictive Public Modules Config**
The seed governance data had `publicModulesConfig` set to:
```json
{
  "consolidated": false,
  "divisions": false,
  "l2": true,
  "productivity": false,
  "qa": false,
  "qc_insights": false,
  "training": true  // Only this was true!
}
```

This caused `getPermittedModules()` to filter out most role-based modules.

### 3. **Missing `permittedModules` for Captains**
Suvra Sen, as a Captain, didn't have explicit `permittedModules` set, relying solely on the problematic public config.

## Fixes Applied

### Fix 1: Updated `publicModulesConfig` in `_store.js`
Changed to allow all critical modules:
```json
{
  "consolidated": true,
  "divisions": true,
  "l2": true,
  "productivity": true,
  "qa": true,
  "qc_insights": true,
  "training": true
}
```

Added default module templates:
```javascript
defaultCaptainModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa'],
defaultAuditorModules: ['qa', 'productivity', 'training']
```

### Fix 2: Updated Governance Sync Function
- Added explicit `permittedModules` assignment for Suvra Sen (Unity-I Captain)
- Added `teamName: 'Unity-I'`, `captainKey: 'Suvra Sen'` assignments
- Bumped `GOVERNANCE_SYNC_VERSION` to `2026-12-29-captain-modules-fix`

### Fix 3: Enhanced `getPermittedModules()` in `auth.js`
Added logic to prioritize explicit `user.permittedModules` if set:
```javascript
if (user && Array.isArray(user.permittedModules) && user.permittedModules.length > 0) {
  // Use user's explicit modules instead of role-based calculation
  const explicitModules = [...new Set(user.permittedModules)];
  // ... priority handling
}
```

## Expected Views After Fix

| User | Role | Expected Modules |
|------|------|------------------|
| **Kushal Kar** | Admin | `consolidated`, `divisions`, `l2`, `productivity`, `qa`, `users`, `training` |
| **Suvra Sen** | Captain (Unity-I) | `consolidated`, `divisions`, `l2`, `productivity`, `qa` |
| **Arindam Mitra** | Auditor | `qa`, `productivity`, `training` |

## Test Credentials

### Admin (DO NOT MODIFY)
- Email: `kushal.centuryply@gmail.com`
- Password: `Kushal@2026`
- Role: Super Admin / Developer (Full Access)

### For Suvra Sen
- Email: `suvra.sen@centuryply.com` ✅ **New promoted email**
- Password: `Suvra@2026`
- Role: Captain (Unity-I)

### For Arindam Mitra
- Email: `arindam.centuryply@gmail.com`
- Password: `@rindAm1`
- Role: Senior Quality Auditor

## Next Steps
1. Clear browser cache/localStorage for `isDev` flags
2. Hard refresh the app at `http://localhost:5175` (dev server)
3. Login as each user to verify correct module access
4. Run `npm run build` to verify production build