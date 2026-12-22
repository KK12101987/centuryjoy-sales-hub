import gzip
import json

print("=== Fix: Update rmDirectory Team for Vibrant RMs ===\n")

# Read current governance data
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance = json.load(f)

rm_dir = governance.get('rmDirectory', [])

# Update the three Vibrant RMs
print("Updating rmDirectory entries for Vibrant team RMs...")
for rm in rm_dir:
    rm_name = rm.get('rm_name', '')
    dialer_id = rm.get('dialer_id', '')
    
    if rm_name == 'Silpa Palchina' and dialer_id == 'Vibrant_1':
        rm['team_name'] = 'Vibrant'
        print(f"  ✓ Updated Silpa Palchina: team_name = 'Vibrant'")
    
    elif rm_name == 'Chandrima Bhattyacharya' and dialer_id == 'Vibrant_2':
        rm['team_name'] = 'Vibrant'
        rm['isPhysical'] = True
        print(f"  ✓ Updated Chandrima Bhattyacharya: team_name = 'Vibrant', isPhys = True")
    
    elif rm_name == 'Debaroti Dutta' and dialer_id == 'Vibrant_3':
        rm['team_name'] = 'Vibrant'
        rm['isPhysical'] = True
        print(f"  ✓ Updated Debaroti Dutta: team_name = 'Vibrant', isPhys = True")

# Save updated governance data
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'wt') as f:
    json.dump(governance, f)

# Verify the updates
print("\n=== Verification ===")
with gzip.open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__governance.json.gz', 'rt') as f:
    governance_updated = json.load(f)

rm_dir_updated = governance_updated.get('rmDirectory', [])
for rm in rm_dir_updated:
    rm_name = rm.get('rm_name', '')
    dialer_id = rm.get('dialer_id', '')
    team = rm.get('team_name', '')
    is_phys = rm.get('isPhysical', '')
    if 'Vibrant' in rm_name or 'Silpa' in rm_name or 'Chandrima' in rm_name or 'Debaroti' in rm_name:
        print(f"  {rm_name}: team={team}, isPhys={is_phys}, dialer_id={dialer_id}")

# Update manifest to bump version
with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'r') as f:
    manifest = json.load(f)

# Increment tickets and governance counters
current_tickets = manifest.get('tickets', 0)
current_governance = manifest.get('governance', 0)
manifest['tickets'] = current_tickets + 1 if current_tickets else 1
manifest['governance'] = current_governance + 1 if current_governance else 1

with open(r'e:\Kushal\ai projects\Century Joy Complete Dashboard\.local_cloud_store\state__manifest.json', 'w') as f:
    json.dump(manifest, f)

print(f"\n=== Manifest Updated ===")
print(f"  tickets: {manifest['tickets']}")
print(f"  governance: {manifest['governance']}")

print("\n=== Done! ===")
print("Now redeploy to Vercel and Vibrant team data should display correctly.")
print("The RM Telephony Productivity screen will show Vibrant RMs under 'Vibrant' team.")