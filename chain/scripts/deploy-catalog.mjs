/**
 * 部署项目目录并发布两条本地测试项目。
 * 用法：TRON_PRIVATE_KEY=... node scripts/deploy-catalog.mjs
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
const latestPath = path.join(root, 'deployments', 'addresses-latest.json')
const deployed = JSON.parse(fs.readFileSync(latestPath, 'utf8'))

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
  const source = fs.readFileSync(path.join(root, 'contracts', 'GccProjectCatalog.sol'), 'utf8')
  const input = {
    language: 'Solidity',
    sources: { 'GccProjectCatalog.sol': { content: source } },
    settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } } },
  }
  const out = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = (out.errors || []).filter(e => e.severity === 'error')
  if (errors.length) throw new Error(errors.map(e => e.formattedMessage).join('\n'))
  const c = out.contracts['GccProjectCatalog.sol'].GccProjectCatalog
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
    try {
      const info = await tronWeb.trx.getTransactionInfo(txid)
      if (!info || !Object.keys(info).length) continue
      const result = info.receipt?.result || info.result
      if (result && result !== 'SUCCESS') throw new Error(result + ' ' + txid)
      if (info.blockNumber) return info
    } catch (e) { if (String(e.message).includes('REVERT')) throw e }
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
    { abi, bytecode, feeLimit: 1_000_000_000, callValue: 0, parameters: [
      deployed.exchange,
      deployed.roles.proxy || from,
      deployed.gcc,
      process.env.PROXY_COMPANY_NAME || '山东省卿卿网络科技有限公司',
      process.env.GUARANTOR_COMPANY_NAME || '青岛众联共识网络科技有限公司',
    ] },
    from,
  )
  const txid = await signAndSend(tronWeb, tx, privateKey)
  const info = await waitOk(tronWeb, txid)
  const catalog = tronWeb.address.fromHex(info.contract_address)
  console.log('catalog', catalog)

  const c = await tronWeb.contract(abi, catalog)
  const projects = [
    {
      code: 'gcc-community',
      names: ['Community Build', '社區共建', '社区共建', 'Gemeinschaftsbau', 'Chantier commun', '共同建設'],
      summaries: [
        'Local test: shared facilities and activities',
        '本地測試項目：社區公共設施與活動',
        '本地测试项目：社区公共设施与活动',
        'Lokaler Test: Einrichtungen und Aktivitäten',
        'Test local : équipements et activités',
        'ローカルテスト：公共施設と活動',
      ],
      industries: ['Community', '社區', '社区', 'Gemeinschaft', 'Communauté', 'コミュニティ'],
      bodies: [
        '# Community Build\n\nShared facilities and activities.',
        '# 社區共建\n\n社區公共設施與活動。',
        '# 社区共建\n\n社区公共设施与活动。',
        '# Gemeinschaftsbau\n\nEinrichtungen und Aktivitäten.',
        '# Chantier commun\n\nÉquipements et activités.',
        '# 共同建設\n\n公共施設と活動。',
      ],
    },
    {
      code: 'gcc-energy',
      names: ['Community Energy', '社區能源', '社区能源', 'Gemeinschaftsenergie', 'Énergie locale', '地域エネルギー'],
      summaries: [
        'Local test: community energy and operations',
        '本地測試項目：社區能源與運維',
        '本地测试项目：社区能源与运维',
        'Lokaler Test: Energie und Betrieb',
        'Test local : énergie et exploitation',
        'ローカルテスト：エネルギーと運用',
      ],
      industries: ['Energy', '能源', '能源', 'Energie', 'Énergie', 'エネルギー'],
      bodies: [
        '# Community Energy\n\nEnergy and operations.',
        '# 社區能源\n\n社區能源與運維。',
        '# 社区能源\n\n社区能源与运维。',
        '# Gemeinschaftsenergie\n\nEnergie und Betrieb.',
        '# Énergie locale\n\nÉnergie et exploitation.',
        '# 地域エネルギー\n\nエネルギーと運用。',
      ],
    },
  ]
  for (const p of projects) {
    const t = await c.publish(p.code, p.names, p.summaries, p.industries, p.bodies).send({ feeLimit: 800_000_000 })
    await waitOk(tronWeb, t)
    console.log('published', p.names[2])
  }

  deployed.projectCatalog = catalog
  fs.writeFileSync(latestPath, JSON.stringify(deployed, null, 2))
  const devPath = path.join(root, 'deployments', 'addresses-development.json')
  if (fs.existsSync(devPath)) {
    const dev = JSON.parse(fs.readFileSync(devPath, 'utf8'))
    dev.projectCatalog = catalog
    fs.writeFileSync(devPath, JSON.stringify(dev, null, 2))
  }
  const constantPath = path.join(root, '..', 'src', 'pages', 'gcc', 'constants', 'projectCatalog.ts')
  const text = fs.readFileSync(constantPath, 'utf8')
  fs.writeFileSync(constantPath, text.replace(/export const GCC_PROJECT_CATALOG_ADDRESS = '[^']*'/, `export const GCC_PROJECT_CATALOG_ADDRESS = '${catalog}'`))
  console.log('done', catalog)
}

main().catch(e => { console.error(e.message || e); process.exit(1) })
