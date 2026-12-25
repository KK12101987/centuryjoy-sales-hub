import gzip
import json

# Read telephony file
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

print('Telephony keys:', list(telephony.keys()))
print('Telephony count:', len(telephony))

# Show structure
if 'rmTelephony' in telephony:
    rm_tele = telephony['rmTelephony']
    print('rmTelephony keys:', list(rm_tele.keys()) if isinstance(rm_tele, dict) else 'array of ' + str(len(rm_tele)) + ' items')
    
    # If it's an array, show first few items
    if isinstance(rm_tele, list) and len(rm_tele) > 0:
        for i, item in enumerate(rm_tele[:3]):
            print(f'Item {i}:', json.dumps(item, indent=2)[:500])
            print('---')
    
    # If it's a dict, show keys
    if isinstance(rm_tele, dict):
        print('rmTelephony first 5 keys:', list(rm_tele.keys())[:5])
        for k in list(rm_tele.keys())[:5]:
            print(f'{k}:', json.dumps(rm_tele[k], indent=2)[:300])

# Read governance for RM mapping
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print('\nrmDirectory count:', len(rm_dir))

# Check for Vibrant RMs
vibrant_rms = [e for e in rm_dir if 'Vibrant' in e.get('dialer_id', '') or 'Silpa' in e.get('rm_name', '') or 'Chandrima' in e.get('rm_name', '') or 'Debaroti' in e.get('rm_name', '')]
print('Vibrant RMs in rmDirectory:', len(vibrant_rms))
for rm in vibrant_rms:
    print(f"  {rm.get('rm_name')}: dialer_id={rm.get('dialer_id')}, manager={rm.get('manager_name')}")