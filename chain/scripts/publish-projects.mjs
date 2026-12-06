/**
 * 部署项目目录，并把社区路演项目发布上去。
 * 用法：TRON_PRIVATE_KEY=... node scripts/publish-projects.mjs
 * 只发到本机 Quickstart。私钥必须是目录的服务公司（部署者）。
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import solc from 'solc'
import { TronWeb } from 'tronweb'
import { secp256k1 } from '@noble/curves/secp256k1'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const HOST = process.env.TRON_FULL_HOST || 'http://127.0.0.1:9090'

function latestDeployment() {
  return JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'addresses-latest.json'), 'utf8'))
}

function deployerKey() {
  if (process.env.TRON_PRIVATE_KEY)
    return process.env.TRON_PRIVATE_KEY
  const src = fs.readFileSync(path.join(__dirname, 'deploy-tronweb.mjs'), 'utf8')
  const matched = src.match(/TRON_PRIVATE_KEY \|\|\s*'([0-9a-fA-F]+)'/)
  if (!matched)
    throw new Error('需要 TRON_PRIVATE_KEY')
  return matched[1]
}
const SOURCE = process.env.PROJECT_LIST_URL
  || 'https://qingapi.iqingqing.net/pub/project/pmProject/roadshowList?pageNo=1&pageSize=50'
const FEE = 150_000_000

function padKey(hex) {
  return String(hex || '').replace(/^0x/i, '').padStart(64, '0')
}

function hexToBytes(hex) {
  const clean = hex.replace(/^0x/i, '')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++)
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

function bytesToHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function clipUtf8(text, maxBytes) {
  const raw = Buffer.from(String(text || '').replace(/\s+/g, ' ').trim(), 'utf8')
  if (raw.length <= maxBytes)
    return raw.toString('utf8')
  const mark = Buffer.from('…')
  let end = maxBytes - mark.length
  while (end > 0 && (raw[end] & 0b11000000) === 0b10000000)
    end -= 1
  return `${raw.subarray(0, end).toString('utf8')}…`
}

function compile() {
  const source = fs.readFileSync(path.join(root, 'contracts', 'GccProjectCatalog.sol'), 'utf8')
  const input = {
    language: 'Solidity',
    sources: { 'GccProjectCatalog.sol': { content: source } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'paris',
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } },
    },
  }
  const output = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = (output.errors || []).filter(e => e.severity === 'error')
  if (errors.length)
    throw new Error(errors.map(e => e.formattedMessage).join('\n'))
  const c = output.contracts['GccProjectCatalog.sol'].GccProjectCatalog
  return { abi: c.abi, bytecode: c.evm.bytecode.object }
}

function useQuickstartBlockCompat(tronWeb) {
  const node = tronWeb.fullNode
  const request = node.request.bind(node)
  node.request = (url, body, method) => {
    if (url === 'wallet/getblock' && method === 'post')
      return request('wallet/getnowblock', {}, 'post')
    return request(url, body, method)
  }
}

async function signAndSend(tronWeb, tx, privateKey) {
  const key = hexToBytes(padKey(privateKey))
  const sig = secp256k1.sign(hexToBytes(tx.txID), key, { lowS: true })
  const compact = sig.toCompactRawBytes()
  const full = new Uint8Array(65)
  full.set(compact, 0)
  full[64] = sig.recovery
  tx.signature = [bytesToHex(full)]
  const sent = await tronWeb.trx.sendRawTransaction(tx)
  const txid = sent?.txid || sent?.transaction?.txID || tx.txID
  if (!txid || sent?.result === false)
    throw new Error(JSON.stringify(sent))
  return txid
}

async function waitOk(tronWeb, txid) {
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 1500))
    const info = await tronWeb.trx.getTransactionInfo(txid)
    if (!info || !Object.keys(info).length)
      continue
    const result = info.receipt?.result || info.result
    if (result && result !== 'SUCCESS')
      throw new Error(`${result} ${txid} ${info.resMessage ? Buffer.from(info.resMessage, 'hex').toString() : ''}`)
    return info
  }
  throw new Error(`timeout ${txid}`)
}

async function main() {
  const privateKey = deployerKey()
  const deployed = latestDeployment()
  const EXCHANGE = process.env.EXCHANGE_ADDRESS || deployed.exchange
  const GCC = process.env.GCC_ADDRESS || deployed.gcc
  /** 公司名称：部署时写进合约，之后没有任何改名入口 */
  const PROXY_NAME = process.env.PROXY_COMPANY_NAME || '山东省卿卿网络科技有限公司'
  const GUARANTOR_NAME = process.env.GUARANTOR_COMPANY_NAME || '青岛众联共识网络科技有限公司'
  const tronWeb = new TronWeb({ fullHost: HOST, privateKey: padKey(privateKey) })
  useQuickstartBlockCompat(tronWeb)
  const proxy = tronWeb.defaultAddress.base58
  console.log('proxy', proxy, 'trx', await tronWeb.trx.getBalance(proxy))

  const { abi, bytecode } = compile()
  let catalog = process.env.CATALOG_ADDRESS || ''
  if (!catalog) {
    const createTx = await tronWeb.transactionBuilder.createSmartContract(
      { abi, bytecode, feeLimit: 1_000_000_000, callValue: 0, parameters: [EXCHANGE, proxy, GCC, PROXY_NAME, GUARANTOR_NAME] },
      proxy,
    )
    const createId = await signAndSend(tronWeb, createTx, privateKey)
    console.log('deploy', createId)
    const info = await waitOk(tronWeb, createId)
    catalog = tronWeb.address.fromHex(info.contract_address)
  }
  console.log('catalog', catalog)
  console.log('服务公司:', PROXY_NAME)
  console.log('担保公司:', GUARANTOR_NAME)

  const response = await fetch(SOURCE)
  const body = await response.json()
  const records = body?.data?.records || body?.records || []
  if (!records.length)
    throw new Error('路演列表是空的')
  let published = 0
  for (const card of records) {
    const code = String(card.pmRootProjectCode || '').trim()
    const name = clipUtf8(card.pmProjectName || code, 120)
    const summary = clipUtf8(card.pmProjectDesc || '', 360)
    const industry = clipUtf8(card.tags?.[0]?.pmTagName || '', 40)
    const names = Array(6).fill(name)
    const summaries = Array(6).fill(summary || name)
    const industries = Array(6).fill(industry || '社区')
    const bodies = Array(6).fill(`# ${name}\n\n${summary || name}`)
    const built = await tronWeb.transactionBuilder.triggerSmartContract(
      catalog,
      'publish(string,string[],string[],string[],string[])',
      { feeLimit: FEE },
      [
        { type: 'string', value: code },
        { type: 'string[]', value: names },
        { type: 'string[]', value: summaries },
        { type: 'string[]', value: industries },
        { type: 'string[]', value: bodies },
      ],
      proxy,
    )
    if (!built?.transaction)
      throw new Error(`组交易失败 ${name} ${JSON.stringify(built)}`)
    const txid = await signAndSend(tronWeb, built.transaction, privateKey)
    await waitOk(tronWeb, txid)
    published += 1
    console.log('published', published, name)
  }

  const latestPath = path.join(root, 'deployments', 'addresses-latest.json')
  const latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'))
  latest.projectCatalog = catalog
  fs.writeFileSync(latestPath, JSON.stringify(latest, null, 2))
  const devPath = path.join(root, 'deployments', 'addresses-development.json')
  if (fs.existsSync(devPath)) {
    const dev = JSON.parse(fs.readFileSync(devPath, 'utf8'))
    dev.projectCatalog = catalog
    fs.writeFileSync(devPath, JSON.stringify(dev, null, 2))
  }
  const constantPath = path.join(root, '..', 'src', 'pages', 'gcc', 'constants', 'projectCatalog.ts')
  const constant = fs.readFileSync(constantPath, 'utf8')
  fs.writeFileSync(
    constantPath,
    constant.replace(/export const GCC_PROJECT_CATALOG_ADDRESS = '[^']*'/, `export const GCC_PROJECT_CATALOG_ADDRESS = '${catalog}'`),
  )
  console.log('done', catalog, 'count', published)
}

main().catch((error) => {
  console.error(error?.message || error)
  process.exit(1)
})
