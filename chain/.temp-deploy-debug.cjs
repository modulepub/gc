const { TronWeb } = require('tronweb');
const solc = require('solc'); const fs = require('fs'); const path = require('path');
const KEY = 'da146374a75310b9666e834ee4ad0866d6f4035967bfc76217c5a495fff9f0d0';
const sources = {};
for (const f of fs.readdirSync('contracts')) if (f.endsWith('.sol')) sources[f] = { content: fs.readFileSync(path.join('contracts', f), 'utf8') };
const out = JSON.parse(solc.compile(JSON.stringify({ language:'Solidity', sources, settings:{ optimizer:{enabled:true,runs:1}, viaIR:true, evmVersion:'paris', outputSelection:{'*':{'*':['abi','evm.bytecode']}} } })));
const c = out.contracts['GCCExchange.sol'].GCCExchange;
(async () => {
  const tw = new TronWeb({ fullHost:'http://127.0.0.1:9090', privateKey: KEY });
  const me = tw.defaultAddress.base58;
  const tx = await tw.transactionBuilder.createSmartContract({ abi: c.abi, bytecode: c.evm.bytecode.object, feeLimit: 10_000_000_000, callValue: 0, parameters: [], visible: true }, me);
  const signed = await tw.trx.sign(tx);
  const res = await tw.trx.sendRawTransaction(signed);
  console.log('code:', res.code, 'message:', res.message ? tw.toUtf8(res.message) : '(none)');
  console.log('txid:', signed.txID);
  if (!res.code) {
    await new Promise(r => setTimeout(r, 8000));
    const info = await tw.trx.getTransactionInfo(signed.txID);
    console.log('receipt:', info?.receipt?.result, 'contract:', info?.contract_address);
  }
})().catch(e => { console.error('ERR', e.message || e); process.exit(1); });
