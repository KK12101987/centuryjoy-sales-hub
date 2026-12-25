import gzip
import json

# Read governance file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('=== BEFORE Update ===')
for entry in rm_dir:
    if 'Vibrant' in entry.get('dialer_id', '') or 'Chandrima' in entry.get('rm_name', '') or 'Debaroti' in entry.get('rm_name', '') or 'Silpa' in entry.get('rm_name', ''):
        print(f"{entry.get('rm_name')}: dialer_id={entry.get('dialer_id')}, status={entry.get('status')}, manager={entry.get('manager_name')}, pool={entry.get('pool')}, isPhys={entry.get('isPhysical')}")

# Update manager for Vibrant team RMs from Niladri Bhadra to Arpan Ghosh
for entry in rm_dir:
    if entry.get('rm_name') in ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta']:
        entry['manager_name'] = 'Arpan Ghosh'
        print(f'Updated {entry.get("rm_name")}: manager now set to Arpan Ghosh')

# Also check if there are existing Vibrant_1/2/3 entries with Arpan Ghosh
print()
print('=== AFTER Update ===')
for entry in rm_dir:
    if 'Vibrant' in entry.get('dialer_id', '') or 'Chandrima' in entry.get('rm_name', '') or 'Debaroti' in entry.get('rm_name', '') or 'Silpa' in entry.get('rm_name', ''):
        print(f"{entry.get('rm_name')}: dialer_id={entry.get('dialer_id')}, status={entry.get('status')}, manager={entry.get('manager_name')}, pool={entry.get('pool')}, isPhys={entry.get('isPhysical')}")

# Update governanceSyncVersion
governance['governanceSyncVersion'] = '2026-12-22T13-15-32-vibrant-manager-arpan-fix'

# Write back to gzipped file
content = json.dumps(governance, indent=2)
encoded = content.encode('utf-8')

with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'wt', compresslevel=6) as f:
    f.write(content)

print(f'\nrmDirectory count: {len(governance["rmDirectory"])}')
print(f'governanceSyncVersion: {governance["governanceSyncVersion"]}')

print('\nAll Vibrant team RMs now under manager: Arpan Ghosh')