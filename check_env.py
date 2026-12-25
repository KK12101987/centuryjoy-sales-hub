import json
import os

# Check if .env files exist
print("=== Environment Check ===\n")

# Check local .env
local_env = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\.env"
if os.path.exists(local_env):
    with open(local_env) as f:
        content = f.read()
        if 'GDRIVE' in content:
            print("✓ .env.local exists with GDRIVE config")
        if 'VERCEL' in content:
            print("✓ .env.local exists with VERCEL config")
else:
    print("✗ .env.local not found at:", local_env)

# Check vercel.json
vercel_json = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\vercel.json"
if os.path.exists(vercel_json):
    with open(vercel_json) as f:
        config = json.load(f)
    print("✓ vercel.json exists")
    # Check for environment variables
    if 'env' in config:
        print("  env vars in vercel.json:")
        for k, v in config['env'].items():
            if 'GDRIVE' in k.upper() or 'SECRET' in k.upper():
                print(f"    {k}: {v}")
else:
    print("✗ vercel.json not found")

# Check if env vars are set in the system
print("\n=== System Environment Variables ===")
env_vars = ['GDRIVE_BRIDGE_URL', 'GDRIVE_BRIDGE_SECRET', 'BLOB_READ_WRITE_TOKEN']
for var in env_vars:
    val = os.environ.get(var, '')
    if val:
        # Only show first 20 chars for security
        print(f"  {var}: {val[:20]}...")
    else:
        print(f"  {var}: (not set)")

# Check the actual BRIDGE_URL and SECRET from DataContext
print("\n=== DataContext BRIDGE Config ===")
with open(r"e:\Kushal\ai projects\Century Joy Complete Dashboard\src\context\DataContext.jsx", 'r') as f:
    content = f.read()
    import re
    bridge_match = re.search(r"BRIDGE_URL': '([^']+)'", content)
    secret_match = re.search(r"SECRET': '([^']+)'", content)
    if bridge_match:
        print(f"  BRIDGE_URL: {bridge_match.group(1)}")
    if secret_match:
        print(f"  SECRET: {secret_match.group(1)[:10]}... (hidden)")