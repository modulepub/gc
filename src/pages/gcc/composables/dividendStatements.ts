/** 每一笔分红对应的财务报表。正文在本地，链上只记可领取余额。 */

export interface BillDay {
  date: string
  amount: string
}

export interface DividendStatement {
  id: string
  title: string
  period: string
  periodStart: string
  periodEnd: string
  amount: string
  pool: string
  summary: string
  status: string
  /** 本地结算：金额仍按 USDT 录入，不从钱包扣 USDT */
  native?: boolean
  projectName?: string
  days: BillDay[]
}

export interface BillSpan {
  start: string
  end: string
  /** 没有读到上线日，也没有上一笔账单，本次只能从今天起 */
  guessed: boolean
}

const STORAGE_KEY = 'gcc_dividend_statements_v1'
const ONLINE_CACHE_PREFIX = 'gcc_online_date_v1:'
const ONE = 1_000_000n

export function formatDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function addDays(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return formatDateKey(date)
}

export function periodBounds(start: string, end: string): { periodStart: bigint, periodEnd: bigint } {
  const [year, month, day] = start.split('-').map(Number)
  const startSec = Math.floor(new Date(year, month - 1, day).getTime() / 1000)
  const [endYear, endMonth, endDay] = addDays(end, 1).split('-').map(Number)
  const endSec = Math.floor(new Date(endYear, endMonth - 1, endDay).getTime() / 1000)
  return {
    periodStart: BigInt(startSec),
    periodEnd: BigInt(endSec),
  }
}

function configuredOnlineDate(): string {
  const fromEnv = String(import.meta.env.VITE_GCC_ONLINE_DATE || '').trim()
  return isDateKey(fromEnv) ? fromEnv : ''
}

function statementPeriodEnd(item: Partial<DividendStatement>): string {
  if (item.periodEnd && isDateKey(item.periodEnd))
    return item.periodEnd
  const text = String(item.period || '')
  const range = text.match(/(\d{4}-\d{2}-\d{2})\s*(?:至|到)\s*(\d{4}-\d{2}-\d{2})/)
  if (range && isDateKey(range[2]))
    return range[2]
  const single = text.trim()
  return isDateKey(single) ? single : ''
}

function coveredThrough(statements: DividendStatement[]): string {
  let end = ''
  for (const item of statements) {
    const itemEnd = statementPeriodEnd(item)
    if (itemEnd > end)
      end = itemEnd
  }
  return end
}

/** 上线日接到今天；已经入过账的，从上次结束的次日接到今天。 */
export function nextBillSpan(statements: DividendStatement[], onlineDate: string, today = formatDateKey(new Date())): BillSpan | null {
  const covered = coveredThrough(statements)
  if (!covered) {
    if (isDateKey(onlineDate)) {
      if (onlineDate > today)
        return null
      return { start: onlineDate, end: today, guessed: false }
    }
    return { start: today, end: today, guessed: true }
  }
  const start = addDays(covered, 1)
  if (start > today)
    return null
  return { start, end: today, guessed: false }
}

export function collectBillDays(start: string, end: string, amounts: Record<string, string>, allowEmpty = false): { days: BillDay[], total: string } {
  const days: BillDay[] = []
  let total = 0n
  let guard = 0
  for (let cursor = start; cursor <= end && guard < 4000; cursor = addDays(cursor, 1), guard++) {
    const raw = String(amounts[cursor] || '').trim()
    if (!raw)
      continue
    if (allowEmpty && /^\d+\.$/.test(raw))
      continue
    if (!/^\d+(?:\.\d{1,6})?$/.test(raw))
      throw new Error(`${cursor.slice(5)} 的金额最多 6 位小数`)
    const units = toUnits(raw)
    if (units <= 0n)
      throw new Error(`${cursor.slice(5)} 的金额要大于 0`)
    days.push({ date: cursor, amount: fromUnits(units) })
    total += units
  }
  if (total <= 0n && !allowEmpty)
    throw new Error('请在日历上填写金额')
  return { days, total: fromUnits(total) }
}

function toUnits(raw: string): bigint {
  const [whole, frac = ''] = raw.split('.')
  return BigInt(whole) * ONE + BigInt(frac.padEnd(6, '0'))
}

function fromUnits(raw: bigint): string {
  const whole = raw / ONE
  const frac = (raw % ONE).toString().padStart(6, '0').replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole.toString()
}

function requestJson(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      timeout: 2500,
      success: res => resolve(res.data),
      fail: reject,
    })
  })
}

function dateFromPayload(payload: any): string {
  const rows = Array.isArray(payload?.data) ? payload.data : []
  const stamp = Number(rows[0]?.block_timestamp || 0)
  if (!Number.isFinite(stamp) || stamp <= 0)
    return ''
  const key = formatDateKey(new Date(stamp))
  return isDateKey(key) ? key : ''
}

