import gzip
import json

print("=== Check Sync Status: Local vs Google Drive ===\n")

# 1. Check local governance data (what we just updated)
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    local_gov = json.load(f)

rm_dir_local = local_gov.get('rmDirectory', [])
print("LOCAL rmDirectory (Vibrant RMs):")
for rm in rm_dir_local:
    rm_name = rm.get('rm_name', '')
    if 'Vibrant' in rm_name or 'Silpa' in rm_name or 'Chandrima' in rm_name or 'Debaroti' in rm_name:
        print(f"  {rm_name}: team={rm.get('team_name')}, isPhys={rm.get('isPhysical')}, dialer_id={rm.get('dialer_id')}")

# 2. Check if there's a sync script
import os
sync_scripts = []
for root, dirs, files in os.walk(r'e:\Kushal\ai projects\Century Joy Complete Dashboard'):
    for f in files:
        if 'sync' in f.lower() and (f.endswith('.py') or f.endswith('.js')):
            sync_scripts.append(os.path.join(root, f))

print(f"\n=== Sync Scripts Found: {len(sync_scripts)} ===")
for s in sync_scripts:
    print(f"  {s}")

# 3. Check the API _store.js for how data is written
print("\n=== Checking API _store.js for write mechanism ===")
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\api\_store.js', 'r') as f:
    content = f.read()
    
# Look for write functions
import re
write_funcs = re.findall(r'(async\s+function\s+\w+|export\s+async\s+function\s+\w+|const\s+\w+\s*=\s*async)', content)
print(f"Async functions found: {len(write_funcs)}")

# Look for gdrive write
if 'gdrive' in content.lower() or 'GDRIVE' in content:
    print("  GDrive references found ✓")
    lines = content.split('\n')
    for i, line in enumerate(lines):
        if 'gdrive' in line.lower() or 'GDRIVE' in line:
            print(f"    Line {i}: {line.strip()[:100]}")

# 4. Check manifest
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'r') as f:
    manifest = json.load(f)
print(f"\n=== Local Manifest ===")
print(f"  tickets: {manifest.get('tickets')}")
print(f"  governance: {manifest.get('governance')}")

print("\n=== Key Insight ===")
print("The Vercel app reads from Google Drive via the bridge.")
print("Local changes to .local_cloud_store/ must be SYNCED to Google Drive.")
print("The sync mechanism needs to be triggered after local data changes.")