import base64
import gzip
import json
import os
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
LOCAL_STORE_DIR = BASE_DIR / ".local_cloud_store"

print("=== Sync Local Governance to Google Drive ===\n")

# 1. Read the updated local governance data (supports gzip or legacy zlib)
gov_path = LOCAL_STORE_DIR / "state__governance.json.gz"
raw_bytes = gov_path.read_bytes()
if raw_bytes[:2] == b"\x1f\x8b":
    governance = json.loads(gzip.decompress(raw_bytes).decode("utf-8"))
else:
    import zlib
    governance = json.loads(zlib.decompress(raw_bytes).decode("utf-8"))

# 2. Read the current manifest if present (without using manifest version as file etag)
manifest_path = LOCAL_STORE_DIR / "state__manifest.json"
if manifest_path.exists():
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    print(f"Governance version from manifest: {manifest.get('versions', {}).get('governance', '')}")

# 3. Prepare RFC 1952 GZIP payload (level 6) for Google Drive bridge
json_bytes = json.dumps(governance, separators=(",", ":")).encode("utf-8")
compressed = gzip.compress(json_bytes, compresslevel=6)
base64_payload = base64.b64encode(compressed).decode("utf-8")

write_payload = {
    "action": "write",
    "pathname": "state/governance.json.gz",
    "base64": base64_payload,
    "contentType": "application/gzip",
}

payload_out = BASE_DIR / "sync_governance_payload.json"
payload_out.write_text(json.dumps(write_payload, indent=2), encoding="utf-8")

print(f"\nSync payload saved to: {payload_out}")
print(f"Size: {len(base64_payload)} chars (RFC 1952 gzip base64)")

# 4. Require bridge configuration strictly from environment variables (never hardcode secrets)
bridge_url = os.environ.get("GDRIVE_BRIDGE_URL", "").strip()
bridge_secret = os.environ.get("GDRIVE_BRIDGE_SECRET", "").strip()

if bridge_url and bridge_secret:
    req_body = json.dumps({**write_payload, "secret": bridge_secret}).encode("utf-8")
    req = urllib.request.Request(
        bridge_url,
        data=req_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        res_data = json.loads(resp.read().decode("utf-8"))
    print("Bridge sync response:", res_data)
else:
    print("\nGDRIVE_BRIDGE_URL / GDRIVE_BRIDGE_SECRET not set in environment; skipped direct upload.")
    print("Set both environment variables to upload directly, or trigger POST /api/sync-governance as Super Admin.")
