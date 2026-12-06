/**
 * 给已经部署的本地兑换合约接上「转入 USDT 就按公价转出 GCC」。
 * 测试币不能改字节码，所以部署一枚新的 MockUSDT，把原持有量铸到新币上，再升级兑换合约改用新币。
 * GCC、兑换合约地址和股本账本保持不变。
 *
 * 用法：node scripts/enable-usdt-transfer-buy.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Interface } from 'ethers';
import { TronWeb } from 'tronweb';
import {
  compileContract,
  loadSources,
  deploy,
  sendCall,
  useQuickstartBlockCompat,
  padKey,
} from './deploy-tronweb.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const fullHost = process.env.TRON_FULL_HOST || 'http://127.0.0.1:9090';
const addressesPath = path.join(root, 'deployments', 'addresses-latest.json');
const progressPath = path.join(root, 'deployments', 'usdt-buy-hook.json');

const PRIVATE_KEY = padKey(
  process.env.TRON_PRIVATE_KEY ||
  'da146374a75310b996da099ea1481ce8e340dc6b33a7a4a213aa815a479e9e'
);

function asBig(value) {
  return BigInt((value?._hex || value || '0').toString());
}

function loadProgress() {
  if (!fs.existsSync(progressPath))
    return {};
  return JSON.parse(fs.readFileSync(progressPath, 'utf8'));
}

function saveProgress(progress) {
  fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2));
}

async function holderAddresses(tronWeb, oldUsdt, book) {
  const found = new Set();
  const add = (value) => {
    if (!value || typeof value !== 'string')
      return;
    try {
      const base58 = value.startsWith('T')
        ? value
        : tronWeb.address.fromHex(value.replace(/^0x/i, ''));
      if (base58.startsWith('T'))
        found.add(base58);
    }
    catch {
      /* 跳过空地址 */
    }
  };
  add(book.exchange);
  add(book.gcc);
  for (const value of Object.values(book.roles || {}))
    add(value);

  let fingerprint = '';
  for (let page = 0; page < 30; page++) {
    const url = new URL(`/v1/contracts/${oldUsdt}/events`, fullHost);
    url.searchParams.set('event_name', 'Transfer');
    url.searchParams.set('limit', '200');
    url.searchParams.set('order_by', 'block_timestamp,asc');
    if (fingerprint)
      url.searchParams.set('fingerprint', fingerprint);
    const res = await fetch(url);
    if (!res.ok)
      break;
    const body = await res.json();
    for (const item of body.data || []) {
      const result = item.result || {};
      add(result.from || result['0']);
      add(result.to || result['1']);
    }
    fingerprint = body.meta?.fingerprint || '';
    if (!fingerprint)
      break;
  }
  return [...found];
}

async function main() {
  const book = JSON.parse(fs.readFileSync(addressesPath, 'utf8'));
  const tronWeb = new TronWeb({ fullHost, privateKey: PRIVATE_KEY });
  useQuickstartBlockCompat(tronWeb);
  const progress = loadProgress();
  const sources = loadSources();
  const usdtArt = compileContract('MockUSDT', 'MockUSDT.sol', {
    'MockUSDT.sol': sources['MockUSDT.sol'],
  });
  const exArt = compileContract('GCCExchange', 'GCCExchange.sol', {
    'GCC.sol': sources['GCC.sol'],
    'MockUSDT.sol': sources['MockUSDT.sol'],
    'GCCExchange.sol': sources['GCCExchange.sol'],
  });

  let newUsdt = progress.newUsdt || '';
  if (!newUsdt) {
    console.log('Deploying MockUSDT...');
    newUsdt = await deploy(tronWeb, usdtArt.abi, usdtArt.bytecode, []);
    progress.newUsdt = newUsdt;
    saveProgress(progress);
  }
  console.log('New USDT', newUsdt);

  let newImpl = progress.newImpl || '';
  if (!newImpl) {
    console.log('Deploying GCCExchange implementation...');
    newImpl = await deploy(tronWeb, exArt.abi, exArt.bytecode, []);
    progress.newImpl = newImpl;
    saveProgress(progress);
  }
  console.log('New implementation', newImpl);

  const oldUsdtC = await tronWeb.contract(usdtArt.abi, book.usdt);
  const newUsdtC = await tronWeb.contract(usdtArt.abi, newUsdt);
  const holders = await holderAddresses(tronWeb, book.usdt, book);
  console.log('Holders', holders.length);
  for (const account of holders) {
    let oldBal = 0n;
    try {
      oldBal = asBig(await oldUsdtC.balanceOf(account).call());
    }
    catch {
      oldBal = 0n;
    }
    if (oldBal === 0n)
      continue;
    const held = asBig(await newUsdtC.balanceOf(account).call());
    if (held >= oldBal)
      continue;
    const mint = (oldBal - held).toString();
    await sendCall(`mint ${account} ${mint}`, newUsdtC.mint(account, mint), 150_000_000);
  }

  const exC = await tronWeb.contract(exArt.abi, book.exchange);
  const current = tronWeb.address.fromHex(String(await exC.usdt().call()).replace(/^0x/i, ''));
  if (current !== newUsdt) {
    const adminAbi = [{
      inputs: [
        { name: 'proxy', type: 'address' },
        { name: 'implementation_', type: 'address' },
        { name: 'data', type: 'bytes' },
      ],
      name: 'upgradeAndCall',
      outputs: [],
      stateMutability: 'payable',
      type: 'function',
    }];
    const data = new Interface(['function adoptUsdt(address next)'])
      .encodeFunctionData('adoptUsdt', [newUsdt]);
    const admin = await tronWeb.contract(adminAbi, book.proxyAdmin);
    await sendCall(
      'upgradeAndCall',
      admin.upgradeAndCall(book.exchange, newImpl, data),
      1_000_000_000,
    );
  }

  const hooked = String(await newUsdtC.exchange().call() || '');
  const hookedBase58 = hooked.startsWith('T')
    ? hooked
    : tronWeb.address.fromHex(hooked.replace(/^0x/i, ''));
  if (hookedBase58 !== book.exchange)
    await sendCall('setExchange', newUsdtC.setExchange(book.exchange), 150_000_000);

  book.usdt = newUsdt;
  book.exchangeImplementation = newImpl;
  book.deployedAt = new Date().toISOString();
  fs.writeFileSync(addressesPath, JSON.stringify(book, null, 2));
  console.log('Updated', addressesPath);
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
