#!/usr/bin/env python3
import subprocess
import os

os.chdir(r'e:\Kushal\ai projects\Century Joy Complete Dashboard')

# Reset HEAD
subprocess.run(['git', 'reset', 'HEAD'], check=True)

# Add files
files_to_add = [
    'src/utils/auth.js',
    'api/auth.js',
    '.gitignore',
    'src/data/rmDirectory.json',
    'tests/regression.test.mjs',
    'api/_store.js',
    'sync_governance_payload.json'
]
subprocess.run(['git', 'add'] + files_to_add, check=True)

# Commit
subprocess.run(['git', 'commit', '-m', 'fix remove Arindam bypass and update Suvra email'], check=True)

# Push
subprocess.run(['git', 'push', 'origin', 'master'], check=True)

print("Done!")