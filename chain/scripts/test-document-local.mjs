import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { TronWeb } from 'tronweb'
import { id } from 'ethers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const HOST = process.env.TRON_FULL_HOST || 'http://127.0.0.1:19090'
const PK = process.env.TRON_PRIVATE_KEY
const deployed = JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'addresses-latest.json'), 'utf8'))
const tw = new TronWeb({ fullHost: HOST, privateKey: PK })

const USDT = [{ inputs: [{ name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }], name: 'approve', outputs: [{ type: 'bool' }], stateMutability: 'nonpayable', type: 'function' }]
const EX = [
  { inputs: [{ name: 'amount', type: 'uint256' }], name: 'deposit', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'amount', type: 'uint256' }], name: 'requestEquityWithdraw', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [], name: 'withdrawRequestSeq', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
]
const DOC = [{ inputs: [{ name: 'key', type: 'bytes32' }, { name: 'kind', type: 'uint8' }, { name: 'voteId', type: 'uint256' }, { name: 'authorName', type: 'string' }, { name: 'title', type: 'string' }, { name: 'body', type: 'string' }], name: 'publishAndBind', outputs: [], stateMutability: 'nonpayable', type: 'function' }]

async function wait(txid) {
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 1500))
    try {
      const info = await tw.trx.getTransactionInfo(txid)
      if (info && info.id) return info
    } catch {}
  }
  throw new Error('timeout ' + txid)
}

async function main() {
  const usdt = await tw.contract(USDT, deployed.usdt)
  const ex = await tw.contract(EX, deployed.exchange)
  const doc = await tw.contract(DOC, deployed.document)
  let txid = await usdt.approve(deployed.exchange, 100_000_000).send({ feeLimit: 300_000_000 })
  await wait(txid); console.log('approve ok')
  txid = await ex.deposit(100_000_000).send({ feeLimit: 300_000_000 })
  await wait(txid); console.log('deposit ok')
  txid = await ex.requestEquityWithdraw(1_000_000).send({ feeLimit: 300_000_000 })
  await wait(txid); console.log('request ok')
  const seq = String(await ex.withdrawRequestSeq().call())
  console.log('seq', seq)
  const key = id('test-vote-1')
  txid = await doc.publishAndBind(key, 4, seq, '测试发起人', '测试投票标题十一', '第十一版正文：缺失 txinfo 也重试验证索引。').send({ feeLimit: 300_000_000 })
  await wait(txid); console.log('publish ok', txid)
}
main().catch(e => { console.error(e.message || e); process.exit(1) })
