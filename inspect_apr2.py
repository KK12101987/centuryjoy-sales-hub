import gzip
import json
import os

# List APR files
apr_dir = 'e:\\Kushal\\ai projects\\Century Joy Complete Dashboard\\.local_cloud_store'
all_files = os.listdir(apr_dir)
apr_files = [f for f in all_files if f.startswith('apr_archives__apr-')]
print('APR archive files:', len(apr_files))

# Read the most recent APR file
if apr_files:
    latest_apr = sorted(apr_files)[-1]
    print('\\nLatest APR file:', latest_apr)
    with gzip.open(os.path.join(apr_dir, latest_apr), 'rt') as f:
        apr_data = json.load(f)
    print('APR data type:', type(apr_data).__name__)
    print('APR data count:', len(apr_data) if isinstance(apr_data, list) else 'dict')
    
    if isinstance(apr_data, dict):
        print('APR keys:', list(apr_data.keys())[:10])
        for k in list(apr_data.keys())[:5]:
            v = apr_data[k]
            print(f'{k}: type={type(v).__name__}, len={len(v) if hasattr(v, "__len__") else "N/A"}, sample={str(v)[:200]}')
    elif isinstance(apr_data, list) and len(apr_data) > 0:
        print('APR first item keys:', list(apr_data[0].keys()) if isinstance(apr_data[0], dict) else 'non-dict')
        print('APR first item:', json.dumps(apr_data[0], indent=2)[:500])