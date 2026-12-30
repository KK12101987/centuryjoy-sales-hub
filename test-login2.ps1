$token = '302c8504f2e3fcc34faee655cf9e3cf66ad86e90311e14aec4ecd4ae88956f09'
$r = Invoke-WebRequest -Uri 'https://century-joy-complete-dashboard-o2due1z78-kk12101987s-projects.vercel.app/api/auth' -Method POST -Body '{"action":"login","email":"kushal.centuryply@gmail.com","password":"Kushal@2026"}' -ContentType 'application/json' -Headers @{'X-CJ-Integrity-Token'=$token} -UseBasicParsing -ErrorAction SilentlyContinue
if ($r) { 
    Write-Host "Status:" $r.StatusCode
    Write-Host "Content:" $r.Content 
} else { 
    Write-Host "Request failed" }