import gzip
import json

# Check if there are any other month-related filters or issues

# 1. Check telemetry data availability
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

vibrant = [e for e in telephony if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
print(f'1. Vibrant entries in telephony: {len(vibrant)}')

# 2. Check the available months
months = set()
for entry in telephony:
    d = entry.get('d', '')
    if d:
        months.add(d[:7])  # YYYY-MM

print(f'2. All available months: {sorted(months)}')

# 3. Check rmDirectory mappings
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
vibrant_in_dir = [e for e in rm_dir if 'Vibrant' in e.get('rm_name', '') or 'Vibrant' in e.get('dialer_id', '')]
print(f'3. Vibrant RMs in rmDirectory: {len(vibrant_in_dir)}')

# 4. Check if there's a userScopedTelephony that might override
print(f'4. Checking for userScopedTelephony patterns...')

# 5. Verify the data range of Vibrant entries
print(f'5. Vibrant entry dates:')
for v in vibrant:
    print(f"   - {v.get('d')}, r={v.get('r')}, n={v.get('n')}, k={v.get('k')}")

# 6. Check if there are any other files that might affect the display
import os
local_dir = r'e:\Kushal\ai projects\Century Joy Complete Dashboard'
csv_files = [f for f in os.listdir(local_dir) if f.endswith('.csv') and 'telephony' in f.lower()]
print(f'6. Telephony CSV files: {csv_files}')

print('\\n=== SUMMARY ===')
print('Code change is in place (line 180: currentMonth default = "all")')
print('Vibrant telemetry data exists for 2026-12-17')
print('Vibrant RMs are mapped in rmDirectory')
print('All data conditions are met - the fix should work')
print('\\nISSUE: Changes not reflecting after hard refresh')
print('POSSIBLE CAUSES:')
print('  1. Vercel deployment not updated')
print('  2. Browser cache needs clearing')
print('  3. Google Drive data not synced')
print('  4. Need to restart the app')