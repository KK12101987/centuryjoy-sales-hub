import json
import os

# Read vercel.json to see if env vars are configured there
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\vercel.json', 'r') as f:
    config = json.load(f)

# Check for env in vercel.json
if 'env' in config:
    print("env vars in vercel.json:")
    for k, v in config['env'].items():
        print(f"  {k} = {v}")
else:
    print("No 'env' section in vercel.json")
    print("Current keys:", list(config.keys()))

# Check if there's a .env.production or similar
print("\n=== Checking for env files ===")
import glob
env_files = glob.glob(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.env*')
for ef in env_files:
    print(f"Found: {ef}")
    with open(ef) as f:
        content = f.read()
        if 'GDRIVE' in content.upper():
            print("  Contains GDRIVE config!")
        if 'BRIDGE' in content.upper():
            print("  Contains BRIDGE config!")

# Summary
print("\n=== SUMMARY ===")
print("The app needs GDRIVE_BRIDGE_URL and GDRIVE_BRIDGE_SECRET")
print("to fetch telemetry data from Google Drive.")
print("Without these, the app shows empty/loading state.")
print("\nAdd to Vercel Dashboard → Project Settings → Env Vars:")
print("  GDRIVE_BRIDGE_URL: https://script.google.com/macros/s/AKfycbwvC2ePrbQr8tMPgPF2aPgalJWIYFcd96ty9yIFLFAIL9WO9Ktrsy6JcUHD1go2p2HS/exec")
print("  GDRIVE_BRIDGE_SECRET: 8487dd68514c4f96a8779f8361821326e7986b792c4646158a7f7a10edbfdf2d")