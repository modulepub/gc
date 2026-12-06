import type { TabBar } from '@uni-helper/vite-plugin-uni-pages'
import type { CustomTabBarItem, NativeTabBarItem } from './types'

/**
 * tabbar 选择的策略，更详细的介绍见 tabbar.md 文件
 * 0: 'NO_TABBAR' `无 tabbar`
 * 1: 'NATIVE_TABBAR'  `原生 tabbar`
 * 2: 'CUSTOM_TABBAR' `自定义 tabbar`
 *
 * 温馨提示：本文件的任何代码更改了之后，都需要重新运行，否则 pages.json 不会更新导致配置不生效
 */
export const TABBAR_STRATEGY_MAP = {
  NO_TABBAR: 0,
  NATIVE_TABBAR: 1,
  CUSTOM_TABBAR: 2,
}

// TODO: 1/3. 通过这里切换使用tabbar的策略
// 如果是使用 NO_TABBAR(0)，nativeTabbarList 和 customTabbarList 都不生效
// 如果是使用 NATIVE_TABBAR(1)，只需要配置 nativeTabbarList，customTabbarList 不生效
// 如果是使用 CUSTOM_TABBAR(2)，只需要配置 customTabbarList，nativeTabbarList 不生效
/** H5 官网形态：无底部 Tab，通过首页右上角菜单导航 */
export const selectedTabbarStrategy = TABBAR_STRATEGY_MAP.NO_TABBAR

/** TabBar 首页须为可长期停留的业务页；赛票通冷启动页 launch 仅作入口，不能占 Tab 位 */
function envAppHomePath(): string {
  const raw = String(import.meta.env.VITE_APP_HOME_PATH || 'pages/gc/index').trim().replace(/^\/+/, '')
  if (raw === 'pages/saipiao/launch')
    return 'pages/saipiao/index'
  return raw
}

/** tabBar 至少两项；第二项仅作占位（NO_TABBAR 会隐藏底栏），避免与首页相同 */
function envAppTabSecondPath(homePath: string): string {
  if (homePath.startsWith('pages/dating/'))
    return 'pages/dating/user/me/me'
  if (homePath.startsWith('pages/pitch/'))
    return 'pages/pitch/mine'
  if (homePath.startsWith('pages/gcc/'))
    return 'pages/pitch/mine'
  if (homePath.startsWith('pages/live/'))
    return 'pages/live/submit'
  if (homePath.startsWith('pages/manage_')) {
    const dir = homePath.split('/')[1]
    return `pages/${dir}/login/index`
  }
  if (homePath.startsWith('pages/saipiao/'))
    return 'pages/saipiao/user/me'
  if (homePath.startsWith('pages/inbound/'))
    return 'pages/inbound/user/me'
  if (homePath.startsWith('pages/hunlian/intl/'))
    return 'pages/inbound/user/me'
  if (homePath.startsWith('pages/hunlian/'))
    return 'pages/hunlian/about/index'
  if (homePath.startsWith('pages/gc/'))
    if (homePath.startsWith('pages/swap/admin'))
    return 'pages/swap/admin/login/index'
  if (homePath.startsWith('pages/swap/'))
    return 'pages/swap/site/order'
  return 'pages/gc/intro'
  return 'pages/gc/intro'
}

// TODO: 2/3. 使用 NATIVE_TABBAR 时，请自行准备 81×81 PNG 等图标并改回 iconPath（当前项目仅小程序 + 自定义 TabBar，不维护 static/tabbar 位图）
// 原生 tabbar 不支持运行时按角色动态变更；要按角色动态显示/隐藏，必须切换到自定义 tabbar
const appHomePath = envAppHomePath()
export const nativeTabbarList: NativeTabBarItem[] = [
  {
    iconPath: 'static/logo.svg',
    selectedIconPath: 'static/logo.svg',
    pagePath: appHomePath as NativeTabBarItem['pagePath'],
    text: '首页',
  },
  {
    iconPath: 'static/logo.svg',
    selectedIconPath: 'static/logo.svg',
    pagePath: envAppTabSecondPath(appHomePath) as NativeTabBarItem['pagePath'],
    text: '个人',
  },
]

