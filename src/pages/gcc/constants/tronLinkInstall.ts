/** TronLink 安装入口（官网首页偏 App 下载，电脑请直链扩展商店） */

export const TRONLINK_OFFICIAL_URL = 'https://www.tronlink.org/'

/** Chrome / Edge(Chromium) 安装 TronLink 扩展 */
export const TRONLINK_CHROME_EXTENSION_URL =
  'https://chrome.google.com/webstore/detail/tronlink/ibnejdfjmmkpcnlpebklmnkoeoihofec'

/** Edge addons 镜像（可选） */
export const TRONLINK_EDGE_EXTENSION_URL =
  'https://microsoftedge.microsoft.com/addons/detail/tronlink/afibjdjfbfaodilncjaaceiaogejokm'

export function isTronLinkInjected(): boolean {
  // #ifdef H5
  if (typeof window === 'undefined')
    return false
  return Boolean((window as any).tronLink || (window as any).tronWeb)
  // #endif
  // #ifndef H5
  return false
  // #endif
}

/** TronLink 扩展常在页面加载后才注入，打开登录前先等 tronLink#initialized */
export function waitForTronLink(timeoutMs = 1200): Promise<boolean> {
  // #ifdef H5
  if (typeof window === 'undefined')
    return Promise.resolve(false)
  if (isTronLinkInjected())
    return Promise.resolve(true)
  return new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled)
        return
      settled = true
      window.removeEventListener('tronLink#initialized', onReady)
      resolve(isTronLinkInjected())
    }
    const onReady = () => finish()
    window.addEventListener('tronLink#initialized', onReady)
    window.setTimeout(finish, timeoutMs)
  })
  // #endif
  // #ifndef H5
  return Promise.resolve(false)
  // #endif
}

function openUrl(url: string): void {
  // #ifdef H5
  if (typeof window !== 'undefined')
    window.open(url, '_blank', 'noopener,noreferrer')
  // #endif
  // #ifndef H5
  uni.setClipboardData({
    data: url,
    success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
  })
  // #endif
}

/** @deprecated 官网首页多为 App，电脑用户请用 openTronLinkChromeExtension */
export function openTronLinkInstallPage(): void {
  openUrl(TRONLINK_OFFICIAL_URL)
}

export function openTronLinkChromeExtension(): void {
  openUrl(TRONLINK_CHROME_EXTENSION_URL)
}

export function openTronLinkEdgeExtension(): void {
  openUrl(TRONLINK_EDGE_EXTENSION_URL)
}

/** 手机 App（装好后须在 App 内 DApp 浏览器打开本站） */
export function openTronLinkMobileDownload(): void {
  openUrl(TRONLINK_OFFICIAL_URL)
}

/** 当前 H5 页面完整链接（用于 DeepLink / 复制） */
export function getCurrentH5PageUrl(): string {
  // #ifdef H5
  if (typeof window !== 'undefined')
    return window.location.href
  // #endif
  return ''
}

export function isMobileH5Browser(): boolean {
  // #ifdef H5
  if (typeof navigator === 'undefined')
    return false
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  // #endif
  return false
}

/** TronLink v4.10+：在 App 内置 DApp 浏览器打开 url（见官方 DeepLink 文档） */
export function buildTronLinkOpenDappDeepLink(dappUrl: string): string {
  const url = String(dappUrl ?? '').trim()
  const param = JSON.stringify({
    url,
    action: 'open',
    protocol: 'TronLink',
    version: '1.0',
  })
  return `tronlinkoutside://pull.activity?param=${encodeURIComponent(param)}`
}

/** 本机已装 TronLink 时尝试拉起 App 并打开本站（同机无需手输地址） */
export function openCurrentSiteInTronLinkApp(): void {
  const pageUrl = getCurrentH5PageUrl()
  if (!pageUrl) {
    uni.showToast({ title: '无法获取页面地址', icon: 'none' })
    return
  }
  const deepLink = buildTronLinkOpenDappDeepLink(pageUrl)
  // #ifdef H5
  if (typeof window !== 'undefined')
    window.location.href = deepLink
  // #endif
  // #ifndef H5
  uni.setClipboardData({
    data: pageUrl,
    success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
  })
  // #endif
}

export function copyCurrentH5PageUrl(): void {
  const pageUrl = getCurrentH5PageUrl()
  if (!pageUrl) {
    uni.showToast({ title: '无法获取页面地址', icon: 'none' })
    return
  }
  uni.setClipboardData({
    data: pageUrl,
    success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
  })
}
