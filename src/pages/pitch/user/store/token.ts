import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { signTronLoginMessage } from '@/pages/gcc/composables/signTronLoginMessage'
import { connectTronWallet, shortTronAddress, tronWalletAddress } from '@/pages/gcc/composables/useTronWallet'
import { useUserStore } from './user'

/**
 * 登录态（纯本地钱包会话）。
 * 区块链端不调用 tg-boot：TronLink 授权 + 本地签名即可建立会话，
 * token 仅用于本地判断登录状态，不发往任何后台。
 */
export interface ITokenInfo {
  token: string
  expiresIn: number
}

const LOCAL_TOKEN_PREFIX = 'wallet:'
const LOCAL_TOKEN_EXPIRES_IN = 7 * 24 * 3600

const tokenInfoState = (): ITokenInfo => ({
  token: '',
  expiresIn: 0,
})

function withTimeout<T>(task: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    task.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function buildLocalChallenge(address: string) {
  const nonce = `${Date.now()}`.slice(-8)
  return {
    nonce,
    message: [
      '通用共识 · 钱包登录',
      `钱包地址：${address}`,
      `随机码：${nonce}`,
      '签名不消耗 TRX，也不会发起任何链上交易。',
    ].join('\n'),
  }
}

function normalizeTokenInfo(val: ITokenInfo | Record<string, any>): ITokenInfo {
  const raw = val as Record<string, any>
  const token = String(raw.token || raw.accessToken || '')
  if (!token)
    return tokenInfoState()
  const expireVal = Number(raw.expiresIn || 0)
  return {
    token,
    expiresIn: expireVal > 0 ? expireVal : LOCAL_TOKEN_EXPIRES_IN,
  }
}

export const useTokenStore = defineStore('pitch-token',
  () => {
    const tokenInfo = ref<ITokenInfo>(tokenInfoState())
    const nowTime = ref(Date.now())

    const updateNowTime = () => {
      nowTime.value = Date.now()
      return useTokenStore()
    }

    const setTokenInfo = (val: ITokenInfo | Record<string, any>) => {
      updateNowTime()
      const normalized = normalizeTokenInfo(val)
      tokenInfo.value = normalized
      uni.setStorageSync('accessTokenExpireTime', Date.now() + normalized.expiresIn * 1000)
    }

    const isTokenExpired = computed(() => {
      const expireTime = uni.getStorageSync('accessTokenExpireTime')
      if (!expireTime)
        return true
      return nowTime.value >= Number(expireTime)
    })

    const clearAuthState = () => {
      uni.removeStorageSync('accessTokenExpireTime')
      uni.removeStorageSync('refreshTokenExpireTime')
      tokenInfo.value = tokenInfoState()
      uni.removeStorageSync('pitch-token')
      useUserStore().clearUserInfo()
    }

    /** TronLink 钱包登录：连接 + 本地签名 + 本地会话，不请求后台 */
    const walletLogin = async (): Promise<ITokenInfo> => {
      const ok = await withTimeout(connectTronWallet(), 20000, 'TronLink 授权超时，请在扩展里点允许后重试')
      if (!ok)
        throw new Error('请完成 TronLink 授权')
      const address = tronWalletAddress.value.trim()
      if (!address)
        throw new Error('未获取到钱包地址')

      const challenge = buildLocalChallenge(address)
      uni.showToast({ title: '请在 TronLink 中确认签名', icon: 'none' })
      await withTimeout(
        signTronLoginMessage(challenge.message),
        25000,
        '签名超时，请在 TronLink 弹窗里点确认',
      )

      const auth: ITokenInfo = {
        token: `${LOCAL_TOKEN_PREFIX}${address}`,
        expiresIn: LOCAL_TOKEN_EXPIRES_IN,
      }
      setTokenInfo(auth)

      useUserStore().setUserInfo({
        userId: 0,
        userCode: address,
        username: address,
        nickname: shortTronAddress(address),
      })

      uni.showToast({ title: '登录成功', icon: 'success' })
      updateNowTime()
      return auth
    }

    /** 退出登录：仅清空本地会话 */
    const logout = async (_withRequest = false) => {
      clearAuthState()
    }

    const getValidToken = computed(() => {
      if (!tokenInfo.value.token || isTokenExpired.value)
        return ''
      return tokenInfo.value.token
    })

    const hasLoginInfo = computed(() => !!tokenInfo.value?.token)

    const hasValidLogin = computed(() => hasLoginInfo.value && !isTokenExpired.value)

    const tryGetValidToken = async (): Promise<string> => {
      updateNowTime()
      return getValidToken.value
    }

    return {
      walletLogin,
      logout,
      clearAuthState,
      hasLogin: hasValidLogin,
      tryGetValidToken,
      validToken: getValidToken,
      tokenInfo,
      setTokenInfo,
      updateNowTime,
    }
  },
  {
    persist: true,
  },
)
