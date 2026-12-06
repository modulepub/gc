const { TronWeb } = require('tronweb');
const fs = require('fs');
const dep = JSON.parse(fs.readFileSync('deployments/addresses-latest.json', 'utf8'));
const SERVICE_KEY = '50C6EAD8646D6ED21F43762D406115A84E11BA1E671B28E6139CA1701931C471';
const DEPLOYER_KEY = 'da146374a75310b9666e834ee4ad0866d6f4035967bfc76217c5a495fff9f0d0';

const wait = ms => new Promise(r => setTimeout(r, ms));
async function send(tw, label, promise, waitMs = 6000) {
  const res = await promise;
  const txid = typeof res === 'string' ? res : res.txid || res.transaction?.txID;
  console.log(label, 'tx', txid);
  await wait(waitMs);
  return txid;
}

(async () => {
  const svc = new TronWeb({ fullHost: 'http://127.0.0.1:9090', privateKey: SERVICE_KEY });
  const depTw = new TronWeb({ fullHost: 'http://127.0.0.1:9090', privateKey: DEPLOYER_KEY });

  const usdtJson = JSON.parse(fs.readFileSync('artifacts/contracts/MockUSDT.sol/MockUSDT.json', 'utf8')).abi
    || JSON.parse(fs.readFileSync('artifacts/contracts/MockUSDT.sol/MockUSDT.json', 'utf8'));
  const gccJson = JSON.parse(fs.readFileSync('artifacts/contracts/GCC.sol/GCC.json', 'utf8')).abi;
  const exArt = JSON.parse(fs.readFileSync('artifacts/contracts/GCCExchange.sol/GCCExchange.json', 'utf8')).abi;

  const usdt = await svc.contract(usdtJson, dep.usdt);
  const ex = await svc.contract(exArt, dep.exchange);
  const gccSvc = await svc.contract(gccJson, dep.gcc);

  console.log('SERVICE trx:', (await svc.trx.getBalance(svc.defaultAddress.base58)).toString());
  console.log('SERVICE usdt:', (await usdt.balanceOf(svc.defaultAddress.base58).call()).toString());

  await send(svc, 'approve', usdt.approve(dep.exchange, '1000000000000').send({ feeLimit: 100_000_000 }));
  await send(svc, 'bidGuarantee', ex.bidGuarantee('1000000000000').send({ feeLimit: 200_000_000 }), 8000);
  console.log('guaranteePrice:', (await ex.guaranteePrice(svc.defaultAddress.base58).call()).toString());

  // deployer 转一些 GCC 给服务公司
  const gccDep = await depTw.contract(gccJson, dep.gcc);
  await send(depTw, 'transfer GCC', gccDep.transfer(svc.defaultAddress.base58, '1000000000000').send({ feeLimit: 150_000_000 }), 8000);

  console.log('FINAL trx:', (await svc.trx.getBalance(svc.defaultAddress.base58)).toString());
  console.log('FINAL usdt:', (await usdt.balanceOf(svc.defaultAddress.base58).call()).toString());
  console.log('FINAL gcc:', (await gccSvc.balanceOf(svc.defaultAddress.base58).call()).toString());
})().catch(e => { console.error('ERR', e.message || e); process.exit(1); });
