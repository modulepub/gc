<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { navigateToInterceptor } from '@/router/interceptor'
import { useModuleTokenStore } from '@/utils/moduleAuth'
import { selectedTabbarStrategy, TABBAR_STRATEGY_MAP } from '@/tabbar/config'
import { HOME_PATH, resolveEntryPath } from '@/utils/authRouteGuard'
import { currRoute } from '@/utils'
import { isEmbeddedInHostWebview } from '@/utils/h5PageInsets'
import { applyAppSecureScreenBlock } from '@/utils/appSecureScreen'

const LINK_TOKEN_EXPIRES_IN = 60 * 60 * 24 * 30

function getAccessTokenFromQuery(query?: Record<string, string | undefined>) {
  return query?.accessToken?.trim() || ''
}

function getAccessTokenFromH5Location() {
  // #ifdef H5
  try {
    const href = window.location.href
    const queryFromHref = href.includes('?') ? href.split('?').slice(1).join('?') : ''
    const queryPart = queryFromHref.split('#')[0]
    const hashPart = href.includes('#') ? href.split('#').slice(1).join('#') : ''
    const hashQueryPart = hashPart.includes('?') ? hashPart.split('?').slice(1).join('?') : ''
    const searchStr = [queryPart, hashQueryPart].filter(Boolean).join('&')
    if (!searchStr) {
      return ''
    }
    const params = new URLSearchParams(searchStr)
    return params.get('accessToken')?.trim() || ''
  }
  catch (error) {
    console.error('解析 H5 地址 accessToken 失败:', error)
    return ''
  }
  // #endif
  return ''
}

/** 只接受地址栏带来的 token（本地会话），不再请求 tg-boot 拉用户资料 */
function applyAccessTokenFromQuery(query?: Record<string, string | undefined>) {
  const accessToken = getAccessTokenFromQuery(query) || getAccessTokenFromH5Location()
  if (!accessToken)
    return
  const tokenStore = useModuleTokenStore()
  const currentToken = tokenStore.updateNowTime().validToken
  if (currentToken === accessToken)
    return
  tokenStore.setTokenInfo({
    token: accessToken,
    expiresIn: LINK_TOKEN_EXPIRES_IN,
  })
}

/** NO_TABBAR 时 pages.json 仍需合法 tabBar，原生栏用 hideTabBar 收起（含 H5） */
function hideNativeTabBarIfNoTabStrategy() {
  if (selectedTabbarStrategy !== TABBAR_STRATEGY_MAP.NO_TABBAR)
    return
  const hide = () => {
    uni.hideTabBar({ animation: false, fail: () => {} })
  }
  hide()
  // #ifdef APP-PLUS
  setTimeout(hide, 80)
  setTimeout(hide, 400)
  // #endif
}

function markEmbedHostIfNeeded() {
  // #ifdef H5
  if (isEmbeddedInHostWebview())
    document.documentElement.classList.add('tg-embed-host')
  // #endif
}

onLaunch(async (options) => {
  console.log('App.vue onLaunch', options)
  applyAppSecureScreenBlock()
  markEmbedHostIfNeeded()
  hideNativeTabBarIfNoTabStrategy()
  applyAccessTokenFromQuery(options?.query as Record<string, string | undefined>)
})

onShow(async (options) => {
  console.log('App.vue onShow', options)
  applyAppSecureScreenBlock()
  hideNativeTabBarIfNoTabStrategy()
  applyAccessTokenFromQuery(options?.query as Record<string, string | undefined>)

  const entryPath = resolveEntryPath(options as { path?: string })
  // 处理直接进入页面路由的情况：如 h5 直接输入路由、微信小程序分享后进入等
  const entryUrl = entryPath || currRoute().path || HOME_PATH
  navigateToInterceptor.invoke({
    url: entryUrl,
    query: options?.query as Record<string, string> | undefined,
  })
})

onHide(() => {
  console.log('App Hide')
})
</script>

<style lang="scss"></style>
