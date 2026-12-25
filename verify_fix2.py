import gzip
import json

# Check telemetry data availability
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

# Check Vibrant entries
vibrant = [e for e in telephony if e.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']]
print(f'Vibrant entries: {len(vibrant)}')
for v in vibrant:
    print(f"  date={v.get('d')}, r={v.get('r')}, n={v.get('n')}, k={v.get('k')}, l={v.get('l')}")

# Check rmDirectory
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print(f'\\nrmDirectory entries: {len(rm_dir)}')
for rm in rm_dir:
    if 'Vibrant' in rm.get('rm_name', '') or 'Vibrant' in rm.get('dialer_id', ''):
        print(f"  rm_name={rm.get('rm_name')}, dialer_id={rm.get('dialer_id')}, manager={rm.get('manager_name')}")

# Check the actual code change
print('\\n=== Code Change Verification ===')
with open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\src\\components\\RMProductivity\\RMProductivity.jsx', 'r') as f:
    content = f.read()
    if "selectedMonth || 'all'" in content:
        print('✓ Code change: currentMonth default = "all" is present')
    else:
        print('✗ Code change: currentMonth default = "all" NOT found')
    
    if "selectedMonth || '2026-11'" in content:
        print('✗ Old default still present')
    else:
        print('✓ Old default removed')