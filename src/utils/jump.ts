import type { IJumpOptions } from '@/utils/jump.types'
import { openModuleLoginModal, resolveAuthModule, useModuleTokenStore } from '@/utils/moduleAuth'
import { isNeedLoginPath } from '@/router/config'
import { isTabBarConfiguredPath, openTabBarPage } from '@/utils/tabBarNavigate'
import { navigateToSafe, redirectToSafe } from '@/utils/uniNavigate'

export type { IJumpOptions } from '@/utils/jump.types'

function isHttpUrl(s: string) {
  return /^https?:\/\//i.test(s)
}

function normalizeInternalPath(path: string) {
  const p = path.trim()
  if (!p)
    return '/'
  return p.startsWith('/') ? p : `/${p}`
}

/** 将 `h5:` 前缀或历史短路径解析为本工程站内 uni 路径 */
function resolveH5PrefixedPath(h5Prefixed: string): string {
  const remainder = h5Prefixed.replace(/^h5:/i, '').trim() || '/'
  if (isHttpUrl(remainder))
    return remainder
  const path = normalizeInternalPath(remainder)
  if (path.startsWith('/pages/') || path.startsWith('/pages-sub/'))
    return path
  return `/pages/h5${path}`
}

function openExternalUrl(url: string) {
  if (typeof window !== 'undefined') {
    window.location.assign(url)
    return
  }
  uni.showToast({
    title: '暂不支持外链跳转',
    icon: 'none',
  })
}

/**
 * 统一跳转：http(s) 外链用浏览器打开；`h5:` 前缀解析为站内 `/pages/dating/h5/*` 等路径；其余按 uni 页路径跳转。
 * 站内路径若 `requireLogin` 或位于需登录名单，未登录时在当前页弹出「对应模块」登录弹窗。
 */
export function jump(pathOrUrl: string, title = '详情', options?: IJumpOptions) {
  const raw = pathOrUrl?.trim()
  if (!raw) {
    uni.showToast({
      title: '跳转地址不能为空',
      icon: 'none',
    })
    return
  }

  if (isHttpUrl(raw)) {
    openExternalUrl(raw)
    return
  }

  const internalPath = normalizeInternalPath(/^h5:/i.test(raw) ? resolveH5PrefixedPath(raw) : raw)
  const pathOnly = internalPath.split('?')[0]

  if (!options?._skipLoginCheck) {
    const moduleId = resolveAuthModule(pathOnly)
    const tokenStore = useModuleTokenStore(moduleId)
    const hasLogin = tokenStore.updateNowTime().hasLogin
    const needsAuth = options?.requireLogin === true || isNeedLoginPath(pathOnly)
    if (needsAuth && !hasLogin) {
      openModuleLoginModal({
        pathOrUrl: internalPath,
        title,
        options: options ? { ...options } : undefined,
      }, moduleId)
      return
    }
  }

  if (isTabBarConfiguredPath(pathOnly)) {
    openTabBarPage(internalPath)
    return
  }

  if (options?.replace)
    redirectToSafe(internalPath)
  else
    navigateToSafe(internalPath)
}

/**
 * 兼容 CMS / 消息等动态链接：将历史 H5 相对路径规范为本工程站内 uni 路径。
 */
export function toH5JumpableLink(link: string): string {
  const t = String(link || '').trim()
  if (!t)
    return t
  if (t.startsWith('/pages-sub/legal/'))
    return t.replace(/^\/pages-sub\/legal\//, '/pages/dating/legal/')
  if (t.startsWith('/pages-sub/'))
    return t
  if (t.startsWith('/pages/'))
    return t
  if (isHttpUrl(t))
    return t
  if (/^h5:/i.test(t))
    return resolveH5PrefixedPath(t)
  return `/pages/h5${normalizeInternalPath(t)}`
}