/** 上线日：环境变量优先，其次上次读到的合约第一笔交易日期。 */
export async function resolveOnlineDate(exchangeAddress: string, fullHost: string): Promise<string> {
  const configured = configuredOnlineDate()
  if (configured)
    return configured
  const address = exchangeAddress.trim()
  const host = fullHost.trim().replace(/\/$/, '')
  if (!address || !host)
    return ''
  const cacheKey = `${ONLINE_CACHE_PREFIX}${address}`
  try {
    const cached = uni.getStorageSync(cacheKey)
    if (typeof cached === 'string' && isDateKey(cached))
      return cached
  }
  catch { /* 继续向节点要 */ }
  const urls = [
    `${host}/v1/accounts/${address}/transactions?only_confirmed=true&limit=1&order_by=block_timestamp,asc`,
    `${host}/v1/contracts/${address}/transactions?only_confirmed=true&limit=1&order_by=block_timestamp,asc`,
  ]
  for (const url of urls) {
    try {
      const key = dateFromPayload(await requestJson(url))
      if (!key)
        continue
      uni.setStorageSync(cacheKey, key)
      return key
    }
    catch { /* 换下一个地址 */ }
  }
  const scanned = await onlineDateFromLocalChain(address, host)
  if (scanned)
    uni.setStorageSync(cacheKey, scanned)
  return scanned
}

