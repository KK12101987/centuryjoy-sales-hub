import gzip
import json

# Read governance file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('=== UPDATED rmDirectory - Vibrant Team Entries with Manager Arpan Ghosh ===')
for entry in rm_dir:
    if 'Vibrant' in entry.get('dialer_id', '') or 'Chandrima' in entry.get('rm_name', '') or 'Debaroti' in entry.get('rm_name', '') or 'Silpa' in entry.get('rm_name', ''):
        print(f"{entry.get('rm_name')}: dialer_id={entry.get('dialer_id')}, status={entry.get('status')}, manager={entry.get('manager_name')}, pool={entry.get('pool')}, isPhys={entry.get('isPhysical')}")

print()
print('Total rmDirectory count:', len(rm_dir))
print('governanceSyncVersion:', governance.get('governanceSyncVersion'))