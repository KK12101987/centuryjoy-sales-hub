$r = Invoke-WebRequest -Uri 'https://century-joy-complete-dashboard-o2due1z78-kk12101987s-projects.vercel.app/api/auth' -Method POST -Body '{"action":"login","email":"kushal.centuryply@gmail.com","password":"Kushal@2026"}' -ContentType 'application/json' -UseBasicParsing -ErrorAction SilentlyContinue
if ($r) { 
    $r.Content 
} else { 
    $stream = $_.Exception.Response.GetResponseStream()
    $sr = New-Object System.IO.StreamReader($stream)
    $sr.ReadToEnd()
}