async function postNode(fullHost: string, path: string, body: unknown): Promise<any> {
  const res = await fetch(`${fullHost}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok)
    throw new Error(String(res.status))
  return res.json()
}

/** 本地节点没有账户交易索引。顺着区块找到这份合约的创建时间，主网不走这里。 */
async function onlineDateFromLocalChain(exchangeAddress: string, fullHost: string): Promise<string> {
  if (!/127\.0\.0\.1|localhost/i.test(fullHost))
    return ''
  // #ifdef H5
  try {
    const mod = await import('tronweb')
    const TronWeb = mod.TronWeb || mod.default
    const tw = new TronWeb({ fullHost })
    const want = String(tw.address.toHex(exchangeAddress) || '').replace(/^0x/i, '').toLowerCase()
    if (!want)
      return ''
    const tip = await postNode(fullHost, '/wallet/getnowblock', {})
    const tipNum = Number(tip?.block_header?.raw_data?.number || 0)
    if (!tipNum || tipNum > 200_000)
      return ''
    for (let start = 1; start <= tipNum; start += 99) {
      const end = Math.min(tipNum + 1, start + 99)
      const page = await postNode(fullHost, '/wallet/getblockbylimitnext', { startNum: start, endNum: end })
      const blocks = Array.isArray(page?.block) ? page.block : []
      for (const block of blocks) {
        const txs = Array.isArray(block?.transactions) ? block.transactions : []
        for (const tx of txs) {
          if (tx?.raw_data?.contract?.[0]?.type !== 'CreateSmartContract' || !tx.txID)
            continue
          const info = await postNode(fullHost, '/wallet/gettransactioninfobyid', { value: tx.txID })
          const created = String(info?.contract_address || '').replace(/^0x/i, '').toLowerCase()
          if (created !== want)
            continue
          const stamp = Number(block?.block_header?.raw_data?.timestamp || info?.blockTimeStamp || 0)
          const key = stamp > 0 ? formatDateKey(new Date(stamp)) : ''
          return isDateKey(key) ? key : ''
        }
      }
    }
  }
  catch {
    return ''
  }
  // #endif
  return ''
}

function normalizeStatement(item: Partial<DividendStatement>): DividendStatement | null {
  if (!item || typeof item !== 'object' || !item.id)
    return null
  const periodEnd = statementPeriodEnd(item)
  const days = Array.isArray(item.days)
    ? item.days.filter(day => day && isDateKey(String(day.date || '')) && String(day.amount || '').trim())
        .map(day => ({ date: day.date, amount: String(day.amount) }))
    : []
  return {
    id: String(item.id),
    title: String(item.title || item.period || ''),
    period: String(item.period || ''),
    periodStart: item.periodStart && isDateKey(item.periodStart) ? item.periodStart : '',
    periodEnd,
    amount: String(item.amount || item.pool || ''),
    pool: String(item.pool || item.amount || ''),
    summary: String(item.summary || ''),
    status: String(item.status || ''),
    native: item.native === true,
    projectName: String(item.projectName || ''),
    days,
  }
}

const CONFIRM_KEY = 'gcc_native_confirm_v1'

function readConfirms(): Record<string, string[]> {
  try {
    const raw = uni.getStorageSync(CONFIRM_KEY)
    if (!raw)
      return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed as Record<string, string[]> : {}
  }
  catch {
    return {}
  }
}

/** 本地结算账单本应进入股本池的三分之一。USDT 进不了池，记成已领取完成的特殊借出。 */
export function nativeEquityBorrow(total: string): string {
  const units = toUnits(String(total || '0'))
  return fromUnits(units / 3n)
}

/** 本地结算账单的分红份额：总额去掉进股本池的三分之一，仍按 USDT 计。 */
export function nativeDividendShare(total: string): string {
  const units = toUnits(String(total || '0'))
  return fromUnits(units - units / 3n)
}

/** 金额字段可能是空串或「—」，解析不出来按 0 计，不要拿它去喂 toUnits */
function safeUnits(text: string): bigint {
  const raw = String(text || '').trim()
  return /^\d+(?:\.\d{1,6})?$/.test(raw) ? toUnits(raw) : 0n
}

export interface DividendFlow {
  /** 账单金额合计 */
  total: string
  /** 先进股本池的三分之一（线上留池抬价，本土随后记成特殊借出） */
  equityPool: string
  /** 按质押票权分给持有人的三分之二 */
  holders: string
  onlineTotal: string
  onlineEquityPool: string
  onlineHolders: string
  nativeTotal: string
  /** 本地结算里记成「已领取完成的特殊借出」的那一份 */
  nativeEquityPool: string
  /** 本地结算中进入本地账户的那一份 */
  nativeHolders: string
}

/**
 * 财务报表的资金走向：每笔金额先按三分之一进股本池、三分之二分红。
 * 本地结算的三分之一随后退出股本池（记成特殊借出），其余进本地结算账户。
 */
export function dividendFlow(statements: DividendStatement[]): DividendFlow {
  let total = 0n
  let equityPool = 0n
  let onlineTotal = 0n
  let onlineEquityPool = 0n
  let nativeTotal = 0n
  let nativeEquityPool = 0n
  for (const item of statements) {
    const units = safeUnits(item.amount)
    const share = units / 3n
    total += units
    equityPool += share
    if (item.native) {
      nativeTotal += units
      nativeEquityPool += share
    }
    else {
      onlineTotal += units
      onlineEquityPool += share
    }
  }
  return {
    total: fromUnits(total),
    equityPool: fromUnits(equityPool),
    holders: fromUnits(total - equityPool),
    onlineTotal: fromUnits(onlineTotal),
    onlineEquityPool: fromUnits(onlineEquityPool),
    onlineHolders: fromUnits(onlineTotal - onlineEquityPool),
    nativeTotal: fromUnits(nativeTotal),
    nativeEquityPool: fromUnits(nativeEquityPool),
    nativeHolders: fromUnits(nativeTotal - nativeEquityPool),
  }
}

export function localDividendAccount(statements: DividendStatement[], owner: string): { account: string, confirmed: string } {
  const confirmedIds = new Set((readConfirms()[owner] || []).map(String))
  let account = 0n
  let confirmed = 0n
  for (const item of statements) {
    if (!item.native)
      continue
    const share = toUnits(nativeDividendShare(item.amount))
    account += share
    if (owner && confirmedIds.has(item.id))
      confirmed += share
  }
  return { account: fromUnits(account), confirmed: fromUnits(confirmed) }
}

export function isNativeConfirmed(owner: string, statementId: string): boolean {
  if (!owner)
    return false
  return (readConfirms()[owner] || []).map(String).includes(statementId)
}

const AMOUNT_TEXT = /^\d+(?:\.\d{1,6})?$/

function isAmountText(value: string): boolean {
  return AMOUNT_TEXT.test(String(value || '').trim())
}

/** 两个金额字符串相加；任一侧读不到（「—」）就返回「—」。 */
export function addAmounts(left: string, right: string): string {
  if (!isAmountText(left) || !isAmountText(right))
    return '—'
  return fromUnits(toUnits(String(left).trim()) + toUnits(String(right).trim()))
}

/** 两个金额字符串相减，结果不会小于 0；任一侧读不到就返回「—」。 */
export function subAmounts(left: string, right: string): string {
  if (!isAmountText(left) || !isAmountText(right))
    return '—'
  const diff = toUnits(String(left).trim()) - toUnits(String(right).trim())
  return fromUnits(diff > BigInt(0) ? diff : BigInt(0))
}

export function confirmNativeReceipt(owner: string, statementId: string): void {
  if (!owner)
    throw new Error('请先连接钱包')
  const all = readConfirms()
  const mine = new Set((all[owner] || []).map(String))
  mine.add(statementId)
  all[owner] = [...mine]
  uni.setStorageSync(CONFIRM_KEY, JSON.stringify(all))
}

export async function loadDividendStatements(_owner: string): Promise<DividendStatement[]> {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (!raw)
      return []
    const list = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!Array.isArray(list))
      return []
    return list.map(normalizeStatement).filter((item): item is DividendStatement => !!item)
  }
  catch {
    return []
  }
}

export async function saveDividendBill(input: {
  periodStart: string
  periodEnd: string
  total: string
  days: BillDay[]
  native?: boolean
  projectName?: string
}): Promise<void> {
  const period = `${input.periodStart} 至 ${input.periodEnd}`
  const summary = input.days.map(day => `${day.date.slice(5)} ${day.amount}`).join('，')
  const native = input.native === true
  const list = await loadDividendStatements('')
  list.unshift({
    id: String(Date.now()),
    title: period,
    period,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    amount: input.total,
    pool: native ? nativeDividendShare(input.total) : input.total,
    summary: summary || '按日填写的账单',
    status: native ? '本地结算' : '已上链',
    native,
    projectName: input.projectName || '',
    days: input.days,
  })
  uni.setStorageSync(STORAGE_KEY, JSON.stringify(list))
}
