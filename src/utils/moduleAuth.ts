import { useTokenStore } from '@/pages/pitch/user/store/token'
import { useUserStore } from '@/pages/pitch/user/store/user'
import { useLoginModalStore } from '@/pages/pitch/user/store/loginModal'
import { waitForTronLink } from '@/pages/gcc/constants/tronLinkInstall'
import { useDappAccessModalStore } from '@/pages/gcc/store/dappAccessModal'

/**
 * 模块登录态：区块链端只有一个模块（pitch），且只支持 TronLink 钱包登录，
 * 不涉及 tg-boot 的短信/账号体系。
 */
export type AuthModuleId = 'pitch'

export interface IAuthPendingJump {
  pathOrUrl: string
  title: string
  options?: Record<string, unknown>
}

export function resolveAuthModule(_path?: string): AuthModuleId {
  return 'pitch'
}

export function authModuleUserRoot() {
  return '/pages/pitch/user'
}

export function authModuleMeCenterPath() {
  return '/pages/pitch/index'
}

export function authModuleEditProfilePath() {
  return '/pages/pitch/index'
}

export function authModuleSettingsPath() {
  return '/pages/pitch/index'
}

export function authModuleMeTabPath() {
  return '/pages/pitch/index'
}

export function useModuleTokenStore(_moduleId?: AuthModuleId) {
  return useTokenStore()
}

export function useModuleUserStore(_moduleId?: AuthModuleId) {
  return useUserStore()
}

export function useModuleLoginModalStore(_moduleId?: AuthModuleId) {
  return useLoginModalStore()
}

export function openModuleLoginModal(pending: IAuthPendingJump | null = null) {
  // 无 TronLink 注入：电脑/普通浏览器走扫码登录，不在本页做链上授权
  // #ifdef H5
  if (typeof window !== 'undefined') {
    void waitForTronLink().then((injected) => {
      if (injected)
        useLoginModalStore().open(pending)
      else
        useDappAccessModalStore().open('scanLogin', pending)
    })
    return
  }
  // #endif
  useLoginModalStore().open(pending)
}

export function openDappAccessModal(intent: 'access' | 'scanLogin' = 'access') {
  useDappAccessModalStore().open(intent)
}

export function resolveModuleRequestToken(_moduleId?: AuthModuleId) {
  const tokenStore = useTokenStore()
  const runtimeToken = tokenStore.updateNowTime().validToken
  if (runtimeToken)
    return runtimeToken
  const persisted = uni.getStorageSync('pitch-token') as any
  const persistedTokenInfo = persisted?.tokenInfo || {}
  return String(
    persistedTokenInfo.accessToken
    || persistedTokenInfo.token
    || '',
  )
}
