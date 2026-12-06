/**
 * 本地 solc 编译 + TronWeb 部署（绕过 TronBox 在线拉编译器）
 * 用法：node scripts/deploy-tronweb.mjs [development|shasta]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import solc from 'solc';
import { TronWeb } from 'tronweb';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const network = process.argv[2] || 'development';

// TronWeb 的 createSmartContract 遇到 ABI 里的 receive/fallback 会编码失败（SIGERROR），创建时剔除
function creationAbi(abi) {
  return abi.filter((item) => item.type !== 'receive' && item.type !== 'fallback');
}

function padKey(hex) {
  return String(hex || '').replace(/^0x/i, '').padStart(64, '0');
}

const PRIVATE_KEY = padKey(
  process.env.TRON_PRIVATE_KEY ||
  'da146374a75310b996da099ea1481ce8e340dc6b33a7a4a213aa815a479e9e'
);

const HOSTS = {
  development: 'http://127.0.0.1:9090',
  shasta: 'https://api.shasta.trongrid.io'
};

const SUPPLY = '200000000000000';

function compileContract(name, sourceFile, sources) {
  const input = {
    language: 'Solidity',
    sources,
    settings: {
      // 兑换合约运行时要压在 24,576 字节以内。runs 取 1 是为了体积。
      optimizer: { enabled: true, runs: 1 },
      viaIR: true,
      evmVersion: 'paris',
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } }
    }
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors || []).filter((e) => e.severity === 'error');
  if (errors.length) {
    throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  }
  const c = output.contracts[sourceFile][name];
  if (!c?.evm?.bytecode?.object) throw new Error(`No bytecode for ${name}`);
  return { abi: c.abi, bytecode: c.evm.bytecode.object };
}

function loadSources() {
  const contractsDir = path.join(root, 'contracts');
  const read = (f) => fs.readFileSync(path.join(contractsDir, f), 'utf8');
  return {
    'GCC.sol': { content: read('GCC.sol') },
    'MockUSDT.sol': { content: read('MockUSDT.sol') },
    'GCCExchange.sol': { content: read('GCCExchange.sol') },
    'ERC1967Proxy.sol': { content: read('ERC1967Proxy.sol') },
    'ProxyAdmin.sol': { content: read('ProxyAdmin.sol') }
  };
}

async function waitTx(tronWeb, txid, tries = 20) {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const info = await tronWeb.trx.getTransactionInfo(txid);
    if (!info || !Object.keys(info).length)
      continue;
    console.log('receipt', info.receipt?.result || info.result || 'pending', info.contract_address || '');
    const result = info.receipt?.result || info.result;
    if (result && result !== 'SUCCESS')
      throw new Error(`Tx ${result}: ${txid}`);
    if (info.contract_address)
      return tronWeb.address.fromHex(info.contract_address);
    if (info.receipt?.result === 'FAILED' || info.result === 'FAILED')
      throw new Error(`Tx failed: ${txid}`);
  }
  throw new Error(`Timeout waiting contract: ${txid}`);
}

function useQuickstartBlockCompat(tronWeb) {
  const node = tronWeb.fullNode;
  const request = node.request.bind(node);
  node.request = (url, body, method) => {
    if (url === 'wallet/getblock' && method === 'post')
      return request('wallet/getnowblock', {}, 'post');
    return request(url, body, method);
  };
}

async function sendCall(label, call, feeLimit) {
  let last
  for (let i = 0; i < 8; i++) {
    try {
      const txid = await call.send({ feeLimit })
      console.log(label, txid)
      return txid
    }
    catch (error) {
      last = error
      const message = error?.message || String(error)
      if (!/SERVER_BUSY|timeout|ETIMEDOUT|ECONNRESET/i.test(message))
        throw error
      console.log(label, 'retry', message)
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    }
  }
  throw last
}

async function deploy(tronWeb, abi, bytecode, parameters = [], { feeLimit = Number(process.env.TRON_DEPLOY_FEE_LIMIT || 1_000_000_000) } = {}) {
  const tx = await tronWeb.transactionBuilder.createSmartContract(
    {
      abi,
      bytecode,
      feeLimit,
      callValue: 0,
      parameters
    },
    tronWeb.defaultAddress.base58
  );
  const signed = await tronWeb.trx.sign(tx);
  const sent = await tronWeb.trx.sendRawTransaction(signed);
  const txid = sent?.txid || sent?.txID || sent?.transaction?.txID;
  const message = sent?.message ? Buffer.from(String(sent.message), 'hex').toString() : '';
  if (!txid || sent?.result !== true || sent?.code)
    throw new Error(`${JSON.stringify(sent)} ${message}`.trim());
  console.log('tx', txid);
  return waitTx(tronWeb, txid);
}

async function main() {
  const fullHost = process.env.TRON_FULL_HOST || HOSTS[network] || HOSTS.development;
  const tronWeb = new TronWeb({ fullHost, privateKey: PRIVATE_KEY });
  if (network === 'development')
    useQuickstartBlockCompat(tronWeb);
  const deployer = tronWeb.defaultAddress.base58;

  console.log('Network:', network, fullHost);
  console.log('Deployer:', deployer);

  try {
    const bal = await tronWeb.trx.getBalance(deployer);
    console.log('TRX balance (sun):', bal);
    if (network === 'shasta' && bal < 10_000_000) {
      console.log('Requesting Shasta test TRX (最多等待 ~60s)...');
      for (let i = 0; i < 5; i++) {
        await fetch(`${fullHost}/wallet/requesttestcoin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: deployer, visible: true })
        }).catch(() => null);
        await new Promise((r) => setTimeout(r, 6000));
        const b2 = await tronWeb.trx.getBalance(deployer);
        if (b2 >= 10_000_000) {
          console.log('Faucet OK, balance sun:', b2);
          break;
        }
      }
      const finalBal = await tronWeb.trx.getBalance(deployer);
      if (finalBal < 1_000_000) {
        throw new Error(
          `Shasta 测试 TRX 不足。请打开 https://shasta.tronex.io 或 TronLink 水龙头向 ${deployer} 领 TRX 后重试 npm run deploy:shasta`
        );
      }
    }
  } catch (e) {
    if (network === 'development') {
      throw new Error(
        `本地节点不可用: ${e.message}。请先拉取并启动 Quickstart（需 Docker 可访问 registry）`
      );
    }
    throw e;
  }

  const sources = loadSources();
  const gccArt = compileContract('GCC', 'GCC.sol', { 'GCC.sol': sources['GCC.sol'] });
  const usdtArt = compileContract('MockUSDT', 'MockUSDT.sol', {
    'MockUSDT.sol': sources['MockUSDT.sol']
  });
  const exSources = {
    'GCC.sol': sources['GCC.sol'],
    'MockUSDT.sol': sources['MockUSDT.sol'],
    'GCCExchange.sol': sources['GCCExchange.sol']
  };
  const exArt = compileContract('GCCExchange', 'GCCExchange.sol', exSources);
  const adminArt = compileContract('ProxyAdmin', 'ProxyAdmin.sol', {
    'ProxyAdmin.sol': sources['ProxyAdmin.sol']
  });
  const proxyArt = compileContract('ExchangeProxy', 'ERC1967Proxy.sol', {
    'ERC1967Proxy.sol': sources['ERC1967Proxy.sol']
  });

  const resume = (value) => value ? tronWeb.address.fromHex(value.startsWith('T') ? tronWeb.address.toHex(value) : value) : '';
  let gcc = resume(process.env.RESUME_GCC);
  let usdt = resume(process.env.RESUME_USDT);
  let exchange = resume(process.env.RESUME_EXCHANGE);
  let proxyAdmin = resume(process.env.RESUME_PROXY_ADMIN);
  let exchangeImpl = resume(process.env.RESUME_EXCHANGE_IMPL);

  if (!gcc) {
    console.log('Deploying GCC...');
    gcc = await deploy(tronWeb, gccArt.abi, gccArt.bytecode, [SUPPLY]);
  }
  let freshUsdt = false;
  if (!usdt) {
    console.log('Deploying MockUSDT...');
    usdt = await deploy(tronWeb, usdtArt.abi, usdtArt.bytecode, []);
    freshUsdt = true;
  }

  const accounts = await tronWeb.trx.getAccounts?.().catch(() => null);
  const founder = resume(process.env.TRON_FOUNDER_ADDRESS || deployer);
  const userAddr =
    accounts?.[2] && String(accounts[2]).startsWith('T') ? accounts[2] : deployer;

  const upgradeOwner = resume(process.env.TRON_UPGRADE_OWNER || deployer);

  if (!exchange) {
    console.log('Deploying GCCExchange implementation...');
    exchangeImpl = await deploy(tronWeb, exArt.abi, exArt.bytecode, []);
    console.log('Deploying ProxyAdmin, upgrade owner =', upgradeOwner);
    proxyAdmin = await deploy(tronWeb, adminArt.abi, adminArt.bytecode, [upgradeOwner]);
    console.log('Deploying ExchangeProxy, founder/proxy/guarantor=', founder);
    exchange = await deploy(tronWeb, creationAbi(proxyArt.abi), proxyArt.bytecode, [
      exchangeImpl,
      proxyAdmin,
      gcc,
      usdt,
      founder
    ]);
  }

  const asBig = (value) => BigInt((value?._hex || value || '0').toString());
  const gccC = await tronWeb.contract(gccArt.abi, gcc);
  const gccBal = await gccC.balanceOf(exchange).call();
  if (asBig(gccBal) === 0n)
    await sendCall('transfer GCC', gccC.transfer(exchange, SUPPLY), 150_000_000);

  const usdtC = await tronWeb.contract(usdtArt.abi, usdt);
  if (freshUsdt)
    await sendCall('setExchange', usdtC.setExchange(exchange), 100_000_000);
  const mint = '10000000000000';
  const initialGuarantee = '1000000000000';
  for (const to of [deployer, userAddr, founder].filter(Boolean)) {
    const a = typeof to === 'string' && to.startsWith('T') ? to : tronWeb.address.fromHex(to);
    const held = await usdtC.balanceOf(a).call();
    if (asBig(held) === 0n)
      await sendCall(`mint USDT ${a}`, usdtC.mint(a, mint), 100_000_000);
  }
  const fund = process.env.TRON_FUND_ADDRESS;
  if (fund && fund.startsWith('T') && fund !== deployer) {
    await tronWeb.trx.sendTransaction(fund, 2_000_000_000);
    await sendCall(`mint USDT ${fund}`, usdtC.mint(fund, mint), 100_000_000);
    console.log('Funded', fund);
  }
  const exC = await tronWeb.contract(exArt.abi, exchange);
  if (founder === deployer) {
    // 只有部署账号就是 founder 时才能自动垫第一笔担保价；否则由 founder 自己调用
    const postedGuarantee = await exC.guaranteePrice(deployer).call();
    if (asBig(postedGuarantee) === 0n) {
      await sendCall('approve guarantee', usdtC.approve(exchange, initialGuarantee), 100_000_000);
      await sendCall('bidGuarantee', exC.bidGuarantee(initialGuarantee), 150_000_000);
    }
  } else {
    console.log('founder 与部署账号不同，跳过自动担保，请 founder 自己 bidGuarantee:', founder);
  }

  const out = {
    network,
    fullHost,
    deployedAt: new Date().toISOString(),
    gcc,
    usdt,
    exchange,
    exchangeImplementation: exchangeImpl || null,
    proxyAdmin: proxyAdmin || null,
    upgradeOwner: upgradeOwner || null,
    roles: {
      deployer,
      founder,
      proxy: founder,
      guarantor: founder,
      sampleUser: typeof userAddr === 'string' ? userAddr : tronWeb.address.fromHex(userAddr)
    }
  };

  const outDir = path.join(root, 'deployments');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `addresses-${network}.json`), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(outDir, 'addresses-latest.json'), JSON.stringify(out, null, 2));
  console.log('Done:', JSON.stringify(out, null, 2));
}

const invokedDirectly = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}

export {
  creationAbi,
  compileContract,
  loadSources,
  deploy,
  sendCall,
  useQuickstartBlockCompat,
  padKey,
  HOSTS,
};
