import gzip
import json
import csv
import os

# Read and decompress the governance file
gov_path = r'.\local_cloud_store\state__governance.json.gz'
if os.path.exists(gov_path):
    with gzip.open(gov_path, 'rt', encoding='utf-8') as f:
        data = json.load(f)
    
    users = data.get('users', [])
    
    # Write to CSV
    output_file = 'users_export.csv'
    with open(output_file, 'w', newline='', encoding='utf-8') as csvfile:
        fieldnames = ['email', 'name', 'role', 'designation', 'managerKey', 'captainKey', 'teamName', 'status', 'isPhysicalOnly', 'canUploadQA', 'canUploadL2', 'mustChangePassword', 'passwordChanged', 'hasCustomPassword']
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        
        for u in users:
            # Only write safe fields (no passwordHash or passwordSalt)
            safe_user = {
                'email': u.get('email', ''),
                'name': u.get('name', ''),
                'role': u.get('role', ''),
                'designation': u.get('designation', ''),
                'managerKey': u.get('managerKey', ''),
                'captainKey': u.get('captainKey', ''),
                'teamName': u.get('teamName', ''),
                'status': u.get('status', 'active'),
                'isPhysicalOnly': u.get('isPhysicalOnly', False),
                'canUploadQA': u.get('canUploadQA', False),
                'canUploadL2': u.get('canUploadL2', False),
                'mustChangePassword': u.get('mustChangePassword', False),
                'passwordChanged': u.get('passwordChanged', False),
                'hasCustomPassword': u.get('hasCustomPassword', True)
            }
            writer.writerow(safe_user)
    
    print(f'Exported {len(users)} users to {output_file}')
else:
    print('Governance file not found')