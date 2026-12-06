import { EQUITY_WITHDRAW_ABI } from '../constants/exchangeTradeAbi'
import { formatTokenAmount } from './gccExchangeTrade'
import { formatTronAddressFromCall, loadContractOnReadNode, loadExchangeReadContract } from './tronReadClient'
import { getActiveTronNetwork } from './useTronNode'

export type ChainCompany = {
  address: string
  guarantee: string
}

function asBigint(raw: unknown): bigint {
  const text = String(raw ?? '0').trim()
  if (text.startsWith('0x') || text.startsWith('0X'))
    return BigInt(text)
  if (/^\d+$/.test(text))
    return BigInt(text)
  return 0n
}

function asBool(raw: unknown): boolean {
  return raw === true || raw === 'true' || raw === 1 || raw === '1'
}

function field(row: unknown, index: number, name: string): unknown {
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

export async function loadProxyHeadline(): Promise<{ address: string, dividend: string, borrowed: string }> {
  const network = getActiveTronNetwork()
  if (!network?.exchange)
    return { address: '', dividend: '—', borrowed: '—' }
  const { tw, contract } = await loadExchangeReadContract(network.exchange)
  const reader = contract as {
    proxy: () => { call: () => Promise<unknown> }
    totalHistoricalDividends: () => { call: () => Promise<unknown> }
  }
  const address = await formatTronAddressFromCall(tw, await reader.proxy().call())
  const dividend = formatTokenAmount(asBigint(await reader.totalHistoricalDividends().call()))
  const { contract: withdraws } = await loadContractOnReadNode(EQUITY_WITHDRAW_ABI, network.exchange)
  const withdrawReader = withdraws as {
    withdrawRequestSeq: () => { call: () => Promise<unknown> }
    withdrawRequests: (id: string) => { call: () => Promise<unknown> }
  }
  const seq = asBigint(await withdrawReader.withdrawRequestSeq().call())
  let borrowedRaw = 0n
  for (let id = 1n; id <= seq; id++) {
    const row = await withdrawReader.withdrawRequests(id.toString()).call()
    if (!asBool(field(row, 5, 'executed')))
      continue
    const requester = await formatTronAddressFromCall(tw, field(row, 0, 'requester'))
    if (requester !== address)
      continue
    borrowedRaw += asBigint(field(row, 1, 'amount'))
  }
  return { address, dividend, borrowed: formatTokenAmount(borrowedRaw) }
}

export async function loadGuarantorCompanies(): Promise<ChainCompany[]> {
  const network = getActiveTronNetwork()
  if (!network?.exchange)
    return []
  const { tw, contract } = await loadExchangeReadContract(network.exchange)
  const reader = contract as {
    guarantorList: (index: number) => { call: () => Promise<unknown> }
    guaranteePrice: (account: string) => { call: () => Promise<unknown> }
  }
  const companies: ChainCompany[] = []
  for (let i = 0; i < 64; i++) {
    let raw: unknown
    try {
      raw = await reader.guarantorList(i).call()
    }
    catch {
      break
    }
    const address = await formatTronAddressFromCall(tw, raw)
    if (!address || address === 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb')
      break
    let guarantee = '0'
    try {
      guarantee = formatTokenAmount(asBigint(await reader.guaranteePrice(address).call()))
    }
    catch {
      guarantee = '—'
    }
    companies.push({ address, guarantee })
  }
  return companies
}
