# Backend Investigation: Sync to Lifecycle HTTP 500 Error

## Executive Summary
The HTTP 500 error on "Sync to Lifecycle" investigation revealed debugging enhancement was needed since environment variables are already configured. Enhanced error messaging added.

## Actions Taken

### 1. Fronted Permission Fix (COMPLETED)
**File**: `src/components/Training/TrainingDashboard.jsx`

Added `canSyncToLifecycle` permission check. Now:
- `trainer` role users see a **disabled button** with tooltip: "Only HR / Trainer or Super Admin can sync to Employee Lifecycle"
- `hr_trainer` and `admin` role users see an **enabled button**

### 2. Enhanced Error Messaging (COMPLETED)
**File**: `api/mutate.js` (lines 2811-2817)

Updated error handler to provide more descriptive error messages:
```javascript
} catch (err) {
    if (err.message && /already exists|not found|Protected|Cannot downgrade|Maximum|Expected/i.test(err.message)) {
      return sendSanitizedError(res, 400, err.message);
    }
    // Enhanced error message for debugging (includes actual error in dev, generic in prod)
    const isDev = process.env.NODE_ENV !== 'production' || Boolean(process.env.VERCEL_DEV);
    const debugMessage = isDev ? `Failed to synchronize changes with cloud database. Details: ${err.message || err} | ${err.stack ? err.stack.split('\n')[0] : ''}` : 'Failed to synchronize changes with cloud database.';
    return sendSanitizedError(res, 500, debugMessage, err);
  }
```

### 3. Build Verification (COMPLETED)
✅ Build passes with zero errors after all changes

## Root Cause Analysis (Updated)

### Current Status: Environment Variables Configured
Both `GDRIVE_BRIDGE_URL` and `GDRIVE_BRIDGE_SECRET` are confirmed configured. The HTTP 500 must be caused by:

1. **Google Apps Script daily quota exceeded** (10,000 calls/day limit per script)
2. **The Google Apps Script needs re-authentication** or deployment
3. **A specific training batch has invalid/corrupted data**
4. **Network timeout** when calling Google Apps Script

## Next Steps to Debug HTTP 500

1. **Deploy the enhanced version** with better error messages:
   ```bash
   vercel --prod
   ```

2. **Check Vercel Function Logs** for the actual error details:
   - Go to Vercel Dashboard → Project → Functions → `api/mutate.js` → Logs
   - Look for the error message when attempting sync

3. **Test Google Apps Script connectivity**:
   - Test with an `hr_trainer` or `admin` account
   - Try syncing a known good training batch ID

4. **Verify Google Apps Script is deployed and accessible**:
   - The script should be deployed as "Execute as: Me" and "Who has access: Anyone"
   - Check if the script has exceeded daily quota

## Files Modified
- `src/components/Training/TrainingDashboard.jsx` (permission check added)
- `api/mutate.js` (enhanced error messaging at line 2811)

## Verification Checklist After Redeploy
- [ ] Redeploy with `vercel --prod`
- [ ] Login as hr_trainer or admin user
- [ ] Navigate to Training module
- [ ] Verify Sync to Lifecycle button is visible and enabled
- [ ] Click Sync to Lifecycle and note the actual error message in response
- [ ] Check Vercel logs for detailed error stack trace

## Potential Issues to Check

### Google Apps Script Status
- Open the Google Apps Script editor
- Go to **Deploy → Test deployments**
- Check if the script is deployed correctly
- Verify "Execute the app as: Me (owner)" and "Who has access: Anyone"

### Quota Limits
- Google Apps Script has a 10,000 calls/day limit
- Check if the quota has been exceeded

### Data Integrity
- Verify the training batch being synced has valid records
- Check if `targetBatch.records` array has the expected structure