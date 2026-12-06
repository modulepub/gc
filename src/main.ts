import { createSSRApp } from 'vue'
import App from './App.vue'
import { routeInterceptor } from './router/interceptor'

import store from './pinia'
import '@/style/index.scss'
/** 仅当 html 含类名 `no-native-tabbar` 时生效，用于 H5 隐藏原生底栏 */
import '@/tabbar/h5-hide-native-tabbar.scss'
// #ifdef H5
import { selectedTabbarStrategy, TABBAR_STRATEGY_MAP } from '@/tabbar/config'

/** 尽早打上标记，避免首屏原生 Tab 闪烁 */
if (typeof document !== 'undefined' && selectedTabbarStrategy === TABBAR_STRATEGY_MAP.NO_TABBAR) {
  document.documentElement.classList.add('no-native-tabbar')
}

/** TronLink 要求 DApp 尽早调用 tron_requestAccounts，否则钱包注入不完整、签名会失败 */
if (typeof window !== 'undefined') {
  const tryConnectWallet = () => {
    import('@/pages/gcc/composables/useTronWallet')
      .then(mod => mod.ensureTronLinkAccounts())
      .catch(() => {})
  }
  tryConnectWallet()
  // 扩展注入有延迟时，等第一次用户交互再补一次
  window.addEventListener('pointerdown', tryConnectWallet, { once: true })
}
// #endif
import 'virtual:uno.css'

export function createApp() {
  const app = createSSRApp(App)
  app.use(store)
  app.use(routeInterceptor)

  return {
    app,
  }
}
