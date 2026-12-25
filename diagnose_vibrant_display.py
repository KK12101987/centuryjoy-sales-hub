import gzip
import json

# Check if there are any other data sources or configurations that might affect display
print("=== Investigating Vibrant Data Display ===\n")

# 1. Check the full telemetry data structure
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__telephony.json.gz', 'rt') as f:
    telemetry = json.load(f)

# Check for any Vibrant entries beyond the 3 we know about
vibrant_entries = [e for e in telemetry if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
print(f"Vibrant entries in telemetry: {len(vibrant_entries)}")

# Check all unique RM names
rm_names = set()
for e in telemetry:
    rm_names.add(e.get('rm', ''))
    rm_names.add(e.get('relationshipManager', ''))

print(f"Unique RM names found: {len(rm_names)}")
vibrant_rm_names = [name for name in rm_names if 'Vibrant' in name or 'vibrant' in name.lower()]
print(f"Vibrant-related RM names: {vibrant_rm_names}")

# 2. Check if there are months other than Dec 2026
months = set()
for e in telemetry:
    d = e.get('d', '')
    if d:
        months.add(d[:7])  # Get YYYY-MM

print(f"\nData months: {sorted(months)}")

# 3. Check the manifest for any versioning issues
try:
    with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'r') as f:
        manifest = json.load(f)
    print(f"\nManifest: tickets={manifest.get('tickets')}, governance={manifest.get('governance')}")
except Exception as e:
    print(f"\nManifest read error: {e}")

# 4. Check for any duplicate or conflicting entries
print("\n=== Checking for potential issues ===")

# Check for entries with missing or incorrect fields
invalid_entries = []
for i, e in enumerate(telemetry):
    if not e.get('r'):
        invalid_entries.append(f"Entry {i}: missing 'r' (dialer_id)")
    if not e.get('rm') and not e.get('relationshipManager'):
        invalid_entries.append(f"Entry {i}: missing RM reference")

if invalid_entries:
    print(f"Entries with issues: {len(invalid_entries)}")
    for ie in invalid_entries[:5]:  # Show first 5
        print(f"  {ie}")
else:
    print("All telemetry entries have required fields ✓")

# 5. Check rmDirectory for any Vibrant entries that might not map correctly
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
vibrant_in_dir = [e for e in rm_dir if 'Vibrant' in e.get('rm_name', '') or 'Vibrant' in e.get('dialer_id', '')]
print(f"\nVibrant RMs in rmDirectory: {len(vibrant_in_dir)}")
for rm in vibrant_in_dir:
    print(f"  - {rm.get('rm_name')}: dialer_id={rm.get('dialer_id')}, isPhys={rm.get('isPhysical')}, team={rm.get('team_name')}")

print("\n=== Summary ===")
print("If data loads fast but doesn't display, possible causes:")
print("  1. Month selector still set to specific month instead of 'all'")
print("  2. Cached data from previous deployment")
print("  3. UI filtering by team/pod not including Vibrant")
print("  4. rmDirectory mapping issue for specific RMs")