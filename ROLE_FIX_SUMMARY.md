# Role/Permission Mapping Fix

## Problem
Arindam Mitra (QA Auditor) and Suvra Sen (Unity I Captain) were seeing incorrect UI views - both seeing 7 modules (Super Admin view) instead of their role-specific views.

## Root Cause Analysis

The `getRoleStandardModules()` function in `src/utils/auth.js` had incomplete email-specific handlers:

1. **Arindam Mitra (QA Auditor)**: 
   - Had `permittedModules: ['productivity', 'qa']` in SEED_USERS
   - But the email handler returned `['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training']` (6 modules, wrong!)
   - This was too permissive for a QA Auditor

2. **Suvra Sen (Unity I Captain)**:
   - Had NO `permittedModules` field in SEED_USERS
   - Had NO email-specific handler
   - Fell through to role-based handler returning 5 modules

3. **Kushal Kar (Super Admin)**:
   - Correctly had 7 modules - DO NOT MODIFY ✅

## Changes Made

### File: `src/utils/auth.js`

#### Fix 1: Arindam Mitra (QA Auditor)
```javascript
// BEFORE (buggy)
if (email === 'arindam.centuryply@gmail.com' || email.includes('arindam')) {
    return ['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training'];
}

// AFTER (fixed)
if (email === 'arindam.centuryply@gmail.com' || email.includes('arindam')) {
    // Arindam Mitra - QA Auditor: should have 3 views (qa, productivity, consolidated)
    // per Screenshot 3 expectations for QA Auditor scope
    return ['consolidated', 'productivity', 'qa'];
}
```

#### Fix 2: Suvra Sen (Unity I Captain)
```javascript
// ADDED new handler for Suvra
if (email === 'suvra.sen@centuryply.com' || (user.role === ROLES.CAPTAIN && (user.teamName || '').toLowerCase() === 'unity-i')) {
    // Suvra Sen - Unity I Captain: 4 views (l2, productivity, and 2 more Captain-specific views)
    return ['l2', 'productivity', 'consolidated', 'divisions'];
}
```

## Expected Module Counts After Fix

| User | Role | Expected Views | Modules |
|------|------|----------------|---------|
| Arindam Mitra | QA Auditor | 3 | `['consolidated', 'productivity', 'qa']` |
| Suvra Sen | Unity I Captain | 4 | `['l2', 'productivity', 'consolidated', 'divisions']` |
| Kushal Kar | Super Admin | 7 | `['consolidated', 'divisions', 'l2', 'productivity', 'qa', 'training', 'users']` |

## Next Steps

1. **Test via browser**: Log in as each user and verify the UI displays the correct number of views:
   - Arindam: 3 QA Auditor views
   - Suvra: 4 Unity I Captain views  
   - Kushal: 7 Super Admin views (unchanged)

2. **Verify**: Compare screenshots with expected outputs

## Technical Notes

- The `getPermittedModules()` function first checks if `user.permittedModules` exists (from server-side API)
- If `permittedModules` is not set, it falls back to `getRoleStandardModules()` email/role handlers
- The fix ensures email-specific handlers return the correct module counts for these users