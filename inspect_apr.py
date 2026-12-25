import gzip
import json

# Read APR archives
import os
apr_dir = 'e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store\\apr_archives'
apr_files = [f for f in os.listdir(apr_dir) if f.endswith('.json.gz')]
print('APR archive files:', len(apr_files))
for f in sorted(apr_files)[:3]:
    print(f'\\n--- {f} ---')
    with gzip.open(os.path.join(apr_dir, f), 'rt') as fh:
        apr_data = json.load(fh)
        print('APR keys:', list(apr_data.keys()) if isinstance(apr_data, dict) else 'list of ' + str(len(apr_data)))
        if isinstance(apr_data, dict):
            print('APR first 3 keys:', list(apr_data.keys())[:3])
            for k in list(apr_data.keys())[:3]:
                print(f'{k}:', str(apr_data[k])[:200])
        elif isinstance(apr_data, list) and len(apr_data) > 0:
            print('APR first item keys:', list(apr_data[0].keys()) if isinstance(apr_data[0], dict) else 'non-dict')