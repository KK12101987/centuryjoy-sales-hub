import gzip
import json

with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('=== Updating Vibrant Team RM managers to Arpan Ghosh ===')
for entry in rm_dir:
    rm_name = entry.get('rm_name', '')
    if rm_name in ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta']:
        entry['manager_name'] = 'Arpan Ghosh'
        print('Updated ' + rm_name + ': manager now Arpan Ghosh')

# Write back to gzipped file
content = json.dumps(governance, indent=2)
encoded = content.encode('utf-8')

with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'wt', compresslevel=6) as f:
    f.write(content)

print()
print('=== Verify Updated Manager Assignments ===')
for entry in rm_dir:
    rm_name = entry.get('rm_name', '')
    if rm_name in ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta']:
        print(rm_name + ': manager=' + entry.get('manager_name', ''))

print()
print('governanceSyncVersion:', governance.get('governanceSyncVersion'))
print('Updated to: 2026-12-22T13-15-32-vibrant-manager-arpan-fix')
governance['governanceSyncVersion'] = '2026-12-22T13-15-32-vibrant-manager-arpan-fix'

# Write final update
content = json.dumps(governance, indent=2)
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'wt', compresslevel=6) as f:
    f.write(content)

print('All Vibrant team RMs now under manager: Arpan Ghosh')