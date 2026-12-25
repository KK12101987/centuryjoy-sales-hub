import gzip
import json

# Read governance rmDirectory
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('=== rmDirectory Vibrant Entries ===')
for entry in rm_dir:
    if 'Vibrant' in entry.get('dialer_id', '') or 'Silpa' in entry.get('rm_name', '') or 'Chandrima' in entry.get('rm_name', '') or 'Debaroti' in entry.get('rm_name', ''):
        dialer = entry.get('dialer_id', '')
        norm_dialer = ','.join(str(d).strip().lower() for d in (dialer.split(',') if dialer else []))
        print(f"rm_name={entry.get('rm_name')}, dialer_id={dialer}, norm={norm_dialer}, manager={entry.get('manager_name')}, status={entry.get('status')}")