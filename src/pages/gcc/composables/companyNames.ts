import { ref } from 'vue'
import { GCC_PROJECT_CATALOG_ADDRESS, PROJECT_CATALOG_ABI } from '../constants/projectCatalog'
import { loadContractOnReadNode } from './tronReadClient'

/**
 * 服务公司 / 担保公司名称。
 * 名称在部署合约时写死（GccProjectCatalog 构造函数），链上没有任何改名入口，
 * 前端也不提供编辑，只读展示。
 */
export const proxyCompanyName = ref('')
export const guarantorCompanyName = ref('')

let loaded = false
let loading: Promise<void> | null = null

export async function ensureCompanyNames(force = false): Promise<void> {
  if (loaded && !force)
    return
  if (loading)
    return loading
  loading = (async () => {
    const address = GCC_PROJECT_CATALOG_ADDRESS.trim()
    if (!address)
      return
    try {
      const { contract } = await loadContractOnReadNode(PROJECT_CATALOG_ABI, address)
      const reader = contract as {
        proxyName: () => { call: () => Promise<unknown> }
        guarantorName: () => { call: () => Promise<unknown> }
      }
      const [proxy, guarantor] = await Promise.all([
        reader.proxyName().call(),
        reader.guarantorName().call(),
      ])
      proxyCompanyName.value = String(proxy ?? '').trim()
      guarantorCompanyName.value = String(guarantor ?? '').trim()
      loaded = true
    }
    catch {
      /* 链不可用时留空，页面回退显示地址 */
    }
    finally {
      loading = null
    }
  })()
  return loading
}
