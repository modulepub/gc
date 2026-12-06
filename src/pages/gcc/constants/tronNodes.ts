/** 当前环境可选的波场网络。列表和合约地址来自 env，不在代码里写死主网。 */

export type TronNodePreset = {
  id: string
  label: string
  fullHost: string
  exchange: string
  gcc: string
  usdt: string
  hint?: string
}

export const TRON_NETWORK_STORAGE_KEY = 'gcc_tron_network_id_v1'

export const LOCAL_TRON_FULL_HOST = 'http://127.0.0.1:9090'

type NetworkSlot = {
  id: string
  label: string
  fullHost: string
  exchange: string
  gcc: string
  usdt: string
}

function envText(key: string): string {
  return String((import.meta.env as Record<string, string | undefined>)[key] || '').trim()
}

/** 代码里登记可配置的网络槽位，具体启用哪些由 VITE_TRON_NETWORKS 决定 */
const NETWORK_SLOTS: NetworkSlot[] = [
  {
    id: 'local',
    label: envText('VITE_TRON_LOCAL_LABEL') || '本地 Quickstart',
    fullHost: envText('VITE_TRON_LOCAL_HOST') || LOCAL_TRON_FULL_HOST,
    exchange: envText('VITE_TRON_LOCAL_EXCHANGE') || envText('VITE_GCC_EXCHANGE_ADDRESS'),
    gcc: envText('VITE_TRON_LOCAL_GCC') || envText('VITE_GCC_ADDRESS'),
    usdt: envText('VITE_TRON_LOCAL_USDT') || envText('VITE_USDT_ADDRESS'),
  },
  {
    id: 'shasta',
    label: envText('VITE_TRON_SHASTA_LABEL') || 'Shasta 测试网',
    fullHost: envText('VITE_TRON_SHASTA_HOST') || 'https://api.shasta.trongrid.io',
    exchange: envText('VITE_TRON_SHASTA_EXCHANGE'),
    gcc: envText('VITE_TRON_SHASTA_GCC'),
    usdt: envText('VITE_TRON_SHASTA_USDT'),
  },
  {
    id: 'nile',
    label: envText('VITE_TRON_NILE_LABEL') || 'Nile 测试网',
    fullHost: envText('VITE_TRON_NILE_HOST') || 'https://nile.trongrid.io',
    exchange: envText('VITE_TRON_NILE_EXCHANGE'),
    gcc: envText('VITE_TRON_NILE_GCC'),
    usdt: envText('VITE_TRON_NILE_USDT'),
  },
  {
    id: 'mainnet',
    label: envText('VITE_TRON_MAINNET_LABEL') || '主网 TronGrid',
    fullHost: envText('VITE_TRON_MAINNET_HOST') || 'https://api.trongrid.io',
    exchange: envText('VITE_TRON_MAINNET_EXCHANGE'),
    gcc: envText('VITE_TRON_MAINNET_GCC'),
    usdt: envText('VITE_TRON_MAINNET_USDT'),
  },
]

function enabledNetworkIds(): string[] {
  const raw = envText('VITE_TRON_NETWORKS')
  if (raw)
    return raw.split(',').map(id => id.trim()).filter(Boolean)
  return import.meta.env.DEV ? ['local', 'shasta'] : ['mainnet']
}

export function buildTronNodePresets(): TronNodePreset[] {
  const slots = new Map(NETWORK_SLOTS.map(slot => [slot.id, slot]))
  const presets: TronNodePreset[] = []
  for (const id of enabledNetworkIds()) {
    const slot = slots.get(id)
    if (!slot || !isLikelyValidFullHost(slot.fullHost))
      continue
    presets.push({
      id: slot.id,
      label: slot.label,
      fullHost: normalizeFullHost(slot.fullHost),
      exchange: slot.exchange,
      gcc: slot.gcc,
      usdt: slot.usdt,
    })
  }
  return presets
}

export function defaultTronNetworkId(): string {
  const presets = buildTronNodePresets()
  const wanted = envText('VITE_TRON_DEFAULT_NETWORK')
  if (wanted && presets.some(item => item.id === wanted))
    return wanted
  return presets[0]?.id || ''
}

export function defaultTronFullHostFromEnv(): string {
  const presets = buildTronNodePresets()
  const id = defaultTronNetworkId()
  return presets.find(item => item.id === id)?.fullHost || presets[0]?.fullHost || LOCAL_TRON_FULL_HOST
}

export function normalizeFullHost(input: string): string {
  return input.trim().replace(/\/+$/, '')
}

export function isLikelyValidFullHost(url: string): boolean {
  const u = normalizeFullHost(url)
  return /^https?:\/\/.+/i.test(u)
}

export function isLocalDebugPage(): boolean {
  // #ifdef H5
  if (typeof location === 'undefined')
    return false
  return location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  // #endif
  // #ifndef H5
  return false
  // #endif
}

/**
 * 本机 Quickstart 不接受 TronWeb 6 的 POST wallet/getblock，改读当前块。
 * 只打在已注入的 TronWeb 上，避免兑换交易在本地节点 405。
 */
export function shimQuickstartGetBlock(tw: { fullNode?: { request?: (...args: any[]) => unknown, __gccBlockShim?: boolean } } | null | undefined): void {
  const node = tw?.fullNode
  if (!node?.request || node.__gccBlockShim)
    return
  const request = node.request.bind(node)
  node.request = (url: string, body: unknown, method?: string) => {
    if (url === 'wallet/getblock' && String(method || '').toLowerCase() === 'post')
      return request('wallet/getnowblock', {}, 'post')
    return request(url, body, method)
  }
  node.__gccBlockShim = true
}

/** 本机 Quickstart 拒绝 TronWeb 6 的 getblock。只补这一处，不改钱包自己选中的节点。 */
export function pointInjectedTronWeb(fullHost: string): void {
  // #ifdef H5
  if (typeof window === 'undefined' || !fullHost.includes('127.0.0.1'))
    return
  const w = window as any
  const targets = [w.tronWeb, w.tron?.tronWeb].filter(Boolean)
  for (const tw of targets)
    shimQuickstartGetBlock(tw)
  // #endif
}
