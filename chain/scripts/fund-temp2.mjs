import { TronWeb } from 'tronweb'
const t=new TronWeb({fullHost:'http://127.0.0.1:9090',privateKey:'a07ac552bd0257772583344f90bb24ceeb23378115c51b1693a7aa94e546e0e6'})
console.log('from',await t.trx.getBalance(t.defaultAddress.base58))
console.log('to',await t.trx.getBalance('TWw8yYx8pKgRGZD3ruSzoFPsvPGJitKajD'))
const tx=await t.trx.sendTransaction('TWw8yYx8pKgRGZD3ruSzoFPsvPGJitKajD', 5000000000)
console.log(JSON.stringify(tx).slice(0,1000))
await new Promise(r=>setTimeout(r,4000)); const t2=new TronWeb({fullHost:'http://127.0.0.1:9090'}); console.log('after',await t2.trx.getBalance('TWw8yYx8pKgRGZD3ruSzoFPsvPGJitKajD'))