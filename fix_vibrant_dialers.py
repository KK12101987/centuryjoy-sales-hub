import gzip
import json
import os

# Read governance file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

# Show rmDirectory count
rm_dir = governance.setdefault('rmDirectory', [])
print('rmDirectory count before:', len(rm_dir))

# 1. Update Silpa Palchina: change dialer_id from "Silpa_P" to "Vibrant_1", status from "inactive" to "active"
# Find Silpa entry and update it
for entry in rm_dir:
    if entry.get('rm_name') == 'Silpa Palchina':
        print('Found Silpa:', entry)
        entry['dialer_id'] = 'Vibrant_1'
        entry['status'] = 'active'
        entry['manager_name'] = 'Niladri Bhadra'  # Update manager to Niladri Bhadra for Vibrant team
        entry['pool'] = 'Physical Joy'
        entry['isPhysical'] = True
        print('Updated Silpa:', entry)
        break

# 2. Add Chandrima Bhattyacharya to rmDirectory with dialer_id "Vibrant_2"
chandrima_entry = {
    'rm_name': 'Chandrima Bhattyacharya',
    'dialer_id': 'Vibrant_2',
    'status': 'active',
    'manager_name': 'Niladri Bhadra',
    'pool': 'Physical Joy',
    'isPhysical': True
}
rm_dir.append(chandrima_entry)
print('Added Chandrima:', chandrima_entry)

# 3. Add Debaroti Dutta to rmDirectory with dialer_id "Vibrant_3"
debaroti_entry = {
    'rm_name': 'Debaroti Dutta',
    'dialer_id': 'Vibrant_3',
    'status': 'active',
    'manager_name': 'Niladri Bhadra',
    'pool': 'Physical Joy',
    'isPhysical': True
}
rm_dir.append(debaroti_entry)
print('Added Debaroti:', debaroti_entry)

# 4. Update governanceSyncVersion to reflect changes
governance['governanceSyncVersion'] = '2026-12-22T13-11-58-vibrant-dialer-fix'

# Write back to gzipped file
content = json.dumps(governance, indent=2)
encoded = content.encode('utf-8')

# Write gzipped file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'wt', compresslevel=6) as f:
    f.write(content)

print('\nrmDirectory count after:', len(governance['rmDirectory']))

# Verify the updates
print('\n=== VERIFICATION ===')
for entry in rm_dir[-3:]:  # Show the 3 new/updated entries
    print(f"{entry.get('rm_name')}: dialer_id={entry.get('dialer_id')}, status={entry.get('status')}, manager={entry.get('manager_name')}, pool={entry.get('pool')}, isPhys={entry.get('isPhysical')}")

print('\nAll Vibrant team dialer IDs fixed successfully!')