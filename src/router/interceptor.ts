/**
 * by 菲鸽 on 2025-08-19
 * 路由拦截（tab 同步等）。登录弹窗不在进页时弹出，
 * 由点击登录 / 需登录接口 401 触发。
 */
import { tabbarStore } from '@/tabbar/store'
import { getLastPage, parseUrlToObj } from '@/utils/index'
import { persistInboundUserReferenceCodeFromQuery } from '@/utils/referralShare'
import { isTabBarConfiguredPath, openTabBarPage } from '@/utils/tabBarNavigate'
import { isH5RouterMissing, isTabBarPageNavError, isUniRouterMissingError, relaunchOrAssign } from '@/utils/uniNavigate'

export const FG_LOG_ENABLE = false

let lastNavigateUrl = ''
let routerFallbackBusy = false

export const navigateToInterceptor = {
  // 注意，这里的url是 '/' 开头的，如 '/pages/dating/index'，跟 'pages.json' 里面的 path 不同
  // 增加对相对路径的处理，BY 网友 @ideal
  invoke(options: { url?: string, query?: Record<string, string> }) {
    const url = typeof options?.url === 'string' ? options.url : ''
    lastNavigateUrl = url
    /** 返回 undefined 会被 uni 视为继续原跳转；false 为拦截 */
    if (!url.trim()) {
      return true
    }
    const query = options?.query
    let { path, query: _query } = parseUrlToObj(url)

    FG_LOG_ENABLE && console.log('\n\n路由拦截器:-------------------------------------')
    FG_LOG_ENABLE && console.log('路由拦截器 1: url->', url, ', query ->', query)
    const myQuery = { ..._query, ...query }
    persistInboundUserReferenceCodeFromQuery(myQuery as Record<string, unknown>)
    FG_LOG_ENABLE && console.log('路由拦截器 2: path->', path, ', _query ->', _query)
    FG_LOG_ENABLE && console.log('路由拦截器 3: myQuery ->', myQuery)

    // 处理相对路径
    if (!path.startsWith('/')) {
      const currentPath = getLastPage()?.route || ''
      const normalizedCurrentPath = currentPath.startsWith('/') ? currentPath : `/${currentPath}`
      const baseDir = normalizedCurrentPath.substring(0, normalizedCurrentPath.lastIndexOf('/'))
      path = `${baseDir}/${path}`
    }

    tabbarStore.setAutoCurIdx(path)
    return true
  },
}

function runNavFallback(url: string): void {
  if (routerFallbackBusy || !url)
    return
  routerFallbackBusy = true
  try {
    if (isTabBarConfiguredPath(url.split('?')[0]))
      openTabBarPage(url)
    else
      relaunchOrAssign(url)
  }
  finally {
    routerFallbackBusy = false
  }
}

/** navigateTo/redirectTo：tabBar 页必须 switchTab/reLaunch；H5 $router 缺失时也回退 */
const navigateToInterceptorWithRouterFallback = {
  invoke(options: { url?: string, query?: Record<string, string> }) {
    const result = navigateToInterceptor.invoke(options)
    const url = typeof options?.url === 'string' ? options.url.trim() : ''
    if (!url || routerFallbackBusy)
      return result
    if (isTabBarConfiguredPath(url.split('?')[0])) {
      runNavFallback(url)
      return false
    }
    if (!isH5RouterMissing())
      return result
    runNavFallback(url)
    return false
  },
  fail(err: unknown) {
    if (routerFallbackBusy || !lastNavigateUrl)
      return
    if (!isUniRouterMissingError(err) && !isTabBarPageNavError(err))
      return
    const url = lastNavigateUrl
    lastNavigateUrl = ''
    runNavFallback(url)
  },
}

export const routeInterceptor = {
  install() {
    uni.addInterceptor('navigateTo', navigateToInterceptorWithRouterFallback)
    uni.addInterceptor('redirectTo', navigateToInterceptorWithRouterFallback)
    uni.addInterceptor('switchTab', navigateToInterceptorWithRouterFallback)
    uni.addInterceptor('reLaunch', navigateToInterceptor)
  },
}
