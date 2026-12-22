import gzip
import json
import base64
import zlib
import os

print("=== Sync Local Governance to Google Drive ===\n")

# 1. Read the updated local governance data
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

# 2. Read the current manifest to get the etag
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'r') as f:
    manifest = json.load(f)

# 3. Prepare the payload for Google Drive bridge
# The bridge expects: { action: 'write', pathname, base64, contentType, expectedEtag }
json_bytes = json.dumps(governance, separators=(',', ':')).encode('utf-8')
compressed = zlib.compress(json_bytes, level=6)
base64_payload = base64.b64encode(compressed).decode('utf-8')

# 4. Get the expected etag from manifest (governance version)
etag = manifest.get('governance', '')
print(f"Governance version/etag from manifest: {etag}")

# 5. Save the write payload for manual execution via browser or API
write_payload = {
    "action": "write",
    "pathname": "state/governance.json.gz",
    "base64": base64_payload,
    "contentType": "application/gzip",
    "expectedEtag": etag
}

# Save to a file so we can use it
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\sync_governance_payload.json', 'w') as f:
    json.dump(write_payload, f, indent=2)

print(f"\n✅ Sync payload saved to: sync_governance_payload.json")
print(f"   Size: {len(base64_payload)} chars (compressed)")

# 6. Also show the bridge URL for manual execution
bridge_url = "https://script.google.com/macros/s/AKfycbwvC2ePrbQr8tMPgPF2aPgalJWIYFcd96ty9yIFLFAIL9WO9Ktrsy6JcUHD1go2p2HS/exec"
secret = "8487dd68514c4f96a8779f8361821326e7986b792c4646158a7f7a10edbfdf2d"

print(f"\n=== How to Execute Sync ===")
print(f"Option 1: Use the API endpoint directly (requires Vercel deploy)")
print(f"Option 2: POST to Google Drive bridge from browser console")
print(f"Option 3: Create a sync API route and call it")

# 7. Let's also create a simple browser console script
browser_script = f"""
// Run this in browser console on the deployed app
// Make sure you're logged in as admin

const payload = {json.dumps(write_payload, indent=2)};

fetch('{bridge_url}', {{
    method: 'POST',
    headers: {{ 'Content-Type': 'application/json' }},
    body: JSON.stringify(payload)
}})
.then(r => r.json())
.then(data => console.log('Sync result:', data))
.catch(err => console.error('Sync error:', err));
"""

with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\sync_browser_console.js', 'w') as f:
    f.write(browser_script)

print(f"\n✅ Browser console script saved to: sync_browser_console.js")

# 8. Show what the updated governance looks like
rm_dir = governance.get('rmDirectory', [])
print("\n=== Updated Vibrant RMs in Governance ===")
for rm in rm_dir:
    rm_name = rm.get('rm_name', '')
    if 'Vibrant' in rm_name or 'Silpa' in rm_name or 'Chandrima' in rm_name or 'Debaroti' in rm_name:
        print(f"  {rm_name}: team={rm.get('team_name')}, isPhys={rm.get('isPhysical')}, dialer_id={rm.get('dialer_id')}")

print("\n=== Next Steps ===")
print("1. Open the deployed app in browser")
print("2. Open DevTools Console (F12)")
print("3. Copy-paste the content of sync_browser_console.js")
print("4. Execute and verify success")
print("5. Hard refresh the app")
print("6. Verify Vibrant team shows correctly")

# 9. Alternatively, let's try to use the Vercel API directly
# We can create a temporary sync endpoint