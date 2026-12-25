import gzip
import json

# Read telephony data
with gzip.open('e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\state__telephony.json.gz', 'rt') as f:
    telephony = json.load(f)

# Check for Vibrant entries specifically
print('=== Vibrant Entries ===')
for entry in telephony:
    if entry.get('r') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3'] or entry.get('agentId') in ['Vibrant_1', 'Vibrant_2', 'Vibrant_3']:
        print(f"r={entry.get('r')}, agentId={entry.get('agentId')}, n={entry.get('n')}, k={entry.get('k')}, nc={entry.get('nc')}, h={entry.get('h')}, l={entry.get('l')}, i={entry.get('i')}, b={entry.get('b')}, bp={entry.get('bp')}, bnp={entry.get('bnp')}, tp={entry.get('tp')}")