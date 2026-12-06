/**
 * 给已有兑换代理换上当前 GCCExchange 实现。不新开代理，不改存储。
 * 用法：TRON_PRIVATE_KEY=... node scripts/upgrade-exchange.mjs
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import solc from 'solc'
import { TronWeb } from 'tronweb'
import {
  compileContract,
  loadSources,
  deploy,
  sendCall,
  useQuickstartBlockCompat,
  padKey,
} from './deploy-tronweb.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const HOST = process.env.TRON_FULL_HOST || 'http://127.0.0.1:9090'
const LIMIT = 24576

function runtimeBytes() {
  const sources = loadSources()
  const input = {
    language: 'Solidity',
    sources: {
      'GCC.sol': sources['GCC.sol'],
      'MockUSDT.sol': sources['MockUSDT.sol'],
      'GCCExchange.sol': sources['GCCExchange.sol'],
    },
    settings: {
      optimizer: { enabled: true, runs: 1 },
      viaIR: true,
      evmVersion: 'paris',
      outputSelection: {
        'GCCExchange.sol': { GCCExchange: ['evm.deployedBytecode.object'] },
      },
    },
  }
  const output = JSON.parse(solc.compile(JSON.stringify(input)))
  const errors = (output.errors || []).filter(item => item.severity === 'error')
  if (errors.length)
    throw new Error(errors.map(item => item.formattedMessage).join('\n'))
  const object = output.contracts['GCCExchange.sol'].GCCExchange.evm.deployedBytecode.object
  return object.length / 2
}

function readBook() {
  return JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'addresses-latest.json'), 'utf8'))
}

function writeBook(book) {
  const text = JSON.stringify(book, null, 2)
  for (const name of ['addresses-latest.json', 'addresses-development.json'])
    fs.writeFileSync(path.join(root, 'deployments', name), text)
}

async function main() {
  const privateKey = process.env.TRON_PRIVATE_KEY
  if (!privateKey)
    throw new Error('需要 TRON_PRIVATE_KEY')
  const bytes = runtimeBytes()
  console.log('runtime', bytes)
  if (bytes > LIMIT)
    throw new Error(`运行时 ${bytes} 超过 ${LIMIT}`)

  const book = readBook()
  const tronWeb = new TronWeb({ fullHost: HOST, privateKey: padKey(privateKey) })
  useQuickstartBlockCompat(tronWeb)
  const from = tronWeb.defaultAddress.base58
  if (from !== book.upgradeOwner)
    throw new Error(`当前账号 ${from} 不是升级主人 ${book.upgradeOwner}`)

  const sources = loadSources()
  const art = compileContract('GCCExchange', 'GCCExchange.sol', {
    'GCC.sol': sources['GCC.sol'],
    'MockUSDT.sol': sources['MockUSDT.sol'],
    'GCCExchange.sol': sources['GCCExchange.sol'],
  })
  const exchange = book.exchange
  const before = await tronWeb.contract([
    { name: 'version', type: 'function', stateMutability: 'pure', inputs: [], outputs: [{ type: 'string' }] },
    { name: 'quote', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
    { name: 'equityPool', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  ], exchange)
  const quoteBefore = String(await before.quote().call())
  const poolBefore = String(await before.equityPool().call())
  console.log('before', String(await before.version().call()), 'quote', quoteBefore, 'pool', poolBefore)

  console.log('Deploying GCCExchange implementation...')
  const impl = await deploy(tronWeb, art.abi, art.bytecode, [])
  const admin = await tronWeb.contract([
    {
      name: 'upgrade',
      type: 'function',
      stateMutability: 'nonpayable',
      inputs: [
        { name: 'proxy', type: 'address' },
        { name: 'implementation_', type: 'address' },
      ],
      outputs: [],
    },
  ], book.proxyAdmin)
  await sendCall('upgrade', admin.upgrade(exchange, impl), 300_000_000)

  const after = await tronWeb.contract([
    { name: 'version', type: 'function', stateMutability: 'pure', inputs: [], outputs: [{ type: 'string' }] },
    { name: 'quote', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
    { name: 'equityPool', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  ], exchange)
  const version = String(await after.version().call())
  const quoteAfter = String(await after.quote().call())
  const poolAfter = String(await after.equityPool().call())
  if (version !== '1.1.0')
    throw new Error(`version ${version}`)
  if (quoteAfter !== quoteBefore || poolAfter !== poolBefore)
    throw new Error(`状态变了 quote ${quoteBefore}->${quoteAfter} pool ${poolBefore}->${poolAfter}`)

  book.exchangeImplementation = impl
  book.deployedAt = new Date().toISOString()
  writeBook(book)
  console.log('upgraded', exchange, 'impl', impl, 'version', version)
}

main().catch((error) => {
  console.error(error?.message || error)
  process.exit(1)
})
