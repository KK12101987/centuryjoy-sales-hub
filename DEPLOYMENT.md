# Vercel Deployment Instructions

## Current Repository State
The project is deployed to Vercel but the git remote is not configured.

## Deployment Options

### Option 1: Set up git remote and push
```bash
# Add the Vercel Git repository as remote
git remote add origin <VERCEL_GIT_REPO_URL>

# Or if using GitHub
git remote add origin https://github.com/centuryply/centuryjoy-sales-hub-master.git

# Push changes
git push origin master
```

### Option 2: Use Vercel CLI (requires installation)
```bash
npm install -g vercel
vercel login
vercel --prod
```

### Option 3: Manual deployment via Vercel Dashboard
1. Go to https://vercel.com/dashboard
2. Navigate to `centuryjoy-sales-hub-master` project
3. Click "Deploy" or use "Git Integration" if configured

## Changes Made in This Fix
File: `api/auth.js`
- Lines 52: Changed training default from `true` to `false` for unauthenticated users
- Lines 142-144: GET handler already correct (uses derivePublicModulesFromRole for authenticated users)
- Lines 262-264: Fixed login handler to always use `derivePublicModulesFromRole(user)`
- Lines 417-421: Fixed password change handler to always use `derivePublicModulesFromRole(updatedUser)`

## Verification Checklist After Deployment
- [ ] Login as nabonita.roy@centuryply.com
- [ ] Verify 5 modules visible: consolidated, divisions, l2, productivity, qa
- [ ] Verify TRAINING NOT visible
- [ ] Test other user accounts with different module permissions