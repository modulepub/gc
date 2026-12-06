import { isNeedLoginPath } from '@/router/config'
import { openModuleLoginModal, resolveAuthModule, useModuleTokenStore } from '@/utils/moduleAuth'
import { currRoute } from '@/utils'

function normalizeAppHomePath(path?: string) {
  const trimmed = String(path ?? '').trim().replace(/^\/+/, '')
  return trimmed ? `/${trimmed}` : '/pages/gc/index'
}

/** 应用首页路径，与 env/.env 中 VITE_APP_HOME_PATH 保持一致 */
export const HOME_PATH = normalizeAppHomePath(import.meta.env.VITE_APP_HOME_PATH)

/** 去掉 Vite/uni H5 部署 base（如 /dating），得到 pages.json 中的站内 path */
export function stripPublicBaseFromPath(path: string): string {
  const raw = String(path ?? '').trim()
  if (!raw)
    return raw
  const base = String(import.meta.env.VITE_APP_PUBLIC_BASE ?? '/').trim()
  if (!base || base === '/')
    return raw.startsWith('/') ? raw : `/${raw}`
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  if (withSlash === normalizedBase || withSlash === `${normalizedBase}/`)
    return HOME_PATH
  if (withSlash.startsWith(`${normalizedBase}/`))
    return withSlash.slice(normalizedBase.length) || HOME_PATH
  return withSlash
}

/** H5 history 直链：从浏览器地址解析站内 path */
export function resolveBrowserPath(): string {
  // #ifdef H5
  try {
    const { pathname } = window.location
    if (pathname && pathname !== '/' && !pathname.endsWith('/index.html')) {
      const raw = pathname.startsWith('/') ? pathname : `/${pathname}`
      return stripPublicBaseFromPath(raw)
    }
  }
  catch {
    /* empty */
  }
  // #endif
  return ''
}

function normalizeEntryPath(path?: string) {
  if (!path)
    return ''
  const trimmed = path.trim()
  if (!trimmed)
    return ''
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withSlash.split('?')[0]
}

/** 解析当前入口 path：启动参数 > H5 地址栏 > 运行时路由 */
export function resolveEntryPath(options?: { path?: string }) {
  const fromOptions = normalizeEntryPath(options?.path)
  if (fromOptions)
    return fromOptions

  const fromBrowser = resolveBrowserPath()
  if (fromBrowser)
    return fromBrowser

  return normalizeEntryPath(currRoute().path) || HOME_PATH
}

/**
 * 未登录访问需鉴权页面时，保持当前页并弹出「该模块」登录框。
 * @returns 是否已弹出登录框
 */
export function openLoginModalIfUnauthorized(path?: string): boolean {
  const targetPath = normalizeEntryPath(path)
    || resolveBrowserPath()
    || normalizeEntryPath(currRoute().path)

  if (!targetPath || targetPath === HOME_PATH)
    return false

  const moduleId = resolveAuthModule(targetPath)
  const tokenStore = useModuleTokenStore(moduleId)
  if (tokenStore.updateNowTime().hasLogin)
    return false

  if (!isNeedLoginPath(targetPath))
    return false

  openModuleLoginModal({
    pathOrUrl: targetPath,
    title: '详情',
  }, moduleId)
  return true
}
