// Check current API function count from vercel.json
const fs = require('fs');
const vercelConfig = fs.readFileSync('vercel.json', 'utf8');
const config = JSON.parse(vercelConfig);

console.log('📊 Vercel Project Configuration:');
console.log('Framework:', config.framework);
console.log('Output Directory:', config.outputDirectory);
console.log('Build Command:', config.buildCommand);

// Count API functions
const functions = config.functions || {};
const apiFiles = Object.keys(functions).filter(f => f.startsWith('api/'));
console.log('\n🔌 API Functions:');
apiFiles.forEach(f => {
  const fnConfig = functions[f];
  const duration = fnConfig?.maxDuration ? ` (maxDuration: ${fnConfig.maxDuration}s)` : '';
  console.log(`  - ${f}${duration}`);
});

const apiCount = apiFiles.length;
console.log(`\n📈 Total API functions: ${apiCount}`);
console.log(`✅ Within Hobby plan limit (12): ${apiCount <= 12 ? 'YES' : 'NO'}`);

// Check if there's a buffer
const buffer = apiCount <= 10 ? 'Good buffer' : 'Getting close';
console.log(`📝 Status: ${buffer} (${apiCount}/12 functions)`);