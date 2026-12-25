import gzip
import json

# Read telephony data  
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

# Show current month filter effect
print('=== All Telephony Entries by Month ===')
months = {}
for entry in telephony:
    d = entry.get('d', '')
    if d:
        m = d[:7]  # YYYY-MM
        months[m] = months.get(m, 0) + 1

for m in sorted(months.keys(), reverse=True):
    print(f"  {m}: {months[m]} entries")

# Check Vibrant entries specifically
print('\\n=== Vibrant Entries by Month ===')
vibrant_months = {}
for entry in telephony:
    if entry.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3'] or entry.get('agentId') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']:
        d = entry.get('d', '')
        if d:
            m = d[:7]
            vibrant_months[m] = vibrant_months.get(m, 0) + 1

for m in sorted(vibrant_months.keys(), reverse=True):
    print(f"  {m}: {vibrant_months[m]} entries")

# Check what the latest month would be in UI
print('\\n=== Current context: 2026-12-22 ===')
print('Latest telemetry date: 2026-12-17')
print('Vibrant data exists for: Oct, Nov, Dec 2026')