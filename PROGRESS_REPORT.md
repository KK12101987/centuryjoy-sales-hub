# Century Joy Dashboard - User Access Issues & Fixes

## Summary of Findings (from Browser Testing)

### 1. Kushal Kar (Super Admin) ✅ PASS
- **Login**: Works correctly
- **Views**: All 7 views visible ✓

### 2. Suvra Sen (Team Captain - Unity-I) ❌ ISSUES
- **Problem**: Only 1 of 4 expected views visible
- **Root Causes**:
  1. Captain modules include 'qa' which should NOT be there - captains should only have: `consolidated`, `divisions`, `l2`, `productivity`
  2. The sync function in `api/_store.js` adds 'qa' and merges with existing modules

- **Fix Applied**: Updated `governance_seed.json` with correct Suvra configuration

### 3. Arindam Mitra (Senior Quality Auditor) ❌ LOGIN FAILED
- **Problem**: HTTP 401 "Invalid credentials"
- **Password tested**: `@rindAm1` (with leading @ symbol) - FAILED
- **Need to verify**: What is the correct password stored in the Google Bridge governance data?

## Files Modified

### governance_seed.json
Added complete user roster with correct configurations:

**Suvra Sen** (captain):
```json
{
  "name": "Suvra Sen",
  "email": "suvra.sen@centuryply.com",
  "role": "captain",
  "teamName": "Unity-I",
  "permittedModules": ["consolidated", "divisions", "l2", "productivity"]
}
```

**Arindam Mitra** (auditor):
```json
{
  "name": "Arindam Mitra",
  "email": "arindam.centuryply@gmail.com",
  "role": "auditor",
  "qaScope": "all",
  "permittedModules": ["qa", "productivity", "consolidated"]
}
```

**publicModulesConfig** - Updated to enable all modules:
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

## Remaining Tasks

### For Arindam Mitra's Password:
1. Check Google Drive Bridge (where the authoritative governance data lives) for the correct password
2. Or reset the password via Super Admin interface

### For Suvra Sen's QA Modules:
The sync function in `api/_store.js` at line ~609 still has the bug:
```javascript
const captainModules = ['consolidated', 'divisions', 'l2', 'productivity', 'qa'];
```
This needs to be changed to:
```javascript
const captainModules = ['consolidated', 'divisions', 'l2', 'productivity']; // NO 'qa'
```

## Next Steps
1. Fix the line in `api/_store.js` to remove 'qa' from captain modules
2. Verify/regenerate Arindam's password
3. Restart dev server and retest all users