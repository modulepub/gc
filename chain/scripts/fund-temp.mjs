import { TronWeb } from 'tronweb'
const fromKey='a07ac552bd0257772583344f90bb24ceeb23378115c51b1693a7aa94e546e0e6'
const to='TWw8yYx8pKgRGZD3ruSzoFPsvPGJitKajD'
const t=new TronWeb({fullHost:'http://127.0.0.1:9090',privateKey:fromKey})
const bal=await t.trx.getBalance(t.defaultAddress.base58); console.log('from',t.defaultAddress.base58,'bal',bal)
const tx=await t.trx.sendTransaction(to, 5_000_000_000)
console.log('tx',tx.txid||tx.txID,tx.result)
const tb=new TronWeb({fullHost:'http://127.0.0.1:9090'}); console.log('to bal',await tb.trx.getBalance(to))