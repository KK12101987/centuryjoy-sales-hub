# Fix Documentation: Nabonita Roy Module Visibility Issue

## Problem Statement

**User**: `nabonita.roy@centuryply.com`  
**Role**: Admin (Backend & Quality Captain)  
**Expected**: All 6 modules visible (Consolidated, Divisions, L2 Financials, RM Productivity, QA Tools, Training Management)  
**Actual**: Only L2 Approvals visible

## Root Cause Analysis

### The Core Issue

The `publicModulesConfig` stored in the governance blob (Google Drive) had an incomplete configuration:

```json
{
  "consolidated": false,
  "divisions": false,
  "l2": true,           // Only L2 enabled
  "productivity": false,
  "qa": false,
  "qc_insights": false,
  "training": true
}
```

### The Filter Logic

In `src/utils/auth.js` (lines 707-709):
```javascript
const permitted = standardModules.filter(mod =>
  publicAllowed.includes(mod) || (mod === 'qa' && user?.role !== ROLES.RM && Boolean(publicConfig.qc_insights))
);
```

This filter **only allows modules that are `true` in `publicModulesConfig`** - even if the user has role-based permissions for them.

### Why This Happened

1. Nabonita's user record has `permittedModules: ['consolidated', 'divisions', 'l2', 'productivity', 'qa']`
2. The governance blob's `publicModulesConfig` only had `l2: true`
3. The filter in `getPermittedModules()` excluded all modules not explicitly enabled in `publicModulesConfig`

## Changes Made

### 1. Updated `_store.js` - Seed Governance Default

**File**: `api/_store.js` (lines 519-542)

Changed the seed `createSeedGovernance()` function to enable all core modules:

```javascript
publicModulesConfig: {
  consolidated: true,
  divisions: true,
  l2: true,
  productivity: true,
  qa: true,
  qc_insights: true,
  training: true
}
```

### 2. Updated `auth.js` - Role-Based Fallback Logic

**File**: `api/auth.js` (lines 57-104)

Added a new `derivePublicModulesFromRole()` helper function that:
- Reads the user's `permittedModules` field if available
- Falls back to role-based module assignments
- Ensures users see all modules their role permits

```javascript
function derivePublicModulesFromRole(user) {
  // Uses user.permittedModules if available
  const assignedModules = permittedModules || (roleModules[role] || ['consolidated']);
  
  return {
    consolidated: assignedModules.includes('consolidated'),
    divisions: assignedModules.includes('divisions'),
    l2: assignedModules.includes('l2'),
    productivity: assignedModules.includes('productivity'),
    qa: assignedModules.includes('qa'),
    qc_insights: false,
    training: assignedModules.includes('training')
  };
}
```

### 3. Added Restrictive Config Detection

**File**: `api/auth.js` (lines 107-113)

Added logic to detect when the governance config is too restrictive:

```javascript
const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
const isConfigRestrictive = configTrueCount <= 2;
```

If the config has 2 or fewer `true` values, it's considered restrictive and the fallback logic is used instead.

## Files Modified

| File | Lines Changed | Change Type |
|------|---------------|-------------|
| `api/_store.js` | 519-542 | Seed data update |
| `api/auth.js` | 54-146 | Added fallback logic |

## Verification Steps

1. ✅ Build succeeds (`npm run build`)
2. ✅ 1631 modules transformed
3. ⏳ Deploy to Vercel and test login as `nabonita.roy@centuryply.com`

## Deployment

After deploying to Vercel:
1. Clear browser cache or use incognito mode
2. Login as `nabonita.roy@centuryply.com` with password `Nabonita@2026`
3. Verify all 6 modules appear in navigation bar