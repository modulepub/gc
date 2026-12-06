/**
 * 部署投票文档合约，并写入前端地址。
 * 用法：TRON_PRIVATE_KEY=... node scripts/deploy-document.mjs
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
const deployed = JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'addresses-latest.json'), 'utf8'))

function padKey(hex) { return String(hex || '').replace(/^0x/i, '').padStart(64, '0') }
function hexToBytes(hex) {
  const clean = hex.replace(/^0x/i, '')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}
function bytesToHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }

function useQuickstartBlockCompat(tronWeb) {
  const node = tronWeb.fullNode
  const request = node.request.bind(node)
  node.request = (url, body, method) => {
    if (url === 'wallet/getblock' && method === 'post')
      return request('wallet/getnowblock', {}, 'post')
    return request(url, body, method)
  }
}

function compile() {
  const source = fs.readFileSync(path.join(root, 'contracts', 'GccDocument.sol'), 'utf8')
  const input = {
    language: 'Solidity',
    sources: { 'GccDocument.sol': { content: source } },
    settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } } },
  }
  const out = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = (out.errors || []).filter(e => e.severity === 'error')
  if (errors.length) throw new Error(errors.map(e => e.formattedMessage).join('\n'))
  const c = out.contracts['GccDocument.sol'].GccDocument
  return { abi: c.abi, bytecode: c.evm.bytecode.object }
}

async function signAndSend(tronWeb, tx, privateKey) {
  const sig = secp256k1.sign(hexToBytes(tx.txID), hexToBytes(padKey(privateKey)), { lowS: true })
  const compact = sig.toCompactRawBytes()
  const full = new Uint8Array(65)
  full.set(compact, 0)
  full[64] = sig.recovery
  tx.signature = [bytesToHex(full)]
  const sent = await tronWeb.trx.sendRawTransaction(tx)
  const txid = sent?.txid || sent?.transaction?.txID || tx.txID
  if (!txid || sent?.result === false) throw new Error(JSON.stringify(sent))
  return txid
}

async function waitOk(tronWeb, txid) {
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1500))
    const info = await tronWeb.trx.getTransactionInfo(txid)
    if (!info || !Object.keys(info).length) continue
    const result = info.receipt?.result || info.result
    if (result && result !== 'SUCCESS') throw new Error(result + ' ' + txid)
    if (info.blockNumber) return info
  }
  throw new Error('timeout ' + txid)
}

async function main() {
  const privateKey = process.env.TRON_PRIVATE_KEY
  if (!privateKey) throw new Error('需要 TRON_PRIVATE_KEY')
  const tronWeb = new TronWeb({ fullHost: HOST, privateKey: padKey(privateKey) })
  if (HOST.includes('127.0.0.1') || HOST.includes('localhost'))
    useQuickstartBlockCompat(tronWeb)
  const from = tronWeb.defaultAddress.base58
  const { abi, bytecode } = compile()
  const tx = await tronWeb.transactionBuilder.createSmartContract(
    { abi, bytecode, feeLimit: 1_000_000_000, callValue: 0, parameters: [deployed.exchange] },
    from,
  )
  const txid = await signAndSend(tronWeb, tx, privateKey)
  const info = await waitOk(tronWeb, txid)
  const document = tronWeb.address.fromHex(info.contract_address)
  deployed.document = document
  fs.writeFileSync(path.join(root, 'deployments', 'addresses-latest.json'), JSON.stringify(deployed, null, 2))
  const constantPath = path.join(root, '..', 'src', 'pages', 'gcc', 'constants', 'document.ts')
  const text = fs.readFileSync(constantPath, 'utf8')
  fs.writeFileSync(constantPath, text.replace(/export const GCC_DOCUMENT_ADDRESS = '[^']*'/, `export const GCC_DOCUMENT_ADDRESS = '${document}'`))
  console.log('document', document)
}

main().catch(e => { console.error(e.message || e); process.exit(1) })
