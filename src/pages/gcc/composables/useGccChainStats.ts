import { computed, ref } from 'vue'
import { GCC_LEDGER_ADDRESS, LEDGER_READ_ABI } from '../constants/ledger'
import { formatTronAddressFromCall, loadContractOnReadNode, loadExchangeReadContract } from './tronReadClient'
import { getActiveTronNetwork, getEffectiveTronFullHost } from './useTronNode'

export interface GccChainStats {
  configured: boolean
  exchange: string
  fullHost: string
  inventory: string
  equityPool: string
  quote: string
  equityGap: string
  totalStaked: string
  stakeCapacity: string
  totalHistoricalDividends: string
  outstandingGcc: string
  guaranteeTotal: string
  pointsPool: string
  guarantors: string[]
  proxy: string
  error: string
}

const ONE = 1_000_000n

function format6(raw: bigint): string {
  const whole = raw / ONE
  const frac = raw % ONE
  const fs = frac.toString().padStart(6, '0').replace(/0+$/, '')
  return fs ? `${whole}.${fs}` : whole.toString()
}

export function useGccChainStats() {
  const loading = ref(false)
  const stats = ref<GccChainStats>({
    configured: false,
    exchange: '',
    fullHost: '',
    inventory: '—',
    equityPool: '—',
    quote: '—',
    equityGap: '—',
    totalStaked: '—',
    stakeCapacity: '—',
    totalHistoricalDividends: '—',
    outstandingGcc: '—',
    guaranteeTotal: '—',
    pointsPool: '—',
    guarantors: [],
    proxy: '—',
    error: '',
  })

  const exchangeAddr = computed(() => getActiveTronNetwork()?.exchange || '')

  async function refresh(): Promise<void> {
    stats.value.error = ''
    const network = getActiveTronNetwork()
    const ex = network?.exchange || ''
    const fullHost = network?.fullHost || getEffectiveTronFullHost()
    if (!ex) {
      stats.value = {
        ...stats.value,
        configured: false,
        exchange: '',
        fullHost,
        error: network
          ? `「${network.label}」还没有合约地址，请在当前环境配置里填写`
          : '当前环境没有配置波场网络',
      }
      return
    }

    loading.value = true
    stats.value.configured = true
    stats.value.exchange = ex
    stats.value.fullHost = fullHost

    try {
      // #ifdef H5
      const { tw, contract } = await loadExchangeReadContract(ex, fullHost)
      const [inventory, equityPool, quote, totalStaked, proxy] = await Promise.all([
        contract.inventory().call(),
        contract.equityPool().call(),
        contract.quote().call(),
        contract.totalStaked().call(),
        contract.proxy().call(),
      ])
      let equityGap = 0n
      let stakeCapacity = 0n
      let totalHistoricalDividends = 0n
      let outstandingGcc = 0n
      try {
        equityGap = BigInt(await contract.equityGap().call())
        stakeCapacity = BigInt(await contract.stakeCapacity().call())
        totalHistoricalDividends = BigInt(await contract.totalHistoricalDividends().call())
        outstandingGcc = BigInt(await contract.outstandingGcc().call())
      }
      catch {
        /* MVP 合约可能未实现全部 view */
      }
      stats.value.inventory = format6(BigInt(inventory))
      stats.value.equityPool = format6(BigInt(equityPool))
      stats.value.quote = format6(BigInt(quote))
      stats.value.totalStaked = format6(BigInt(totalStaked))
      stats.value.equityGap = format6(equityGap)
      stats.value.stakeCapacity = format6(stakeCapacity)
      stats.value.totalHistoricalDividends = format6(totalHistoricalDividends)
      stats.value.outstandingGcc = format6(outstandingGcc)
      const guarantors = await loadGuarantors(contract as never, tw as never)
      stats.value.guaranteeTotal = format6(guarantors.total)
      stats.value.guarantors = guarantors.addresses
      stats.value.proxy = await formatTronAddressFromCall(tw as any, proxy)
      await loadLedgerStats(fullHost, stats)
      // #endif
      // #ifndef H5
      stats.value.error = '切换节点查询当前请在 H5 浏览器使用'
      // #endif
    }
    catch (e: any) {
      stats.value.error = e?.message || String(e)
    }
    finally {
      loading.value = false
    }
  }

  return { stats, loading, refresh, exchangeAddr }
}

const ZERO_TRON = 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'

async function loadLedgerStats(fullHost: string, target: { value: GccChainStats }): Promise<void> {
  const address = GCC_LEDGER_ADDRESS.trim()
  if (!address) {
    target.value.pointsPool = '—'
    return
  }
  try {
    const { contract } = await loadContractOnReadNode(LEDGER_READ_ABI, address, fullHost)
    const reader = contract as unknown as {
      pointsPool: () => { call: () => Promise<string | number | bigint> }
    }
    target.value.pointsPool = format6(BigInt(await reader.pointsPool().call()))
  }
  catch {
    target.value.pointsPool = '—'
  }
}

async function loadGuarantors(
  contract: {
    guarantorList: (index: number) => { call: () => Promise<unknown> }
    guaranteePrice: (account: string) => { call: () => Promise<unknown> }
  },
  tw: Parameters<typeof formatTronAddressFromCall>[0],
): Promise<{ total: bigint, addresses: string[] }> {
  const addresses: string[] = []
  let total = 0n
  for (let i = 0; i < 64; i++) {
    let raw: unknown
    try {
      raw = await contract.guarantorList(i).call()
    }
    catch {
      break
    }
    const addr = await formatTronAddressFromCall(tw, raw)
    if (!addr || addr === ZERO_TRON)
      break
    addresses.push(addr)
    try {
      total += BigInt(await contract.guaranteePrice(addr).call())
    }
    catch {
      /* 单个担保价读失败时继续列出地址 */
    }
  }
  return { total, addresses }
}
