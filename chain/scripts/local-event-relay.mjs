/**
 * 本地 Quickstart 的 DocumentVersion 事件中继，仅供开发测试。
 * 用法：node scripts/local-event-relay.mjs
 * 端口：8788
 */
import fs from 'fs'
import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import { TronWeb } from 'tronweb'
import { AbiCoder, id } from 'ethers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const HOST = process.env.TRON_FULL_HOST || 'http://127.0.0.1:19090'
const PORT = Number(process.env.RELAY_PORT || 8788)
const deployed = JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'addresses-latest.json'), 'utf8'))
const document = String(process.env.DOCUMENT_ADDRESS || deployed.document || '')
const topic0 = id('DocumentVersion(bytes32,uint8,uint256,uint256,bytes32,address,string,string,string)').toLowerCase().replace(/^0x/, '')
const coder = AbiCoder.defaultAbiCoder()
const tw = new TronWeb({ fullHost: HOST })
const documentHex = document ? toHex(tw.address.toHex(document)) : ''

const documents = []
const seenTx = new Set()
const pending = new Map()
let lastBlock = 0

function toHex(value) {
  return String(value || '').replace(/^0x/i, '').toLowerCase()
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

function defer(txid) {
  const attempts = (pending.get(txid) || 0) + 1
  if (attempts >= 120) {
    pending.delete(txid)
    seenTx.add(txid)
  }
  else {
    pending.set(txid, attempts)
  }
}

function addressOfTopic(topic) {
  return tw.address.fromHex('41' + toHex(topic).slice(-40))
}

async function processTx(txid) {
  if (seenTx.has(txid))
    return
  let info
  try {
    info = await tw.trx.getTransactionInfo(txid)
  }
  catch {
    defer(txid)
    return
  }
  if (!info?.id) {
    defer(txid)
    return
  }
  const logs = info.log || []
  if (!logs.length) {
    defer(txid)
    return
  }
  seenTx.add(txid)
  pending.delete(txid)
  for (const log of logs) {
    if (toHex(log.address).slice(-40) !== documentHex.slice(-40))
      continue
    const topics = (log.topics || []).map(toHex)
    if (topics[0] !== topic0)
      continue
    try {
      const [kind, voteId, version, contentHash, authorName, title, body] = coder.decode(
        ['uint8', 'uint256', 'uint256', 'bytes32', 'string', 'string', 'string'],
        '0x' + toHex(log.data),
      )
      documents.push({
        key: '0x' + topics[1],
        kind: Number(kind),
        voteId: voteId.toString(),
        version: Number(version),
        contentHash,
        author: addressOfTopic(topics[2]),
        authorName,
        title,
        body,
        block: info.blockNumber,
        txid,
      })
      console.log('doc', title, 'v' + version, 'block', info.blockNumber)
    }
    catch (e) {
      console.error('decode', e.message)
    }
  }
}

async function scanBlock(block) {
  const txs = block?.transactions || []
  const number = block?.block_header?.raw_data?.number
  console.log('scan', number, 'txs', txs.length)
  for (const tx of txs) {
    const txid = typeof tx === 'string' ? tx : (tx.txID || tx.txid)
    if (txid)
      await processTx(txid)
  }
}

async function tick() {
  try {
    const block = await tw.trx.getCurrentBlock()
    const number = block?.block_header?.raw_data?.number || 0
    if (number > lastBlock) {
      await sleep(1200)
      for (let n = lastBlock + 1; n <= number; n++) {
        try {
          const b = await tw.trx.getBlockByNumber(n)
          await scanBlock(b)
        }
        catch {}
      }
      lastBlock = number
    }
    for (const txid of [...pending.keys()])
      await processTx(txid)
  }
  catch {}
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.url?.startsWith('/documents')) {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ documents, lastBlock, document }))
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ ok: true, lastBlock, document }))
})

server.listen(PORT, '127.0.0.1', async () => {
  console.log('relay http://127.0.0.1:' + PORT, 'document', document)
  try {
    const block = await tw.trx.getCurrentBlock()
    lastBlock = block?.block_header?.raw_data?.number || 0
  }
  catch {}
  async function loop() {
    await tick()
    setTimeout(loop, 800)
  }
  loop()
})
