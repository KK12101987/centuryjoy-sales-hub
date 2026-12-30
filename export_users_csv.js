const fs = require('fs');
const zlib = require('zlib');

// Read and decompress the governance file
const govPath = '.local_cloud_store/state__governance.json.gz';
const csvPath = 'users_export.csv';

if (fs.existsSync(govPath)) {
    const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(govPath)).toString('utf8'));
    const users = data.users || [];
    
    const headers = ['email','name','role','designation','managerKey','captainKey','teamName','status','isPhysicalOnly','canUploadQA','canUploadL2','mustChangePassword','passwordChanged','hasCustomPassword'];
    let csv = headers.join(',') + '\n';
    
    users.forEach(u => {
        const row = [
            u.email || '',
            u.name || '',
            u.role || '',
            u.designation || '',
            u.managerKey || '',
            u.captainKey || '',
            u.teamName || '',
            u.status || 'active',
            u.isPhysicalOnly || false,
            u.canUploadQA || false,
            u.canUploadL2 || false,
            u.mustChangePassword || false,
            u.passwordChanged || false,
            u.hasCustomPassword !== false
        ];
        csv += row.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',') + '\n';
    });
    
    fs.writeFileSync(csvPath, csv);
    console.log('Exported ' + users.length + ' users to ' + csvPath);
} else {
    console.log('Governance file not found');
}