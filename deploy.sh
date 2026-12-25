#!/bin/bash
# Deploy script for Century Joy Complete Dashboard
# Run from the project root: e:\aiAntigrav\centuryjoy-sales-hub-master\centuryjoy-sales-hub-master

echo "=== Deploying Century Joy Complete Dashboard to Vercel ==="

# Navigate to project directory
cd "$(dirname "$0")" || exit 1

# Check git status
echo "Checking git status..."
git status

# Add all changes
echo "Adding changes..."
git add -A

# Commit changes
echo "Committing..."
git commit -m "Fix auth logic to always use user's permittedModules (RBAC)

- Fix login handler (POST) to always derive modules from user's permittedModules
- Fix password change handler (POST complete_password_change) same way
- Ensure GET handler for authenticated users properly derives from user
- Remove the buggy 'restrictive config' logic that bypassed user permissions
- Training module default changed to false for unauthenticated users

User nabonita.roy@centuryply.com should now see 5 modules: consolidated, divisions, l2, productivity, qa
Training module should NOT be visible for users without training access"

# Try to push if remote exists
echo "Checking for git remote..."
if git remote get-url origin &>/dev/null; then
    echo "Remote found, pushing to Vercel..."
    git push origin master
else
    echo "No git remote configured."
    echo "To deploy manually:"
    echo "1. Go to Vercel Dashboard: https://vercel.com/dashboard"
    echo "2. Select project: centuryjoy-sales-hub-master"
    echo "3. Use Git Integration or manually push to:"
    echo "   https://github.com/centuryply/centuryjoy-sales-hub-master.git"
fi

echo "=== Deployment script complete ==="