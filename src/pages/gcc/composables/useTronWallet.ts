/**
 * H5：TronLink 注入 window.tronWeb / tronLink。
 * TronLink 为波场 DApp 最常用的浏览器钱包扩展（非唯一；亦可用 TronLink App 内置浏览器）。
 */

import { getEffectiveTronFullHost } from '@/pages/gcc/composables/useTronNode'
import { isLocalDebugPage, pointInjectedTronWeb } from '@/pages/gcc/constants/tronNodes'

export const tronWalletAddress = ref('')
export const tronWalletReady = ref(false)
export const tronWalletConnecting = ref(false)
export const tronWalletLastError = ref('')

/** 把注入钱包的地址同步进 tronWalletAddress：不弹窗、不请求授权，随时可调。 */
export function syncFromTronWeb(): boolean {
  // #ifdef H5
  const tw = (window as any).tronWeb
  if (tw?.ready && tw.defaultAddress?.base58) {
    tronWalletAddress.value = String(tw.defaultAddress.base58)
    tronWalletReady.value = true
    tronWalletLastError.value = ''
    return true
  }
  // #endif
  tronWalletAddress.value = ''
  tronWalletReady.value = false
  return false
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let pollRefs = 0
let accountsAuthorized = false
let requesting: Promise<boolean> | null = null

function findProvider(): any {
  if (typeof window === 'undefined')
    return null
  const w = window as any
  if (w.tron?.request)
    return w.tron
  if (w.tronLink?.request)
    return w.tronLink
  return null
}

async function waitForProvider(timeoutMs = 8000): Promise<any> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const provider = findProvider()
    if (provider)
      return provider
    await new Promise(r => setTimeout(r, 200))
  }
  return null
}

/**
 * TronLink 要求 DApp 尽早调用 tron_requestAccounts，否则只注入残缺的 tronWeb，
 * 后续 trx.sign 会直接报 "Invalid transaction provided"。
 * 这里等到注入出现后再请求，并缓存授权结果；未授权时返回 false。
 */
export async function ensureTronLinkAccounts(): Promise<boolean> {
  if (typeof window === 'undefined')
    return false
  if (accountsAuthorized)
    return true
  if (requesting)
    return requesting
  requesting = (async () => {
    const provider = await waitForProvider()
    const w = window as any
    if (!provider)
      return !!w.tronWeb
    try {
      const res = await provider.request({
        method: provider === w.tron ? 'eth_requestAccounts' : 'tron_requestAccounts',
      })
      if (Number((res as any)?.code ?? 200) !== 200)
        return false
    }
    catch {
      return false
    }
    accountsAuthorized = true
    await new Promise(r => setTimeout(r, 300))
    syncFromTronWeb()
    return true
  })()
  try {
    return await requesting
  }
  finally {
    requesting = null
  }
}

function startPoll(): void {
  pollRefs += 1
  // #ifdef H5
  if (pollTimer)
    return
  syncFromTronWeb()
  void ensureTronLinkAccounts()
  pollTimer = setInterval(syncFromTronWeb, 2000)
  // #endif
}

function stopPoll(): void {
  pollRefs = Math.max(0, pollRefs - 1)
  if (pollRefs > 0 || !pollTimer)
    return
  clearInterval(pollTimer)
  pollTimer = null
}

export async function connectTronWallet(): Promise<boolean> {
  tronWalletLastError.value = ''
  // #ifndef H5
  tronWalletLastError.value = '请使用浏览器 H5 并安装 TronLink'
  uni.showModal({
    title: '连接钱包',
    content: '链上操作需在浏览器打开并安装 TronLink。小程序/App 后续再接 SDK。',
    showCancel: false,
  })
  return false
  // #endif
  // #ifdef H5
  if (isLocalDebugPage() && getEffectiveTronFullHost().includes('127.0.0.1'))
    pointInjectedTronWeb(getEffectiveTronFullHost())
  await ensureTronLinkAccounts()
  if (syncFromTronWeb())
    return true

  tronWalletConnecting.value = true
  try {
    const host = getEffectiveTronFullHost()
    if (isLocalDebugPage() && host.includes('127.0.0.1'))
      pointInjectedTronWeb(host)
    const w = window as any
    const provider = w.tron?.request ? w.tron : w.tronLink
    if (!provider?.request && !w.tronWeb) {
      tronWalletLastError.value = '未检测到 TronLink'
      uni.showModal({
        title: '需要 TronLink',
        content: '电脑：在 Chrome 应用商店安装 TronLink 扩展后刷新本站。手机：下载 App 后须在 App 内 DApp 浏览器打开本站（官网 Install 多为 App）。',
        showCancel: false,
      })
      return false
    }
    const hostAfter = getEffectiveTronFullHost()
    if (isLocalDebugPage() && hostAfter.includes('127.0.0.1'))
      pointInjectedTronWeb(hostAfter)
    await ensureTronLinkAccounts()
    if (syncFromTronWeb())
      return true
    tronWalletLastError.value = '请在 TronLink 中解锁并授权'
    uni.showToast({ title: tronWalletLastError.value, icon: 'none' })
    return false
  }
  catch (e: any) {
    tronWalletLastError.value = e?.message || '连接钱包失败'
    uni.showToast({ title: tronWalletLastError.value, icon: 'none' })
    return false
  }
  finally {
    tronWalletConnecting.value = false
  }
  // #endif
}

export function shortTronAddress(addr: string): string {
  const a = addr.trim()
  if (a.length <= 12)
    return a
  return `${a.slice(0, 6)}…${a.slice(-4)}`
}

export function useTronWallet() {
  onMounted(startPoll)
  onUnmounted(stopPoll)
  return {
    address: tronWalletAddress,
    ready: tronWalletReady,
    connecting: tronWalletConnecting,
    lastError: tronWalletLastError,
    connectTronWallet,
    syncFromTronWeb,
    shortAddress: shortTronAddress,
  }
}
