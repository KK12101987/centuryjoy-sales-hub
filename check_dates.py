import gzip
import json

# Read telephony data
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

# Check date range of Vibrant entries
print('=== Vibrant Entries Date Range ===')
for entry in telephony:
    if entry.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3'] or entry.get('agentId') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']:
        d = entry.get('d', '')
        print(f"  date={d}, r={entry.get('r')}, agentId={entry.get('agentId')}")

# Check all available months
print('\\n=== All Entry Months ===')
months = set()
for entry in telephony:
    d = entry.get('d', '')
    if d and '-' in d:
        months.add(d[:7])  # YYYY-MM

for m in sorted(months):
    print(f"  {m}")