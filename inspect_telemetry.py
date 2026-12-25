import gzip
import json

# Read telephony file - it's a list
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

print('Telephony type:', type(telephony).__name__)
print('Telephony count:', len(telephony))

# Show first few items
for i, item in enumerate(telephony[:2]):
    print(f'Item {i}:', json.dumps(item, indent=2)[:500])
    print('---')

# Check if rmTelephony exists
if len(telephony) > 0 and 'rmTelephony' in telephony[0]:
    print('\nFirst item has rmTelephony key')
    rmt = telephony[0]['rmTelephony']
    print('rmTelephony type:', type(rmt).__name__)
    if isinstance(rmt, list):
        print('rmTelephony count:', len(rmt))
        for i, item in enumerate(rmt[:2]):
            print(f'rmTele Item {i}:', json.dumps(item, indent=2)[:500])
            print('---')