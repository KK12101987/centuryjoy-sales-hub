# Bug Fix: Operational Module Access Controller Permissions

## Description
User `nabonita.roy@centuryply.com` should see 5 permitted modules (consolidated, divisions, l2, productivity, qa) but was only seeing "L2 Approvals" after login. Training module was also incorrectly visible.

## Root Cause Analysis

### Location
File: `api/auth.js`
Lines affected: 262-269 (login handler), 417-423 (password change handler), 132-134/142-144 (GET handler)

### The Bug
The authentication logic used a "restrictive config" heuristic that bypassed user-specific permissions:

```javascript
// BUGGY CODE:
const governanceConfig = gov?.publicModulesConfig;
const configTrueCount = governanceConfig ? Object.values(governanceConfig).filter(v => v === true).length : 0;
const isConfigRestrictive = configTrueCount <= 2;
const publicModulesConfig = isConfigRestrictive
  ? derivePublicModulesFromRole(user)
  : governanceConfig;
```

The seed governance's `publicModulesConfig` had 6 true values (consolidated, divisions, l2, productivity, qa, qc_insights), so:
- `configTrueCount = 6`
- `isConfigRestrictive = false`
- `publicModulesConfig = governanceConfig` (global config, NOT user's permittedModules)

This caused ALL authenticated users to see the same modules regardless of their individual `permittedModules`.

## User Module Permissions (from src/utils/auth.js)
| Email | permittedModules |
|-------|------------------|
| nabonita.roy@centuryply.com | ['consolidated', 'divisions', 'l2', 'productivity', 'qa'] |
| Arpan Ghosh | ['consolidated', 'divisions', 'l2', 'productivity', 'qa'] |
| Arindam Mitra | ['productivity', 'qa', 'training'] |
| RMs | ['l2', 'productivity', 'qa'] |
| Trainers/HR | ['training'] |

## The Fix

### Changes Made
1. **Login handler (POST)** - Lines 262-264:
```javascript
// FIX: Always derive modules from user's permittedModules to respect RBAC
// This ensures each user sees only their authorized modules, not the global governance config
const publicModulesConfig = derivePublicModulesFromRole(user);
```

2. **Password change handler (POST complete_password_change)** - Lines 417-421:
```javascript
// After password update, return success with the updated user
// FIX: Always derive modules from user's permittedModules to respect RBAC
const publicModulesConfig = derivePublicModulesFromRole(updatedUser);
```

3. **GET handler (authenticated user branch)** - Already correct at line 144:
```javascript
const publicModulesConfig = derivePublicModulesFromRole(fresh);
```

4. **Bonus fix**: Changed training default for unauthenticated users from `true` to `false` (line 52)

## Verification Steps

### Pre-fix (Buggy Behavior)
1. Login as `nabonita.roy@centuryply.com`
2. Result: Only "L2 Approvals" visible (training also visible)

### Post-fix (Expected Correct Behavior)
1. Login as `nabonita.roy@centuryply.com`
2. Expected: 5 modules visible: consolidated, divisions, l2, productivity, qa
3. Training should NOT be visible

### Other Users to Verify
| User | Expected Modules |
|------|-----------------|
| Nabonita Roy | consolidated, divisions, l2, productivity, qa (5 modules) |
| Arindam Mitra | productivity, qa, training (3 modules) |
| RMs (any RM) | l2, productivity, qa (3 modules) |
| Trainers/HR | training (1 module) |

## Deployment Status
- [x] Code changes committed locally
- [ ] Deployed to Vercel (requires git remote or Vercel CLI)

## Impact Assessment
- All authenticated users with custom `permittedModules` were affected
- Users relying on global governance config had their permissions overridden
- The fix restores proper RBAC functionality

## Rollback Plan
If issues arise after deployment:
```bash
git checkout HEAD~1 -- api/auth.js
# Push the revert
```