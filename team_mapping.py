import gzip
import json

print("=== Deep Dive: Team Mapping Issue ===\n")

# Check rmDirectory team assignments
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])
print("=== rmDirectory Team Assignments ===")
for rm in rm_dir:
    rm_name = rm.get('rm_name', '')
    dialer_id = rm.get('dialer_id', '')
    team = rm.get('team_name', '')
    is_phys = rm.get('isPhysical', '')
    manager = rm.get('manager_name', '')
    print(f"  {rm_name}: dialer_id={dialer_id}, team={team}, isPhys={is_phys}, manager={manager}")

print("\n=== Expected vs Actual ===")
print("Expected (from user requests):")
print("  - Silpa Palchina: Vibrant_1, under Vibrant team")
print("  - Chandrima Bhattyacharya: Vibrant_2, under Vibrant team")
print("  - Debaroti Dutta: Vibrant_3, under Vibrant team")
print()
print("Actual from rmDirectory:")
for rm in rm_dir:
    rm_name = rm.get('rm_name', '')
    if 'Vibrant' in rm_name or 'Silpa' in rm_name or 'Chandrima' in rm_name or 'Debaroti' in rm_name:
        dialer_id = rm.get('dialer_id', '')
        team = rm.get('team_name', '')
        print(f"  {rm_name}: team={team} {'✓' if 'Vibrant' in team else '✗'}")

# Check the DataContext resolve logic
print("\n=== Checking DataContext resolveByDir logic ===")
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\src\context\DataContext.jsx', 'r') as f:
    content = f.read()
    # Find resolveByDir function
    import re
    match = re.search(r'resolveByDir\s*\([^)]*\)\s*\{[^}]*\}', content, re.DOTALL)
    if match:
        print("Found resolveByDir function (showing first 500 chars):")
        print(match.group()[:500])
    else:
        print("resolveByDir function not found in current file")
        # Search for the pattern
        if 'resolveByDir' in content:
            lines = content.split('\n')
            for i, line in enumerate(lines):
                if 'resolveByDir' in line:
                    print(f"Line {i}: {line.strip()}")