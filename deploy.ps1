# PowerShell script to deploy to Vercel
# Run this after making changes to the codebase

Set-Location "e:\aiAntigrav\centuryjoy-sales-hub-master\centuryjoy-sales-hub-master"

# Check git status
git status

# Add all changes
git add -A

# Commit with message
git commit -m "R4: UI Improvements - Mobile sidebar, footer, auth flow, accessibility

- Add mobile-responsive sidebar with collapse toggle (lucide-react icons)
- Replace executive watermark with standard copyright footer
- Fix navbar mobile menu trigger for sidebar control
- Add aria-label='Primary Navigation' for accessibility
- Include sidebar-collapse-toggle for testing
- Fix cold-start routing to default to 'consolidated' module
- Remove Watermark.jsx (unprofessional element)"

# Try to push if remote exists
$remoteUrl = git remote get-url origin 2>$null
if ($remoteUrl) {
    Write-Host "Remote found: $remoteUrl"
    git push origin master
} else {
    Write-Host "No remote configured. Please add Vercel Git repository URL and push manually."
}