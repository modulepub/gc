import { GCC_EXCHANGE_READ_ABI } from '../constants/exchangeReadAbi'
import { getEffectiveTronFullHost } from './useTronNode'

type TronWebLike = {
  contract: (abi: unknown, address: string) => Promise<{
    inventory: () => { call: () => Promise<unknown> }
    equityPool: () => { call: () => Promise<unknown> }
    quote: () => { call: () => Promise<unknown> }
    totalStaked: () => { call: () => Promise<unknown> }
    proxy: () => { call: () => Promise<unknown> }
    equityGap: () => { call: () => Promise<unknown> }
    stakeCapacity: () => { call: () => Promise<unknown> }
    totalHistoricalDividends: () => { call: () => Promise<unknown> }
    outstandingGcc: () => { call: () => Promise<unknown> }
  }>
  address: { fromHex: (hex: string) => string }
}

let cachedHost = ''
let cachedTw: TronWebLike | null = null

async function getReadTronWeb(fullHost?: string): Promise<TronWebLike> {
  const host = (fullHost || getEffectiveTronFullHost()).trim()
  // #ifdef H5
  if (cachedTw && cachedHost === host)
    return cachedTw
  const mod = await import('tronweb')
  const TronWeb = mod.TronWeb || mod.default
  const tw = new TronWeb({ fullHost: host }) as TronWebLike & { setAddress?: (address: string) => void }
  // 只读调用不签名。本机 Quickstart 仍要求带 owner_address，否则返回 owner_address isn't set
  tw.setAddress?.('T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb')
  cachedHost = host
  cachedTw = tw
  return tw
  // #endif
  // #ifndef H5
  throw new Error('只读节点查询当前仅支持 H5 浏览器')
  // #endif
}

export function invalidateTronReadClient(): void {
  cachedHost = ''
  cachedTw = null
}

export async function loadExchangeReadContract(exchangeAddress: string, fullHost?: string) {
  const tw = await getReadTronWeb(fullHost)
  return { tw, contract: await tw.contract(GCC_EXCHANGE_READ_ABI, exchangeAddress) }
}

export async function loadReadContract(abi: unknown, address: string, fullHost?: string) {
  const tw = await getReadTronWeb(fullHost)
  return tw.contract(abi, address) as Promise<{
    balanceOf: (account: string) => { call: () => Promise<unknown> }
  }>
}

export async function loadContractOnReadNode(abi: unknown, address: string, fullHost?: string) {
  const tw = await getReadTronWeb(fullHost)
  return { tw, contract: await tw.contract(abi, address) }
}

export async function formatTronAddressFromCall(tw: TronWebLike, raw: unknown): Promise<string> {
  const s = String(raw ?? '')
  try {
    return tw.address.fromHex(s.replace(/^0x/i, ''))
  }
  catch {
    return s
  }
}