// TODO: 3/3. 使用 CUSTOM_TABBAR 时，更新下面的 tabbar 配置
// 如果需要配置鼓包，需要在 'tabbar/store.ts' 里面设置，最后在 `tabbar/index.vue` 里面更改鼓包的图片
export const customTabbarList: CustomTabBarItem[] = [
  {
    text: '首页',
    pagePath: 'pages/dating/index',
    // 注意 unocss 图标需要如下处理：（二选一）
    // 1）在fg-tabbar.vue页面上引入一下并注释掉（见tabbar/index.vue代码第2行）
    // 2）配置到 unocss.config.ts 的 safelist 中
    iconType: 'unocss',
    icon: 'i-carbon-home',
    // badge: 'dot',
  },
  {
    pagePath: 'pages/dating/recommend/index',
    text: '推荐',
    iconType: 'unocss',
    icon: 'i-carbon-favorite',
  },
  {
    pagePath: 'pages/dating/message/index',
    text: '消息',
    iconType: 'unocss',
    icon: 'i-carbon-chat',
  },
  {
    pagePath: 'pages/dating/user/me/me',
    text: '我的',
    // 1）在fg-tabbar.vue页面上引入一下并注释掉（见tabbar/index.vue代码第2行）
    // 2）配置到 unocss.config.ts 的 safelist 中
    iconType: 'unocss',
    icon: 'i-carbon-user',
    // badge: 10,
  },

  // 其他类型演示
  // 1、uiLib
  // {
  //   pagePath: 'pages/index/index',
  //   text: '首页',
  //   iconType: 'uiLib',
  //   icon: 'home',
  // },
  // 2、iconfont
  // {
  //   pagePath: 'pages/index/index',
  //   text: '首页',
  //   // 注意 iconfont 图标需要额外加上 'iconfont'，如下
  //   iconType: 'iconfont',
  //   icon: 'iconfont icon-my',
  // },
  // 3、image
  // {
  //   pagePath: 'pages/index/index',
  //   text: '首页',
  //   // 使用 ‘image’时，需要配置 icon + iconActive 2张图片
  //   iconType: 'image',
  //   icon: '/static/logo.svg',
  //   iconActive: '/static/logo.svg',
  // },
]

/**
 * 是否启用 tabbar 缓存
 * NATIVE_TABBAR(1) 和 CUSTOM_TABBAR(2) 时，需要tabbar缓存
 */
export const tabbarCacheEnable
  = [TABBAR_STRATEGY_MAP.NATIVE_TABBAR, TABBAR_STRATEGY_MAP.CUSTOM_TABBAR].includes(selectedTabbarStrategy)

/**
 * 是否启用自定义 tabbar
 * CUSTOM_TABBAR(2) 时，启用自定义tabbar
 */
export const customTabbarEnable = [TABBAR_STRATEGY_MAP.CUSTOM_TABBAR].includes(selectedTabbarStrategy)

/**
 * 是否需要隐藏原生 tabbar
 * CUSTOM_TABBAR(2) 时，需要隐藏原生tabbar
 */
export const needHideNativeTabbar = selectedTabbarStrategy === TABBAR_STRATEGY_MAP.CUSTOM_TABBAR

const _tabbarList = customTabbarEnable ? customTabbarList.map(item => ({ text: item.text, pagePath: item.pagePath })) : nativeTabbarList
export const tabbarList = customTabbarEnable ? customTabbarList : nativeTabbarList

const _tabbar: TabBar = {
  // 只有微信小程序支持 custom。App 和 H5 不生效
  custom: selectedTabbarStrategy === TABBAR_STRATEGY_MAP.CUSTOM_TABBAR,
  color: '#999999',
  selectedColor: '#018d71',
  backgroundColor: '#F8F8F8',
  borderStyle: 'black',
  height: '50px',
  fontSize: '10px',
  iconWidth: '24px',
  spacing: '3px',
  list: _tabbarList as unknown as TabBar['list'],
}

/**
 * 始终写入 pages.json。
 * NO_TABBAR 时若不配置 tabBar，H5 运行时在 useShowTabBar 读取 tabBar.height 会报错；
 * 视觉上通过 App 层 uni.hideTabBar + App.ku 不渲染自定义 Tab 实现无底栏。
 */
export const tabBar = _tabbar
