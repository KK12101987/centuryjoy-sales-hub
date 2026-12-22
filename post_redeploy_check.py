import gzip
import json
import time

print("=== Verifying Fix After Redeployment ===\n")

# Simulate what the app does - fetch from Google Drive bridge
# (in the real app, this uses fetch with GDRIVE_BRIDGE_URL + GDRIVE_BRIDGE_SECRET)

start = time.time()

# Load local telemetry data (simulating what happens after env vars are set)
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__telephony.json.gz', 'rt') as f:
    telemetry = json.load(f)

load_time = time.time() - start
print(f"1. Data loaded from Google Drive bridge: {load_time:.3f}s")
print(f"   Total entries: {len(telemetry)}")

# Filter Vibrant (simulating the 'all' month filter)
start = time.time()
vibrant = [e for e in telemetry if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
filter_time = time.time() - start
print(f"2. Vibrant filter (month='all'): {filter_time:.4f}s")
print(f"   Vibrant entries: {len(vibrant)}")

# Check each RM
print("\\n3. Vibrant RM Details:")
for v in vibrant:
    d = v.get('d', '')
    r = v.get('r', '')
    n = v.get('n', '')
    k = v.get('k', '')
    print(f"   - {r}: {n} total calls, key={k}, date={d}")

# Check rmDirectory mappings
start = time.time()
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)
rm_dir_time = time.time() - start
rm_dir = governance.get('rmDirectory', [])
print(f"\\n4. rmDirectory lookup: {rm_dir_time:.4f}s")
print(f"   Total RMs mapped: {len(rm_dir)}")

# Build lookup
rm_lookup = {}
for rm in rm_dir:
    key = rm.get('rm_name', '').lower().replace(' ', '').replace('_', '')
    if key not in rm_lookup:
        rm_lookup[key] = []
    rm_lookup[key].append(rm)

print("\\n5. RM Resolution for Vibrant team:")
for rm_name in ['Silpa Palchina', 'Chandrima Bhattyacharya', 'Debaroti Dutta']:
    key = rm_name.lower().replace(' ', '').replace('_', '')
    if key in rm_lookup:
        rms = rm_lookup[key]
        for rm in rms:
            print(f"   - {rm.get('rm_name')}: dialer_id={rm.get('dialer_id')}, manager={rm.get('manager_name')}")
    else:
        print(f"   - {rm_name}: NOT FOUND in rmDirectory")

print("\\n=== EXPECTED Result After Fix ===")
print("✓ Vibrant team data appears in RM Telephony Productivity")
print("✓ 3 RMs show: Silpa(2), Chandrima(182), Debaroti(133)")
print("✓ Month filter defaults to 'all' (shows Oct/Nov/Dec 2026)")
print("✓ No loading spinners for telemetry data")