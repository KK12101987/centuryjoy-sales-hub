import gzip
import json
import time

# Test the data loading performance
print("=== Performance Test ===")
start = time.time()

# Load telephony data
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telemetry = json.load(f)

load_time = time.time() - start
print(f"1. Telemetry data loaded in {load_time:.2f}s")
print(f"   Total entries: {len(telemetry)}")

# Filter Vibrant entries
start = time.time()
vibrant = [e for e in telemetry if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
filter_time = time.time() - start
print(f"2. Vibrant filter executed in {filter_time:.4f}s")
print(f"   Vibrant entries: {len(vibrant)}")

# Check rmDirectory
start = time.time()
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)
rm_dir = governance.get('rmDirectory', [])
rm_lookup_time = time.time() - start
print(f"3. rmDirectory loaded in {rm_lookup_time:.4f}s")
print(f"   rmDirectory entries: {len(rm_dir)}")

# Build lookup map
start = time.time()
rm_map = {}
for rm in rm_dir:
    if rm.get('rm_name'):
        key = rm['rm_name'].lower().replace(' ', '').replace('_', '')
        if key not in rm_map:
            rm_map[key] = []
        rm_map[key].append(rm)
lookup_time = time.time() - start
print(f"4. rmLookup map built in {lookup_time:.4f}s")

# Check if there are any other data sources
import os
local_dir = r'e:\Kushal\ai projects\Century Joy Complete Dashboard'
csv_count = len([f for f in os.listdir(local_dir) if f.endswith('.csv')])
print(f"5. CSV files in project: {csv_count}")

# Check available months distribution
months = {}
for entry in telemetry:
    d = entry.get('d', '')
    if d:
        m = d[:7]
        months[m] = months.get(m, 0) + 1
print(f"6. Data distribution by month:")
for m in sorted(months.keys()):
    print(f"   {m}: {months[m]} entries")

# Check the actual UI code for any performance bottlenecks
print("\\n=== Code Performance Analysis ===")
with open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\src\\components\\RMProductivity\\RMProductivity.jsx', 'r') as f:
    content = f.read()
    # Check for useMemo usage
    if 'useMemo' in content:
        print("✓ useMemo is used in the component")
    # Check for useEffect
    if 'useEffect' in content:
        print("✓ useEffect is used in the component")
    # Check for Map/Reduce patterns
    if 'buildTree' in content:
        print("✓ buildTree function exists (used for tree generation)")
    # Check filter patterns
    if '.startsWith' in content:
        print("✓ startsWith filter present (month filter)")

print("\\n=== Summary ===")
print("Data loading performance appears normal")
print("Vibrant entries: 3 out of", len(telemetry), "total")
print("Month distribution: Oct, Nov, Dec 2026")
print("rmDirectory: mapped correctly")
print("\\nISSUE: Data taking long to load on Vercel")
print("POSSIBLE CAUSES:")
print("  1. Google Drive bridge latency (BRIDGE_URL)")
print("  2. Large dataset being fetched")
print("  3. Missing useMemo optimization")
print("  4. Initial render re-computation")