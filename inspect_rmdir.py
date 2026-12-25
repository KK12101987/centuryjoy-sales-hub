import gzip
import json

# Read governance file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

print('Governance keys:', list(governance.keys()))
print('rmDirectory count:', len(governance.get('rmDirectory', [])))
print()

# Show rmDirectory entries
rm_dir = governance.get('rmDirectory', [])
for i, entry in enumerate(rm_dir):
    print(f'{i+1}. {entry.get("rm_name", "N/A")}: dialer_id={entry.get("dialer_id", "N/A")}, status={entry.get("status", "N/A")}, manager={entry.get("manager_name", "N/A")}, pool={entry.get("pool", "N/A")}, isPhys={entry.get("isPhysical", "N/A")}')

print()
print('customTeams:', governance.get('customTeams', []))
print('publicModulesConfig:', governance.get('publicModulesConfig', {}))