import { TronWeb } from 'tronweb'
import { EQUITY_WITHDRAW_ABI, EXCHANGE_TRADE_ABI, ORDER_ABI, STAKE_ABI, TRC20_WRITE_ABI } from '../constants/exchangeTradeAbi'
import { GCC_LEDGER_ADDRESS, LEDGER_READ_ABI } from '../constants/ledger'
import { GCC_PROJECT_CATALOG_ADDRESS, PROJECT_CATALOG_ABI } from '../constants/projectCatalog'
import { GCC_DOCUMENT_ADDRESS, VOTE_ID_ABI, VOTE_STATUS_ABI } from '../constants/document'
import { shimQuickstartGetBlock } from '../constants/tronNodes'
import { formatTronAddressFromCall, loadContractOnReadNode, loadReadContract } from './tronReadClient'
import { getActiveTronNetwork, getEffectiveTronFullHost } from './useTronNode'
import { ensureTronLinkAccounts } from './useTronWallet'

const ONE = 1_000_000n
/** 与合约 SETTLEMENT_GAS 相同。gas 价为 0 时，挂单 USDT 仍须多于这个数。 */
const MIN_HANG_PAY = 60_000n
const FEE_LIMIT = 300_000_000

export function parseTokenAmount(input: string): bigint {
  const s = input.trim()
  if (!/^\d+(\.\d{1,6})?$/.test(s))
    throw new Error('数量最多 6 位小数')
  const [whole, frac = ''] = s.split('.')
  const raw = BigInt(whole) * ONE + BigInt(frac.padEnd(6, '0'))
  if (raw <= 0n)
    throw new Error('数量要大于 0')
  return raw
}

export function formatTokenAmount(raw: bigint): string {
  const whole = raw / ONE
  const frac = (raw % ONE).toString().padStart(6, '0').replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole.toString()
}

/** 当前股份占比。part、whole 都用最小单位。外面没有 GCC 时没有占比。 */
export function formatSharePercent(part: bigint, whole: bigint): string {
  if (whole <= 0n)
    return '—'
  if (part <= 0n)
    return '0%'
  const scaled = (part * 1_000_000n) / whole
  if (scaled <= 0n)
    return '<0.0001%'
  const wholePct = scaled / 10_000n
  const frac = (scaled % 10_000n).toString().padStart(4, '0').replace(/0+$/, '')
  return frac ? `${wholePct}.${frac}%` : `${wholePct}%`
}

export function previewUsdtCost(amountText: string, quoteText: string): string {
  const amount = parseTokenAmount(amountText)
  const quote = parseTokenAmount(quoteText)
  return formatTokenAmount((amount * quote) / ONE)
}

/** 转入这么多 USDT 时，合约按公价转出的 GCC。 */
export function previewGccOut(usdtText: string, quoteText: string): string {
  const usdtAmount = parseTokenAmount(usdtText)
  const quote = parseTokenAmount(quoteText)
  const gccOut = (usdtAmount * ONE) / quote
  if (gccOut <= 0n)
    throw new Error('按当前公价这笔到账 GC 为 0')
  return formatTokenAmount(gccOut)
}

function asBigint(raw: unknown): bigint {
  if (typeof raw === 'bigint')
    return raw
  if (typeof raw === 'number' && Number.isFinite(raw))
    return BigInt(Math.trunc(raw))
  const s = typeof raw === 'object' && raw && 'toString' in raw
    ? String((raw as { toString: () => string }).toString())
    : String(raw ?? '0')
  const text = s.trim()
  if (text.startsWith('0x') || text.startsWith('0X'))
    return BigInt(text)
  if (/^\d+$/.test(text))
    return BigInt(text)
  throw new Error('链上读数失败')
}

function injectedWallet(): any {
  // #ifdef H5
  const tw = (window as any).tronWeb
  if (tw?.ready && tw.defaultAddress?.base58)
    return tw
  // #endif
  return null
}

/** 写操作一律用注入的钱包（TronLink），不存在任何本地私钥代签 */
function walletTronWeb(): any {
  const injected = injectedWallet()
  if (injected)
    return injected
  throw new Error('请先连接 TronLink')
}

function requireContracts() {
  const network = getActiveTronNetwork()
  if (!network?.exchange || !network.gcc || !network.usdt)
    throw new Error(network ? `「${network.label}」还没有合约地址` : '当前环境没有配置波场网络')
  return network
}

function decodeChainMessage(tw: any, raw: string): string {
  if (/^[0-9a-fA-F]+$/.test(raw) && raw.length >= 8) {
    try {
      const text = tw.toUtf8?.(raw)
      if (text)
        return String(text)
    }
    catch { /* 保持原文 */ }
  }
  return raw
}

