import fs from 'fs';
import zlib from 'zlib';

const gzPath = '.local_cloud_store/state__governance.json.gz';
const data = fs.readFileSync(gzPath);
const decompressed = zlib.gunzipSync(data);
console.log(decompressed.toString('utf8'));