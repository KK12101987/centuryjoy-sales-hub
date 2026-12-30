# PowerShell script to upload governance blob
Remove-Item Env:\VERCEL_OIDC_TOKEN -ErrorAction SilentlyContinue
Remove-Item Env:BLOB_STORE_ID -ErrorAction SilentlyContinue

cd "E:\Kushal\ai projects\Century Joy Complete Dashboard"
vercel blob put "governance_seed.json.gz" "state/governance.json.gz" --access public