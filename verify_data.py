import gzip
import json

# Check telemetry data
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__telephony.json.gz', 'rt') as f:
    telemetry = json.load(f)

vibrant = [e for e in telemetry if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
print('Vibrant entries in telemetry: {}'.format(len(vibrant)))
for v in vibrant:
    d = v.get('d', '')
    r = v.get('r', '')
    n = v.get('n', '')
    print('  date={}, r={}, n={}'.format(d, r, n))

# Check governance
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
vibrant_in_dir = [e for e in rm_dir if 'Vibrant' in e.get('rm_name', '') or 'Vibrant' in e.get('dialer_id', '')]
print('\\nVibrant RMs in rmDirectory: {}'.format(len(vibrant_in_dir)))
for rm in vibrant_in_dir:
    rm_name = rm.get('rm_name', '')
    dialer_id = rm.get('dialer_id', '')
    manager_name = rm.get('manager_name', '')
    print('  rm_name={}, dialer_id={}, manager={}'.format(rm_name, dialer_id, manager_name))

# Check manifest
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'r') as f:
    manifest = json.load(f)
print('\\nManifest tickets version: {}'.format(manifest.get('tickets')))
print('Manifest governance version: {}'.format(manifest.get('governance')))