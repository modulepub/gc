import { useTokenStore } from '@/pages/pitch/user/store/token'
import { toLoginPage } from '@/utils/toLoginPage'
import { connectTronWallet, tronWalletReady } from './useTronWallet'

export function requirePitchLogin(): boolean {
  const tokenStore = useTokenStore()
  if (tokenStore.updateNowTime().hasLogin)
    return true
  toLoginPage()
  return false
}

export async function requireTronWallet(): Promise<boolean> {
  if (tronWalletReady.value)
    return true
  return connectTronWallet()
}

export async function requireChainAccess(): Promise<boolean> {
  if (!requirePitchLogin())
    return false
  return requireTronWallet()
}
