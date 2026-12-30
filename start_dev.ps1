$env:SESSION_SECRET = "century-joy-dev-secret-key-2026-16chars"
$env:BLOB_READ_WRITE_TOKEN = "test-blob-token"
$env:NODE_ENV = "development"

Write-Host "Starting vercel dev server with SESSION_SECRET and BLOB_READ_WRITE_TOKEN..."
Write-Host "SESSION_SECRET length: $($env:SESSION_SECRET.Length) chars"
Write-Host "BLOB_READ_WRITE_TOKEN: $env:BLOB_READ_WRITE_TOKEN"
Write-Host "NODE_ENV: $env:NODE_ENV"

cd "e:\Kushal\ai projects\Century Joy Complete Dashboard"
Write-Host "Current directory: $(Get-Location)"
Write-Host "Running: npx vercel dev --listen 3001"
npx vercel dev --listen 3001