import { isTabBarConfiguredPath, openTabBarPage } from '@/utils/tabBarNavigate'

function errorMessage(err: unknown): string {
  if (typeof err === 'string')
    return err
  const rec = err as { errMsg?: string, message?: string } | undefined
  return String(rec?.errMsg || rec?.message || '')
}

function pathOnlyOf(url: string): string {
  return url.split('?')[0]
}

/** uni-h5 在首页不是 tabBar 页时，$router 可能为空，navigateTo 会报 reading 'push' */
export function isUniRouterMissingError(err: unknown): boolean {
  const msg = errorMessage(err)
  return /reading ['"]?(push|replace)['"]?/.test(msg)
}

/** navigateTo/redirectTo 不能打开 tabBar 页 */
export function isTabBarPageNavError(err: unknown): boolean {
  const msg = errorMessage(err)
  return /tab\s*bar page/i.test(msg)
}

export function isH5RouterMissing(): boolean {
  // #ifdef H5
  try {
    const app = typeof getApp === 'function' ? getApp() : null
    const router = app ? (app as { $router?: { push?: unknown } }).$router : undefined
    return !router || typeof router.push !== 'function'
  }
  catch {
    return true
  }
  // #endif
  return false
}

function assignH5Location(url: string): boolean {
  // #ifdef H5
  if (typeof window === 'undefined')
    return false
  const path = url.startsWith('/') ? url : `/${url}`
  const baseRaw = String(import.meta.env.VITE_APP_PUBLIC_BASE || '/').trim()
  const base = baseRaw.endsWith('/') ? baseRaw.slice(0, -1) : baseRaw
  const href = !base || base === '/'
    ? path
    : (path === base || path.startsWith(`${base}/`) ? path : `${base}${path}`)
  window.location.assign(href)
  return true
  // #endif
  return false
}

export function relaunchOrAssign(url: string): void {
  uni.reLaunch({
    url,
    fail: () => {
      if (!assignH5Location(url))
        uni.showToast({ title: '页面打开失败', icon: 'none' })
    },
  })
}

function openByUrl(url: string): void {
  if (isTabBarConfiguredPath(pathOnlyOf(url)))
    openTabBarPage(url)
  else
    relaunchOrAssign(url)
}

export function navigateToSafe(url: string): void {
  if (isTabBarConfiguredPath(pathOnlyOf(url))) {
    openTabBarPage(url)
    return
  }
  if (isH5RouterMissing()) {
    relaunchOrAssign(url)
    return
  }
  uni.navigateTo({
    url,
    fail: (err) => {
      if (isUniRouterMissingError(err) || isTabBarPageNavError(err)) {
        openByUrl(url)
        return
      }
      uni.showToast({ title: '页面打开失败', icon: 'none' })
    },
  })
}

export function redirectToSafe(url: string): void {
  if (isTabBarConfiguredPath(pathOnlyOf(url))) {
    openTabBarPage(url)
    return
  }
  if (isH5RouterMissing()) {
    relaunchOrAssign(url)
    return
  }
  uni.redirectTo({
    url,
    fail: (err) => {
      if (isUniRouterMissingError(err) || isTabBarPageNavError(err)) {
        openByUrl(url)
        return
      }
      uni.showToast({ title: '页面打开失败', icon: 'none' })
    },
  })
}
