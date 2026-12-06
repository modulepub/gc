/**
 * 链上公司身份：服务公司 = 兑换合约 `proxy` 等于当前钱包；担保公司 = `isGuarantor(当前钱包)`。
 *
 * 顶栏的「服务」「担保」按这两个身份显示，不是该公司就不出现；直接带 `?panel=proxy|guarantor`
 * 也会被首页退回项目页。读不到身份时按「不是」处理——宁可少两个菜单，也不把公司面板开给普通地址。
 *
 * 注意：服务公司地址在部署合约时写入，`setProxy` 调用会失败，不能自助申请或更换。
 */

import { reactive } from 'vue'
import { formatTronAddressFromCall, loadContractOnReadNode } from './tronReadClient'
import { getActiveTronNetwork } from './useTronNode'
import { syncFromTronWeb, tronWalletAddress } from './useTronWallet'

export interface GccCompanyRole {
  /** 已经试着读过一次身份（没连钱包、读失败也算） */
  attempted: boolean
  /** 已经读到过一次身份（读失败 / 没连钱包都是 false） */
  ready: boolean
  loading: boolean
  /** 当前钱包就是服务公司 */
  serviceCompany: boolean
  /** 当前钱包是在位担保公司 */
  guarantor: boolean
  /** 链上在任服务公司地址，没写就是空 */
  proxy: string
  error: string
}

const COMPANY_ROLE_ABI = [
  {
    inputs: [],
    name: 'proxy',
    outputs: [{ type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'isGuarantor',
    outputs: [{ type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

const ZERO_TRON_ADDRESS = 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'

const role = reactive<GccCompanyRole>({
  attempted: false,
  ready: false,
  loading: false,
  serviceCompany: false,
  guarantor: false,
  proxy: '',
  error: '',
})

/** 每次读身份 +1：钱包在中途换了账号时，旧结果直接丢掉，不覆盖新账号的身份 */
let readSeq = 0

function asBool(raw: unknown): boolean {
  return raw === true || raw === 'true' || raw === 1 || raw === '1'
}

function resetRole(error = ''): void {
  role.attempted = true
  role.ready = false
  role.serviceCompany = false
  role.guarantor = false
  role.proxy = ''
  role.error = error
}

/** 按当前钱包读一次身份；没连钱包或没配合约直接归零。 */
export async function refreshGccCompanyRole(): Promise<void> {
  syncFromTronWeb()
  const owner = String(tronWalletAddress.value || '').trim()
  const network = getActiveTronNetwork()
  const seq = ++readSeq
  if (!owner || !network?.exchange) {
    role.loading = false
    resetRole()
    return
  }
  role.loading = true
  role.error = ''
  try {
    // #ifdef H5
    const { tw, contract } = await loadContractOnReadNode(COMPANY_ROLE_ABI, network.exchange)
    const reader = contract as unknown as {
      proxy: () => { call: () => Promise<unknown> }
      isGuarantor: (account: string) => { call: () => Promise<unknown> }
    }
    const proxy = await formatTronAddressFromCall(
      tw as Parameters<typeof formatTronAddressFromCall>[0],
      await reader.proxy().call(),
    )
    const guarantor = asBool(await reader.isGuarantor(owner).call())
    if (seq !== readSeq)
      return
    role.proxy = proxy && proxy !== ZERO_TRON_ADDRESS ? proxy : ''
    role.serviceCompany = Boolean(role.proxy) && role.proxy === owner
    role.guarantor = guarantor
    role.attempted = true
    role.ready = true
    // #endif
    // #ifndef H5
    resetRole('公司身份只在 H5 浏览器里读')
    // #endif
  }
  catch (error) {
    if (seq === readSeq)
      resetRole(error instanceof Error ? error.message : '没有读到公司身份')
  }
  finally {
    if (seq === readSeq)
      role.loading = false
  }
}

export function useGccCompanyRole() {
  return { role, refresh: refreshGccCompanyRole }
}
