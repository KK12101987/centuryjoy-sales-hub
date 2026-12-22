import gzip
import json
import subprocess
import sys

# Check the current git status and recent commits
print("=== Git Status ===")
result = subprocess.run(
    ['git', 'status'],
    capture_output=True,
    text=True,
    cwd=r'e:\Kushal\ai projects\Century Joy Complete Dashboard'
)
print(result.stdout[:500] if result.stdout else "No git status output")
print(result.stderr[:200] if result.stderr else "")

# Check recent commits
print("\\n=== Recent Git Log ===")
result = subprocess.run(
    ['git', 'log', '--oneline', '-5'],
    capture_output=True,
    text=True,
    cwd=r'e:\Kushal\ai projects\Century Joy Complete Dashboard'
)
print(result.stdout[:500] if result.stdout else "No git log output")

# Check if there are uncommitted changes
print("\\n=== Git Diff (last commit) ===")
result = subprocess.run(
    ['git', 'diff', 'HEAD~1', 'HEAD'],
    capture_output=True,
    text=True,
    cwd=r'e:\Kushal\ai projects\Century Joy Complete Dashboard'
)
print(result.stdout[:500] if result.stdout else "No diff output")

# Check the manifest for ticket/ governance versions
print("\\n=== Manifest Check ===")
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json.gz', 'rt') as f:
    manifest = json.load(f)
print(f"Tickets version: {manifest.get('tickets')}")
print(f"Governance version: {manifest.get('governance')}")

# Check if Google Drive bridge is accessible
print("\\n=== Google Drive Bridge ===")
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\src\context\DataContext.jsx', 'r') as f:
    content = f.read()
    # Extract bridge URL and secret
    import re
    bridge_match = re.search(r"BRIDGE_URL': '([^']+)'", content)
    secret_match = re.search(r"SECRET': '([^']+)'", content)
    if bridge_match:
        print(f"BRIDGE_URL: {bridge_match.group(1)}")
    if secret_match:
        print(f"SECRET: {secret_match.group(1)[:10]}... (hidden for security)")
    
    # Check for the bridge endpoints
    if "action: 'read'" in content:
        print("Read endpoint: configured")
    if "action: 'write'" in content:
        print("Write endpoint: configured")