async function waitOk(tw: any, txid: string): Promise<void> {
  if (!txid)
    throw new Error('交易没有发出')
  for (let i = 0; i < 20; i++) {
    const info = await tw.trx.getTransactionInfo(txid)
    const result = info?.receipt?.result || info?.result
    if (result && result !== 'SUCCESS') {
      const raw = String(info?.resMessage || result)
      throw new Error(decodeChainMessage(tw, raw))
    }
    if (info?.blockNumber || result === 'SUCCESS')
      return
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('交易确认超时')
}

function describeWalletSignError(error: unknown): string {
  const detail = error as { code?: number, message?: string } | null
  const raw = String(detail?.message || error || '')
  if (detail?.code === 4001 || /declin|cancel|reject|拒绝|取消/i.test(raw))
    return '你在 TronLink 里取消了签名'
  if (/invalid transaction/i.test(raw))
    return 'TronLink 拒绝了这笔交易（钱包节点与本站不一致时会这样）'
  return raw || 'TronLink 签名失败'
}

/**
 * 统一写路径：交易由钱包节点组装 → 交给 TronLink 签名（会弹窗）→ 由钱包广播。
 * 全程只用钱包，没有任何本地私钥代签。
 */
async function triggerSend(tw: any, contractAddress: string, selector: string, parameters: { type: string, value: string | boolean }[] = []): Promise<void> {
  // TronLink 必须先完成 tron_requestAccounts，才会注入完整的 trx.sign
  const authorized = await ensureTronLinkAccounts()
  if (!authorized)
    throw new Error('请先在 TronLink 里连接本站（右上角钱包 → 连接），未授权时无法签名')

  // 授权后 TronLink 会替换 window.tronWeb，必须用最新的完整实例
  const w = typeof window === 'undefined' ? null : window as any
  const wallet = w?.tronWeb?.ready && w.tronWeb.defaultAddress?.base58 ? w.tronWeb : tw
  const owner = String(wallet.defaultAddress?.base58 || '')
  if (!owner)
    throw new Error('钱包地址还没就绪')

  const built = await wallet.transactionBuilder.triggerSmartContract(
    contractAddress,
    selector,
    { feeLimit: FEE_LIMIT, callValue: 0 },
    parameters,
    owner,
  )
  if (!built?.result?.result || !built.transaction?.txID || !built.transaction?.raw_data)
    throw new Error('交易没有组装出来：钱包节点可能未连接或与本站不一致')

  let signed: any
  try {
    signed = await wallet.trx.sign(built.transaction)
  }
  catch (error) {
    const raw = String((error as any)?.message || error || '')
    const walletHost = String(wallet?.fullNode?.host || '').replace(/\/+$/, '')
    const siteHost = String(getEffectiveTronFullHost() || '').replace(/\/+$/, '')
    const nodeHint = walletHost && siteHost && walletHost !== siteHost
      ? `（钱包节点 ${walletHost}，本站 ${siteHost}）`
      : ''
    throw new Error(`${describeWalletSignError(error)}${nodeHint}${raw && raw !== describeWalletSignError(error) ? `｜原始错误：${raw}` : ''}`)
  }
  if (!Array.isArray(signed?.signature) || !signed.signature.length)
    throw new Error('钱包没有完成签名')
  const broadcast = await wallet.trx.sendRawTransaction(signed)
  if (broadcast?.code) {
    const message = broadcast.message ? String(wallet.toUtf8?.(broadcast.message) || broadcast.message) : String(broadcast.code)
    throw new Error(message || '交易被节点拒绝')
  }
  await waitOk(wallet, String(signed.txID || built.transaction.txID || broadcast.txid || ''))
}

async function ensureAllowance(tw: any, tokenAddress: string, owner: string, spender: string, need: bigint, asset: string, onStatus: (text: string) => void): Promise<void> {
  const token = await loadReadContract(TRC20_WRITE_ABI, tokenAddress)
  const allowed = asBigint(await token.allowance(owner, spender).call())
  if (allowed >= need)
    return
  const shown = formatTokenAmount(need)
  onStatus(`正在授权 ${shown} ${asset}。钱包里点「信任该合约并授权默认值」再下一步，默认额度 ${need.toString()} 等于 ${shown} ${asset}`)
  await triggerSend(tw, tokenAddress, 'approve(address,uint256)', [
    { type: 'address', value: spender },
    { type: 'uint256', value: need.toString() },
  ])
}

export type TradeBalances = {
  address: string
  usdt: string
  gcc: string
}

export type HolderAssets = {
  gcc: string
  usdt: string
  staked: string
  dividend: string
  pending: string
  points: string
  /** 当前票权：钱包 + 仍在押 + 卖单锁定，占外面 GCC 的百分比。已解除不另计。 */
  share: string
}

export async function loadHolderAssets(owner: string): Promise<HolderAssets> {
  const network = requireContracts()
  const usdt = await loadReadContract(TRC20_WRITE_ABI, network.usdt)
  const gcc = await loadReadContract(TRC20_WRITE_ABI, network.gcc)
  const { contract } = await loadContractOnReadNode([
    ...STAKE_ABI,
    {
      inputs: [{ name: '', type: 'address' }],
      name: 'openSellGcc',
      outputs: [{ type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [],
      name: 'outstandingGcc',
      outputs: [{ type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
  ], network.exchange)
  const reader = contract as {
    stakedByAddress: (account: string) => { call: () => Promise<unknown> }
    claimableUsdt: (account: string) => { call: () => Promise<unknown> }
    openSellGcc: (account: string) => { call: () => Promise<unknown> }
    outstandingGcc: () => { call: () => Promise<unknown> }
  }
  const [usdtRaw, gccRaw, stakedRaw, dividendRaw, sellRaw, outstandingRaw] = await Promise.all([
    usdt.balanceOf(owner).call(),
    gcc.balanceOf(owner).call(),
    reader.stakedByAddress(owner).call(),
    reader.claimableUsdt(owner).call(),
    reader.openSellGcc(owner).call(),
    reader.outstandingGcc().call(),
  ])
  const holding = asBigint(gccRaw) + asBigint(stakedRaw) + asBigint(sellRaw)
  let points = '—'
  const ledger = GCC_LEDGER_ADDRESS.trim()
  if (ledger) {
    try {
      const { contract } = await loadContractOnReadNode(LEDGER_READ_ABI, ledger)
      const pointsReader = contract as { pointsOf: (account: string) => { call: () => Promise<unknown> } }
      points = formatTokenAmount(asBigint(await pointsReader.pointsOf(owner).call()))
    }
    catch {
      points = '—'
    }
  }
  return {
    gcc: formatTokenAmount(asBigint(gccRaw)),
    usdt: formatTokenAmount(asBigint(usdtRaw)),
    staked: formatTokenAmount(asBigint(stakedRaw)),
    dividend: formatTokenAmount(asBigint(dividendRaw)),
    pending: formatTokenAmount(asBigint(dividendRaw)),
    points,
    share: formatSharePercent(holding, asBigint(outstandingRaw)),
  }
}

export async function loadTradeBalances(owner: string): Promise<TradeBalances> {
  const network = requireContracts()
  const usdt = await loadReadContract(TRC20_WRITE_ABI, network.usdt)
  const gcc = await loadReadContract(TRC20_WRITE_ABI, network.gcc)
  const [usdtRaw, gccRaw] = await Promise.all([
    usdt.balanceOf(owner).call(),
    gcc.balanceOf(owner).call(),
  ])
  return {
    address: owner,
    usdt: formatTokenAmount(asBigint(usdtRaw)),
    gcc: formatTokenAmount(asBigint(gccRaw)),
  }
}

export type EquityDonation = {
  id: string
  donor: string
  amount: string
  note: string
  at: number
}

/**
 * 捐赠股本池：调用合约 donateToEquity(amount, note)，USDT 全额进入股本池，
 * 链上留一条带留言的捐赠账单（任何账户都可捐赠，不再需要服务公司权限）。
 */
export async function donateToEquityPool(
  humanAmount: string,
  note: string,
  onStatus: (text: string) => void,
): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(humanAmount)
  const text = String(note || '').trim().slice(0, 60)
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58 || '')
  if (!owner)
    throw new Error('钱包地址还没就绪')
  const usdt = await loadReadContract(TRC20_WRITE_ABI, network.usdt)
  const bal = asBigint(await usdt.balanceOf(owner).call())
  if (bal < amount)
    throw new Error('USDT 余额不足')
  await ensureAllowance(tw, network.usdt, owner, network.exchange, amount, 'USDT', onStatus)
  onStatus('正在捐赠股本池')
  await triggerSend(tw, network.exchange, 'donateToEquity(uint256,string)', [
    { type: 'uint256', value: amount.toString() },
    { type: 'string', value: text },
  ])
}

/** 股本池捐赠账单（倒序，最近 limit 条） */
export async function loadEquityDonations(limit = 8): Promise<EquityDonation[]> {
  const network = requireContracts()
  const { tw, contract } = await loadContractOnReadNode(EXCHANGE_TRADE_ABI, network.exchange)
  const reader = contract as {
    donationSeq: () => { call: () => Promise<unknown> }
    donationInfo: (id: string) => { call: () => Promise<unknown> }
  }
  const seq = Number(asBigint(await reader.donationSeq().call()))
  const list: EquityDonation[] = []
  const start = Math.max(1, seq - limit + 1)
  for (let id = seq; id >= start; id--) {
    const row = await reader.donationInfo(String(id)).call()
    list.push({
      id: String(id),
      donor: await formatTronAddressFromCall(tw, tupleField(row, 0, 'donor')),
      amount: formatTokenAmount(asBigint(tupleField(row, 1, 'amount'))),
      at: Number(asBigint(tupleField(row, 2, 'at'))) * 1000,
      note: String(tupleField(row, 3, 'note') ?? ''),
    })
  }
  return list
}

const USDT_EXCHANGE_ABI = [
  {
    inputs: [],
    name: 'exchange',
    outputs: [{ type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

/** 本地测试 USDT 把 exchange() 指到兑换合约后，transfer 会按公价换出 GCC。主网 USDT 没有这个函数。 */
export async function depositUsesUsdtTransfer(): Promise<boolean> {
  const network = requireContracts()
  return usdtNotifiesExchange(network.usdt, network.exchange)
}

async function usdtNotifiesExchange(usdtAddress: string, exchange: string): Promise<boolean> {
  try {
    const { tw, contract } = await loadContractOnReadNode(USDT_EXCHANGE_ABI, usdtAddress)
    const raw = await (contract as { exchange: () => { call: () => Promise<unknown> } }).exchange().call()
    const hooked = await formatTronAddressFromCall(tw, raw)
    return hooked === exchange
  }
  catch {
    return false
  }
}

export async function depositGcc(humanUsdt: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  const usdtAmount = parseTokenAmount(humanUsdt)
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const ex = await loadReadContract(EXCHANGE_TRADE_ABI, network.exchange)
  const quote = asBigint(await ex.quote().call())
  if (quote <= 0n)
    throw new Error('公价还没出来')
  const gccOut = (usdtAmount * ONE) / quote
  if (gccOut <= 0n)
    throw new Error('按当前公价这笔到账 GC 为 0')
  const usdt = await loadReadContract(TRC20_WRITE_ABI, network.usdt)
  const bal = asBigint(await usdt.balanceOf(owner).call())
  if (await usdtNotifiesExchange(network.usdt, network.exchange)) {
    if (bal < usdtAmount)
      throw new Error('USDT 余额不足')
    onStatus(`正在转账 ${formatTokenAmount(usdtAmount)} USDT，合约按公价转出 ${formatTokenAmount(gccOut)} GC`)
    await triggerSend(tw, network.usdt, 'transfer(address,uint256)', [
      { type: 'address', value: network.exchange },
      { type: 'uint256', value: usdtAmount.toString() },
    ])
    return
  }
  const cost = (gccOut * quote) / ONE
  if (cost <= 0n)
    throw new Error('按当前公价这笔兑换支付为 0')
  if (bal < cost)
    throw new Error('USDT 余额不足')
  await ensureAllowance(tw, network.usdt, owner, network.exchange, cost, 'USDT', onStatus)
  onStatus('正在兑换')
  await triggerSend(tw, network.exchange, 'deposit(uint256)', [
    { type: 'uint256', value: gccOut.toString() },
  ])
}


export async function redeemGcc(humanAmount: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(humanAmount)
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const gcc = await loadReadContract(TRC20_WRITE_ABI, network.gcc)
  const bal = asBigint(await gcc.balanceOf(owner).call())
  if (bal < amount)
    throw new Error('GC 余额不足')
  const { contract } = await loadContractOnReadNode(EXCHANGE_TRADE_ABI, network.exchange)
  const reader = contract as {
    quote: () => { call: () => Promise<unknown> }
    equityPool: () => { call: () => Promise<unknown> }
  }
  const quote = asBigint(await reader.quote().call())
  const pool = asBigint(await reader.equityPool().call())
  const pay = (amount * quote) / ONE
  if (pay <= 0n)
    throw new Error('按当前公价这笔兑出所得为 0')
  if (pool < pay && pay <= MIN_HANG_PAY)
    throw new Error('低于手续费')
  await ensureAllowance(tw, network.gcc, owner, network.exchange, amount, 'GC', onStatus)
  onStatus(pool < pay ? '股本池不够整笔，正在把 GC 锁进公价卖单' : '正在兑出')
  await triggerSend(tw, network.exchange, 'redeem(uint256)', [
    { type: 'uint256', value: amount.toString() },
  ])
}

export type OpenOrderView = {
  id: string
  side: 'sell' | 'buy'
  amount: string
  detail: string
  canCancel: boolean
}

export async function loadOpenOrders(owner: string): Promise<OpenOrderView[]> {
  const network = requireContracts()
  const { tw, contract } = await loadContractOnReadNode(ORDER_ABI, network.exchange)
  const reader = contract as {
    orderIdSeq: () => { call: () => Promise<unknown> }
    buyIdSeq: () => { call: () => Promise<unknown> }
    bankrupt: () => { call: () => Promise<unknown> }
    sellOrders: (id: string) => { call: () => Promise<unknown> }
    buyOrders: (id: string) => { call: () => Promise<unknown> }
  }
  const bankrupt = asBool(await reader.bankrupt().call())
  const sellTotal = Number(asBigint(await reader.orderIdSeq().call()))
  const buyTotal = Number(asBigint(await reader.buyIdSeq().call()))
  const orders: OpenOrderView[] = []
  const sellFrom = Math.max(1, sellTotal - 199)
  for (let id = sellTotal; id >= sellFrom; id--) {
    const row = await reader.sellOrders(String(id)).call()
    if (!asBool(tupleField(row, 4, 'active')))
      continue
    const seller = await formatTronAddressFromCall(tw, tupleField(row, 0, 'seller'))
    if (seller !== owner)
      continue
    const amount = asBigint(tupleField(row, 1, 'amount'))
    const price = asBigint(tupleField(row, 2, 'price'))
    const isPublic = asBool(tupleField(row, 5, 'isPublic'))
    const locked = bankrupt && isPublic
    orders.push({
      id: String(id),
      side: 'sell',
      amount: formatTokenAmount(amount),
      detail: locked
        ? `卖单 ${id} · 约 ${formatTokenAmount((amount * price) / ONE)} USDT · 已破产，不能撤`
        : `卖单 ${id} · 约 ${formatTokenAmount((amount * price) / ONE)} USDT · 撤单退回 GC`,
      canCancel: !locked,
    })
  }
  const buyFrom = Math.max(1, buyTotal - 199)
  for (let id = buyTotal; id >= buyFrom; id--) {
    const row = await reader.buyOrders(String(id)).call()
    if (!asBool(tupleField(row, 5, 'active')))
      continue
    const buyer = await formatTronAddressFromCall(tw, tupleField(row, 0, 'buyer'))
    if (buyer !== owner)
      continue
    const amount = asBigint(tupleField(row, 1, 'amount'))
    const lockedUsdt = asBigint(tupleField(row, 2, 'usdtLocked'))
    orders.push({
      id: String(id),
      side: 'buy',
      amount: formatTokenAmount(amount),
      detail: `买单 ${id} · 锁定 ${formatTokenAmount(lockedUsdt)} USDT · 撤单退回`,
      canCancel: true,
    })
  }
  return orders
}

export async function cancelOpenOrder(order: OpenOrderView, onStatus: (text: string) => void): Promise<void> {
  if (!order.canCancel)
    throw new Error(order.side === 'sell' ? '破产后不能撤公价卖单' : '这笔挂单不能撤')
  const network = requireContracts()
  const tw = walletTronWeb()
  onStatus(order.side === 'sell' ? '正在撤卖单，GC 退回钱包' : '正在撤买单，USDT 退回钱包')
  await triggerSend(
    tw,
    network.exchange,
    order.side === 'sell' ? 'cancelOrder(uint256)' : 'cancelBuy(uint256)',
    [{ type: 'uint256', value: order.id }],
  )
}

const DAY = 86400n

export function unlockTimeFromDays(daysText: string, label = '锁定天数'): bigint {
  const s = daysText.trim()
  if (!/^\d+$/.test(s))
    throw new Error(`${label}要是整数`)
  const days = BigInt(s)
  if (days <= 0n)
    throw new Error(`${label}要大于 0`)
  if (days > 3650n)
    throw new Error(`${label}过长`)
  return BigInt(Math.floor(Date.now() / 1000)) + days * DAY
}

export type StakePositionView = {
  id: string
  amount: string
  unlockTime: bigint
  guarantorLock: boolean
  unlockLabel: string
  canUnstake: boolean
  projectName: string
}

export type ProjectLocaleCopy = { name: string, summary: string, industry: string, body: string }

export type CatalogProject = {
  id: string
  code: string
  name: string
  summary: string
  industry: string
  locales: ProjectLocaleCopy[]
}

function asBool(raw: unknown): boolean {
  return raw === true || raw === 'true' || raw === 1 || raw === '1'
}

function tupleField(row: unknown, index: number, name: string): unknown {
  if (Array.isArray(row))
    return row[index]
  if (row && typeof row === 'object') {
    const record = row as Record<string, unknown>
    if (name in record)
      return record[name]
    if (String(index) in record)
      return record[String(index)]
  }
  return undefined
}

function formatUnlock(unlockTime: bigint, guarantorLock: boolean, guarantorReleased: boolean): { label: string, canUnstake: boolean } {
  if (guarantorLock && !guarantorReleased)
    return { label: '担保锁定，破产清算或创业成功后可解押', canUnstake: false }
  if (guarantorLock && guarantorReleased)
    return { label: '担保锁定已放开，可以解押', canUnstake: true }
  const ms = Number(unlockTime) * 1000
  const date = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  const text = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  if (Date.now() >= ms)
    return { label: `${text} 已到可解押时间`, canUnstake: true }
  return { label: `${text} 后可解押`, canUnstake: false }
}

function catalogAddress(): string {
  return GCC_PROJECT_CATALOG_ADDRESS.trim()
}

export async function loadCatalogProjects(): Promise<CatalogProject[]> {
  const address = catalogAddress()
  if (!address)
    return []
  const { contract } = await loadContractOnReadNode(PROJECT_CATALOG_ABI, address)
  const reader = contract as {
    projectCount: () => { call: () => Promise<unknown> }
    projectAt: (id: string) => { call: () => Promise<unknown> }
    localeAt: (id: string, locale: number) => { call: () => Promise<unknown> }
  }
  const total = Number(asBigint(await reader.projectCount().call()))
  const projects: CatalogProject[] = []
  for (let id = 1; id <= total; id++) {
    const row = await reader.projectAt(String(id)).call()
    if (!asBool(tupleField(row, 4, 'active')))
      continue
    const canonical = {
      name: String(tupleField(row, 1, 'name') ?? ''),
      summary: String(tupleField(row, 2, 'summary') ?? ''),
      industry: String(tupleField(row, 3, 'industry') ?? ''),
    }
    const locales = []
    for (let locale = 0; locale < 6; locale++) {
      try {
        const copy = await reader.localeAt(String(id), locale).call()
        locales.push({
          name: String(tupleField(copy, 0, 'name') ?? ''),
          summary: String(tupleField(copy, 1, 'summary') ?? ''),
          industry: String(tupleField(copy, 2, 'industry') ?? ''),
          body: String(tupleField(copy, 3, 'body') ?? ''),
        })
      }
      catch {
        locales.push({ ...canonical, body: '' })
      }
    }
    projects.push({
      id: String(id),
      code: String(tupleField(row, 0, 'code') ?? ''),
      ...canonical,
      locales,
    })
  }
  return projects
}

/** 按项目汇总全链质押量：遍历在押仓位，按 projectId 累加，返回 projectId → 人类可读数量 */
export async function loadProjectStakes(): Promise<Record<string, string>> {
  const network = requireContracts()
  const { contract } = await loadContractOnReadNode(STAKE_ABI, network.exchange)
  const reader = contract as {
    positionIdSeq: () => { call: () => Promise<unknown> }
    positions: (id: string) => { call: () => Promise<unknown> }
  }
  const total = Number(asBigint(await reader.positionIdSeq().call()))
  const limit = Math.min(total, 500)
  const sums = new Map<string, bigint>()
  for (let id = 1; id <= limit; id++) {
    const row = await reader.positions(String(id)).call()
    if (!asBool(tupleField(row, 5, 'active')))
      continue
    const projectId = asBigint(tupleField(row, 9, 'projectId'))
    if (projectId === 0n)
      continue
    const key = String(projectId)
    sums.set(key, (sums.get(key) ?? 0n) + asBigint(tupleField(row, 1, 'amount')))
  }
  const out: Record<string, string> = {}
  for (const [key, value] of sums)
    out[key] = formatTokenAmount(value)
  return out
}

async function projectNameById(projectId: bigint): Promise<string> {
  if (projectId === 0n)
    return ''
  const address = catalogAddress()
  if (!address)
    return ''
  const { contract } = await loadContractOnReadNode(PROJECT_CATALOG_ABI, address)
  const reader = contract as {
    projectAt: (id: string) => { call: () => Promise<unknown> }
  }
  const row = await reader.projectAt(projectId.toString()).call()
  return String(tupleField(row, 1, 'name') ?? '')
}

export async function loadStakePositions(owner: string): Promise<StakePositionView[]> {
  const network = requireContracts()
  const { tw, contract } = await loadContractOnReadNode(STAKE_ABI, network.exchange)
  const reader = contract as {
    positionIdSeq: () => { call: () => Promise<unknown> }
    positions: (id: string) => { call: () => Promise<unknown> }
    bankrupt: () => { call: () => Promise<unknown> }
    ventureDone: () => { call: () => Promise<unknown> }
  }
  const guarantorReleased = asBool(await reader.bankrupt().call()) || asBool(await reader.ventureDone().call())
  const total = Number(asBigint(await reader.positionIdSeq().call()))
  const positions: StakePositionView[] = []
  const limit = Math.min(total, 200)
  for (let id = 1; id <= limit; id++) {
    const row = await reader.positions(String(id)).call()
    const addr = await formatTronAddressFromCall(tw, tupleField(row, 0, 'owner'))
    if (addr !== owner || !asBool(tupleField(row, 5, 'active')))
      continue
    const amount = asBigint(tupleField(row, 1, 'amount'))
    const unlockTime = asBigint(tupleField(row, 3, 'unlockTime'))
    const guarantorLock = asBool(tupleField(row, 6, 'guarantorLock'))
    const projectId = asBigint(tupleField(row, 9, 'projectId'))
    const unlock = formatUnlock(unlockTime, guarantorLock, guarantorReleased)
    positions.push({
      id: String(id),
      amount: formatTokenAmount(amount),
      unlockTime,
      guarantorLock,
      unlockLabel: unlock.label,
      canUnstake: unlock.canUnstake,
      projectName: await projectNameById(projectId),
    })
  }
  return positions
}

export async function stakeGcc(humanAmount: string, daysText: string, projectId: string, onStatus: (text: string) => void): Promise<void> {
  const hasProject = /^\d+$/.test(projectId) && projectId !== '0'
  if (hasProject && !catalogAddress())
    throw new Error('项目目录还没发布到合约')
  const network = requireContracts()
  const amount = parseTokenAmount(humanAmount)
  if (amount < ONE)
    throw new Error('单笔至少 1 GC')
  const unlockTime = unlockTimeFromDays(daysText)
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const gcc = await loadReadContract(TRC20_WRITE_ABI, network.gcc)
  const bal = asBigint(await gcc.balanceOf(owner).call())
  if (bal < amount)
    throw new Error('GC 余额不足')
  await ensureAllowance(tw, network.gcc, owner, network.exchange, amount, 'GC', onStatus)
  onStatus('正在质押')
  await triggerSend(tw, network.exchange, 'stake(uint256,uint256,uint256)', [
    { type: 'uint256', value: amount.toString() },
    { type: 'uint256', value: unlockTime.toString() },
    { type: 'uint256', value: hasProject ? projectId : '0' },
  ])
}

export async function walletGccBalance(): Promise<bigint> {
  const network = requireContracts()
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress?.base58 || '')
  if (!owner)
    return 0n
  const gcc = await loadReadContract(TRC20_WRITE_ABI, network.gcc)
  return asBigint(await gcc.balanceOf(owner).call())
}

export async function publishProject(
  code: string,
  names: string[],
  summaries: string[],
  industries: string[],
  bodies: string[],
  onStatus: (text: string) => void,
): Promise<void> {
  const catalog = catalogAddress()
  if (!catalog)
    throw new Error('项目目录还没发布到合约')
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress?.base58 || '')
  if (!owner)
    throw new Error('请先连接钱包')
  const balance = await walletGccBalance()
  if (balance < ONE)
    throw new Error('钱包里至少持有 1 GC 才能发起；质押中的 GC 不算')
  onStatus('正在发起项目')
  await triggerSend(tw, catalog, 'publish(string,string[],string[],string[],string[])', [
    { type: 'string', value: code },
    { type: 'string[]', value: names },
    { type: 'string[]', value: summaries },
    { type: 'string[]', value: industries },
    { type: 'string[]', value: bodies },
  ])
}

export type VoteDocument = {
  key: string
  kind: number
  voteId: string
  version: number
  contentHash: string
  author: string
  authorName: string
  title: string
  body: string
  block: number
  txid: string
  status: 'active' | 'passed' | 'rejected'
}

export async function loadDocumentEvents(): Promise<VoteDocument[]> {
  const base = String(import.meta.env.VITE_GCC_DOCUMENT_RELAY || 'http://127.0.0.1:8788').replace(/\/$/, '')
  const response = await fetch(base + '/documents')
  if (!response.ok)
    throw new Error('事件中继不可用')
  const data = await response.json()
  const raw = Array.isArray(data?.documents) ? data.documents : []
  const documents: VoteDocument[] = []
  for (const item of raw) {
    const kind = Number(item?.kind || 0)
    const voteId = String(item?.voteId || '0')
    const status = await loadVoteStatus(kind, voteId)
    if (status === 'rejected')
      continue
    documents.push({
      key: String(item.key || ''),
      kind,
      voteId,
      version: Number(item.version || 0),
      contentHash: String(item.contentHash || ''),
      author: String(item.author || ''),
      authorName: String(item.authorName || ''),
      title: String(item.title || ''),
      body: String(item.body || ''),
      block: Number(item.block || 0),
      txid: String(item.txid || ''),
      status,
    })
  }
  return documents
}

export async function loadVoteStatus(kind: number, voteId: string): Promise<'active' | 'passed' | 'rejected'> {
  const network = requireContracts()
  const { contract } = await loadContractOnReadNode(VOTE_STATUS_ABI, network.exchange)
  const c = contract as any
  const now = Math.floor(Date.now() / 1000)
  if (kind === 1) {
    const row = await c.bankruptcyVote().call()
    if (asBool(await c.bankrupt().call()))
      return 'passed'
    return asBool(row?.[4]) && Number(asBigint(row?.[1])) > now ? 'active' : 'rejected'
  }
  if (kind === 2) {
    const row = await c.ventureVote().call()
    if (asBool(await c.ventureDone().call()))
      return 'passed'
    return asBool(row?.[4]) && Number(asBigint(row?.[1])) > now ? 'active' : 'rejected'
  }
  if (kind === 3) {
    const row = await c.terminateProxyVote().call()
    const proxy = String(await c.proxy().call())
    if (!proxy || proxy === 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb' || /^0x0{40}$/i.test(proxy))
      return 'passed'
    return asBool(row?.[5]) && Number(asBigint(row?.[2])) > now ? 'active' : 'rejected'
  }
  const row = await c.withdrawRequests(voteId).call()
  if (asBool(row?.[5]))
    return 'passed'
  return !asBool(row?.[6]) && Number(asBigint(row?.[2])) > now ? 'active' : 'rejected'
}

export async function loadCurrentVoteId(kind: number): Promise<string> {
  const network = requireContracts()
  const fn = kind === 1
    ? 'bankruptcyEpoch'
    : kind === 2
      ? 'ventureEpoch'
      : kind === 3
        ? 'terminateProxyEpoch'
        : 'withdrawRequestSeq'
  const { contract } = await loadContractOnReadNode(VOTE_ID_ABI, network.exchange)
  const reader = contract as Record<string, () => { call: () => Promise<unknown> }>
  return String(asBigint(await reader[fn]().call()))
}

export async function loadCurrentProxy(): Promise<string> {
  const network = requireContracts()
  const { contract } = await loadContractOnReadNode(VOTE_STATUS_ABI, network.exchange)
  const c = contract as any
  return formatTronAddressFromCall(await c.proxy().call())
}

export async function proposeVote(
  kind: number,
  target: string,
  onStatus: (text: string) => void,
): Promise<void> {
  const network = requireContracts()
  const tw = walletTronWeb()
  if (!String(tw.defaultAddress?.base58 || ''))
    throw new Error('请先连接钱包')
  if (kind === 1) {
    onStatus('正在发起破产投票')
    await triggerSend(tw, network.exchange, 'proposeBankruptcy()', [])
    return
  }
  if (kind === 2) {
    onStatus('正在发起创业成功投票')
    await triggerSend(tw, network.exchange, 'proposeVenture()', [])
    return
  }
  if (kind === 3) {
    const address = String(target || '').trim()
    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address))
      throw new Error('服务公司地址无效，不能发起终止投票')
    onStatus('正在发起终止服务公司投票')
    await triggerSend(tw, network.exchange, 'proposeTerminateProxy(address)', [
      { type: 'address', value: address },
    ])
    return
  }
  throw new Error('未知投票类型')
}

export async function publishVoteDocument(
  keyText: string,
  kind: number,
  voteId: string,
  authorName: string,
  title: string,
  body: string,
  onStatus: (text: string) => void,
): Promise<void> {
  const address = GCC_DOCUMENT_ADDRESS.trim()
  if (!address)
    throw new Error('文档合约还没部署')
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress?.base58 || '')
  if (!owner)
    throw new Error('请先连接钱包')
  const key = /^0x[0-9a-fA-F]{64}$/.test(keyText.trim())
    ? keyText.trim()
    : '0x' + String(tw.sha3(keyText.trim())).replace(/^0x/i, '')
  onStatus('正在发布投票内容')
  await triggerSend(tw, address, 'publishAndBind(bytes32,uint8,uint256,string,string,string)', [
    { type: 'bytes32', value: key },
    { type: 'uint8', value: String(kind) },
    { type: 'uint256', value: voteId },
    { type: 'string', value: authorName },
    { type: 'string', value: title },
    { type: 'string', value: body },
  ])
}

const PROXY_READ_ABI = [
  {
    inputs: [],
    name: 'proxy',
    outputs: [{ type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

async function assertProxyCaller(): Promise<string> {
  const network = requireContracts()
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const { tw: reader, contract } = await loadContractOnReadNode(PROXY_READ_ABI, network.exchange)
  const proxyReader = contract as { proxy: () => { call: () => Promise<unknown> } }
  const proxy = await formatTronAddressFromCall(reader, await proxyReader.proxy().call())
  if (!proxy)
    throw new Error('没有读到服务公司地址，未提交交易')
  if (owner !== proxy)
    throw new Error('当前钱包不是服务公司，未提交交易')
  return owner
}

const GUARANTOR_GATE_ABI = [
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'isGuarantor',
    outputs: [{ type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'guarantorEligible',
    outputs: [{ type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

async function readGuarantorGate(owner: string): Promise<'already' | 'eligible' | 'ineligible'> {
  const network = requireContracts()
  const { contract } = await loadContractOnReadNode(GUARANTOR_GATE_ABI, network.exchange)
  const reader = contract as {
    isGuarantor: (account: string) => { call: () => Promise<unknown> }
    guarantorEligible: (account: string) => { call: () => Promise<unknown> }
  }
  let already = false
  try {
    already = asBool(await reader.isGuarantor(owner).call())
  }
  catch {
    throw new Error('没有读到担保身份，未提交交易')
  }
  if (already)
    return 'already'
  try {
    return asBool(await reader.guarantorEligible(owner).call()) ? 'eligible' : 'ineligible'
  }
  catch {
    throw new Error('没有读到质押年限，未提交交易')
  }
}

function explainContributeError(error: unknown): string {
  const text = (error instanceof Error ? error.message : String(error || '')).trim()
  if (text === 'proxy')
    return '只有当前服务公司地址可以提交账单'
  if (text === 'period')
    return '账单区间无效'
  if (text === 'usdt')
    return 'USDT 没有转进合约，请确认授权和余额'
  if (text === 'amount')
    return '金额要大于 0'
  return text || '转账失败'
}

/** 本地结算：不转 USDT，仍按进池结算抬价，并记下已领取完成的特殊借出。 */
export async function settleNativeDividend(
  humanAmount: string,
  periodStart: bigint,
  periodEnd: bigint,
  onStatus: (text: string) => void,
): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(humanAmount)
  if (periodEnd <= periodStart)
    throw new Error('账单区间无效')
  await assertProxyCaller()
  const tw = walletTronWeb()
  onStatus('正在按进池结算')
  try {
    await triggerSend(tw, network.exchange, 'settleNative(uint256,uint256,uint256)', [
      { type: 'uint256', value: amount.toString() },
      { type: 'uint256', value: periodStart.toString() },
      { type: 'uint256', value: periodEnd.toString() },
    ])
  }
  catch (error) {
    throw new Error(explainContributeError(error))
  }
}

/** 授权 USDT 后调用 contribute，把这一段账单的合计转入合约。 */
export async function contributeDividend(
  humanAmount: string,
  periodStart: bigint,
  periodEnd: bigint,
  onStatus: (text: string) => void,
  projectId: bigint = 0n,
): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(humanAmount)
  if (periodEnd <= periodStart)
    throw new Error('账单区间无效')
  const owner = await assertProxyCaller()
  const tw = walletTronWeb()
  const usdt = await loadReadContract(TRC20_WRITE_ABI, network.usdt)
  const bal = asBigint(await usdt.balanceOf(owner).call())
  if (bal < amount)
    throw new Error('USDT 余额不足')
  await ensureAllowance(tw, network.usdt, owner, network.exchange, amount, 'USDT', onStatus)
  onStatus('正在转入合约')
  try {
    await triggerSend(tw, network.exchange, 'contribute(uint256,uint256,uint256,uint256)', [
      { type: 'uint256', value: amount.toString() },
      { type: 'uint256', value: periodStart.toString() },
      { type: 'uint256', value: periodEnd.toString() },
      { type: 'uint256', value: projectId.toString() },
    ])
  }
  catch (error) {
    throw new Error(explainContributeError(error))
  }
}

export async function claimDividend(onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const { contract } = await loadContractOnReadNode(STAKE_ABI, network.exchange)
  const reader = contract as { claimableUsdt: (account: string) => { call: () => Promise<unknown> } }
  const pending = asBigint(await reader.claimableUsdt(owner).call())
  if (pending <= 0n)
    throw new Error('当前没有可提现的分红')
  onStatus('正在提现')
  await triggerSend(tw, network.exchange, 'claim()')
}

export type EquityWithdrawView = {
  id: string
  amount: string
  deadlineLabel: string
  yesVotes: string
  noVotes: string
  executed: boolean
  closed: boolean
  open: boolean
  ready: boolean
}

function formatClock(seconds: bigint): string {
  const date = new Date(Number(seconds) * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function explainEquityError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error || '')
  const text = message.trim()
  if (text === 'Invalid transaction provided')
    return '钱包没有留下签名窗。请先点开 TronLink 侧边栏并保持打开，再提交一次'
  if (text === 'proxy')
    return '只有当前服务公司地址可以申请借用'
  if (text === 'amount')
    return '数量要大于 0，并且不能超过当前可借股本'
  if (text === 'deadline')
    return '投票截至时间必须晚于当前链上时间'
  if (text === 'stake')
    return '当前地址没有合格质押。可解除时间要晚于截至，且在押至少 1 GC'
  if (text === 'voted')
    return '这笔已经投过'
  if (text === 'ended' || text === 'none')
    return text === 'none' ? '没有这笔借用' : '投票已经截止'
  if (text === 'early')
    return '还没到截至时间，不能执行'
  if (text === 'votes')
    return '赞成没有多于反对'
  if (text === 'pool')
    return '股本池不够付这笔'
  if (text === 'done')
    return '这笔已经执行'
  return text || '操作失败'
}

export async function loadEquityWithdrawals(): Promise<{ borrowable: string, items: EquityWithdrawView[] }> {
  const network = requireContracts()
  const { contract } = await loadContractOnReadNode(EQUITY_WITHDRAW_ABI, network.exchange)
  const reader = contract as {
    withdrawRequestSeq: () => { call: () => Promise<unknown> }
    borrowableEquity: () => { call: () => Promise<unknown> }
    withdrawRequests: (id: string) => { call: () => Promise<unknown> }
  }
  const [seqRaw, borrowableRaw] = await Promise.all([
    reader.withdrawRequestSeq().call(),
    reader.borrowableEquity().call(),
  ])
  const seq = asBigint(seqRaw)
  const now = BigInt(Math.floor(Date.now() / 1000))
  const items: EquityWithdrawView[] = []
  for (let id = seq; id >= 1n; id--) {
    const row = await reader.withdrawRequests(id.toString()).call()
    const amount = asBigint(tupleField(row, 1, 'amount'))
    if (amount <= 0n)
      continue
    const deadline = asBigint(tupleField(row, 2, 'deadline'))
    const executed = asBool(tupleField(row, 5, 'executed'))
    let closed = false
    try {
      const flagReader = contract as { withdrawClosed?: (id: string) => { call: () => Promise<unknown> } }
      if (flagReader.withdrawClosed)
        closed = asBool(await flagReader.withdrawClosed(id.toString()).call())
    }
    catch {
      closed = false
    }
    items.push({
      id: id.toString(),
      amount: formatTokenAmount(amount),
      deadlineLabel: formatClock(deadline),
      yesVotes: asBigint(tupleField(row, 3, 'yesVotes')).toString(),
      noVotes: asBigint(tupleField(row, 4, 'noVotes')).toString(),
      executed,
      closed,
      open: !executed && !closed && now < deadline,
      ready: !executed && !closed && now >= deadline,
    })
  }
  return {
    borrowable: formatTokenAmount(asBigint(borrowableRaw)),
    items,
  }
}

export async function requestEquityWithdraw(amountText: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(amountText)
  const deadline = BigInt(Math.floor(Date.now() / 1000)) + 7n * 86400n
  const tw = walletTronWeb()
  await assertProxyCaller()
  onStatus('正在申请借用股本')
  await triggerSend(tw, network.exchange, 'requestEquityWithdraw(uint256,uint256)', [
    { type: 'uint256', value: amount.toString() },
    { type: 'uint256', value: deadline.toString() },
  ])
}

async function assertWithdrawVoter(requestId: string): Promise<void> {
  const network = requireContracts()
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const { contract } = await loadContractOnReadNode(EQUITY_WITHDRAW_ABI, network.exchange)
  const reader = contract as {
    withdrawEligible: (id: string, account: string) => { call: () => Promise<unknown> }
  }
  let ok = false
  try {
    ok = asBool(await reader.withdrawEligible(requestId, owner).call())
  }
  catch {
    throw new Error('没有读到投票资格，未提交交易')
  }
  if (!ok)
    throw new Error('当前钱包不在这笔投票名单里，未提交交易')
}

export async function voteEquityWithdraw(requestId: string, yes: boolean, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  if (!/^\d+$/.test(requestId))
    throw new Error('申请编号无效')
  const tw = walletTronWeb()
  await assertWithdrawVoter(requestId)
  onStatus(yes ? '正在投赞成' : '正在投反对')
  await triggerSend(tw, network.exchange, 'voteEquityWithdraw(uint256,bool)', [
    { type: 'uint256', value: requestId },
    { type: 'bool', value: yes },
  ])
}

export async function applyGuarantor(amountText: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  const amount = parseTokenAmount(amountText)
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const gate = await readGuarantorGate(owner)
  if (gate === 'already')
    throw new Error('当前钱包已经是担保公司，未提交交易')
  if (gate === 'ineligible')
    throw new Error('连续质押未满 1 年，未提交交易')
  await ensureAllowance(tw, network.usdt, owner, network.exchange, amount, 'USDT', onStatus)
  onStatus('正在申请担保公司')
  await triggerSend(tw, network.exchange, 'bidGuarantee(uint256)', [
    { type: 'uint256', value: amount.toString() },
  ])
}

export async function guarantorApplyBlockReason(): Promise<string> {
  const tw = walletTronWeb()
  const owner = String(tw.defaultAddress.base58)
  const gate = await readGuarantorGate(owner)
  if (gate === 'already')
    return '当前钱包已经是担保公司，未提交交易'
  if (gate === 'ineligible')
    return '连续质押未满 1 年，未提交交易'
  return ''
}

export async function proxyApplyBlockReason(): Promise<string> {
  try {
    await assertProxyCaller()
    return '当前钱包已经是服务公司，未提交交易'
  }
  catch (error) {
    return error instanceof Error ? error.message : '未提交交易'
  }
}

export async function executeEquityWithdraw(requestId: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  if (!/^\d+$/.test(requestId))
    throw new Error('申请编号无效')
  const tw = walletTronWeb()
  await assertProxyCaller()
  onStatus('正在执行借用')
  await triggerSend(tw, network.exchange, 'executeEquityWithdraw(uint256)', [
    { type: 'uint256', value: requestId },
  ])
}

export async function unstakeGcc(positionId: string, onStatus: (text: string) => void): Promise<void> {
  const network = requireContracts()
  if (!/^\d+$/.test(positionId))
    throw new Error('仓位编号无效')
  const tw = walletTronWeb()
  onStatus('正在解押')
  await triggerSend(tw, network.exchange, 'unstake(uint256)', [
    { type: 'uint256', value: positionId },
  ])
}
