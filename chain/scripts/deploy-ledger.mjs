/**
 * 把积分合约部署到本机 Quickstart，并写入前端地址。
 * 用法：TRON_PRIVATE_KEY=... node scripts/deploy-ledger.mjs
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
      throw new Error(`${result} ${txid}`)
    return info
  }
  throw new Error(`timeout ${txid}`)
}

function compile() {
  const read = name => fs.readFileSync(path.join(root, 'contracts', name), 'utf8')
  const input = {
    language: 'Solidity',
    sources: {
      'GccLedger.sol': { content: read('GccLedger.sol') },
      'ERC1967Proxy.sol': { content: read('ERC1967Proxy.sol') },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true,
      evmVersion: 'paris',
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } },
    },
  }
  const output = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = (output.errors || []).filter(e => e.severity === 'error')
  if (errors.length)
    throw new Error(errors.map(e => e.formattedMessage).join('\n'))
  const ledger = output.contracts['GccLedger.sol'].GccLedger
  const proxy = output.contracts['ERC1967Proxy.sol'].LedgerProxy
  return {
    ledger: { abi: ledger.abi, bytecode: ledger.evm.bytecode.object },
    proxy: { abi: proxy.abi, bytecode: proxy.evm.bytecode.object },
  }
}

async function main() {
  const privateKey = deployerKey()
  const deployed = latestDeployment()
  const EXCHANGE = process.env.EXCHANGE_ADDRESS || deployed.exchange
  const GCC = process.env.GCC_ADDRESS || deployed.gcc
  const tronWeb = new TronWeb({ fullHost: HOST, privateKey: padKey(privateKey) })
  useQuickstartBlockCompat(tronWeb)
  const from = tronWeb.defaultAddress.base58
  const { ledger: ledgerArt, proxy: proxyArt } = compile()
  const adminAddress = process.env.PROXY_ADMIN || deployed.proxyAdmin
  if (!adminAddress)
    throw new Error('缺少 ProxyAdmin 地址，请先运行 npm run deploy:local / deploy:shasta')

  async function deployContract(abi, bytecode, parameters) {
    const tx = await tronWeb.transactionBuilder.createSmartContract(
      { abi, bytecode, feeLimit: Number(process.env.TRON_DEPLOY_FEE_LIMIT || 1_000_000_000), callValue: 0, parameters },
      from,
    )
    const txid = await signAndSend(tronWeb, tx, privateKey)
    const info = await waitOk(tronWeb, txid)
    return tronWeb.address.fromHex(info.contract_address)
  }

  const impl = await deployContract(ledgerArt.abi, ledgerArt.bytecode, [])
  // TronWeb 创建合约时不能带 receive/fallback 的 ABI 条目
  const proxyAbi = proxyArt.abi.filter(item => item.type !== 'receive' && item.type !== 'fallback')
  const ledger = await deployContract(proxyAbi, proxyArt.bytecode, [impl, adminAddress, EXCHANGE, GCC])
  const constantPath = path.join(root, '..', 'src', 'pages', 'gcc', 'constants', 'ledger.ts')
  const constant = fs.readFileSync(constantPath, 'utf8')
  fs.writeFileSync(
    constantPath,
    constant.replace(/export const GCC_LEDGER_ADDRESS = '[^']*'/, `export const GCC_LEDGER_ADDRESS = '${ledger}'`),
  )
  const latestPath = path.join(root, 'deployments', 'addresses-latest.json')
  if (fs.existsSync(latestPath)) {
    const latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'))
    latest.ledger = ledger
    latest.ledgerImplementation = impl
    latest.proxyAdmin = adminAddress
    fs.writeFileSync(latestPath, JSON.stringify(latest, null, 2))
  }
  console.log('ledger', ledger, 'impl', impl)
}

main().catch((error) => {
  console.error(error?.message || error)
  process.exit(1)
})
