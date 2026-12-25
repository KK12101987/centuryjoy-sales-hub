import gzip
import json

with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('=== Vibrant Team RMs - Current Manager Assignments ===')
for entry in rm_dir:
    dialer_id = entry.get('dialer_id', '')
    rm_name = entry.get('rm_name', '')
    if 'Vibrant' in dialer_id or 'Chandrima' in rm_name or 'Debaroti' in rm_name or 'Silpa' in rm_name:
        print(rm_name + ': dialer_id=' + dialer_id + ', manager=' + entry.get('manager_name', '') + ', status=' + str(entry.get('status', '')))

print()
print('governanceSyncVersion:', governance.get('governanceSyncVersion'))
print('Total rmDirectory entries:', len(rm_dir))