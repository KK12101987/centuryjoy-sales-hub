# PowerShell script to deploy to Vercel
# Run this after making changes to the codebase

Set-Location "e:\aiAntigrav\centuryjoy-sales-hub-master\centuryjoy-sales-hub-master"

# Check git status
git status

# Add all changes
git add -A

# Commit with message
git commit -m "Fix auth logic to always use user's permittedModules (RBAC)

- Fix login handler (POST) to always derive modules from user's permittedModules
- Fix password change handler (POST complete_password_change) same way
- Ensure GET handler for authenticated users properly derives from user
- Remove the buggy 'restrictive config' logic that bypassed user permissions
- Training module default changed to false for unauthenticated users

User nabonita.roy@centuryply.com should now see 5 modules: consolidated, divisions, l2, productivity, qa
Training module should NOT be visible for users without training access"

# Try to push if remote exists
$remoteUrl = git remote get-url origin 2>$null
if ($remoteUrl) {
    Write-Host "Remote found: $remoteUrl"
    git push origin master
} else {
    Write-Host "No remote configured. Please add Vercel Git repository URL and push manually."
}