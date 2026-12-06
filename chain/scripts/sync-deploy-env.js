const fs = require('fs');
const path = require('path');

const deployPath = path.join(__dirname, '..', 'deployments', 'addresses-latest.json');

if (!fs.existsSync(deployPath)) {
  console.error('缺少 deployments/addresses-latest.json，请先 npm run deploy:local 或 deploy:shasta');
  process.exit(1);
}

const d = JSON.parse(fs.readFileSync(deployPath, 'utf8'));
const fullHost = d.fullHost || process.env.TRON_FULL_HOST || 'http://127.0.0.1:9090';
const slot = fullHost.includes('127.0.0.1') || fullHost.includes('localhost')
  ? 'LOCAL'
  : fullHost.includes('shasta')
    ? 'SHASTA'
    : fullHost.includes('nile')
      ? 'NILE'
      : 'MAINNET';
const lines = [
  `VITE_TRON_FULL_HOST=${fullHost}`,
  `VITE_GCC_ADDRESS=${d.gcc}`,
  `VITE_USDT_ADDRESS=${d.usdt}`,
  `VITE_GCC_EXCHANGE_ADDRESS=${d.exchange}`,
  `VITE_EXCHANGE_ADDRESS=${d.exchange}`,
  `VITE_TRON_${slot}_HOST=${fullHost}`,
  `VITE_TRON_${slot}_GCC=${d.gcc}`,
  `VITE_TRON_${slot}_USDT=${d.usdt}`,
  `VITE_TRON_${slot}_EXCHANGE=${d.exchange}`,
  `VITE_PROXY_ADDRESS=${d.roles?.proxy || ''}`,
  `VITE_GUARANTOR_ADDRESS=${d.roles?.sampleGuarantor || ''}`
];

const targets = [
  path.join(__dirname, '..', 'apps', 'dapp', '.env.local'),
  path.join(__dirname, '..', '..', 'env', '.env.development.local')
];

for (const outPath of targets) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `# GCC deploy sync ${d.deployedAt || ''}\n` + lines.join('\n') + '\n');
  console.log('Wrote', outPath);
}
