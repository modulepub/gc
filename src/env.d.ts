/// <reference types="vite/client" />
/// <reference types="vite-svg-loader" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<{}, {}, any>
  export default component
}

interface ImportMetaEnv {
  /** 网站标题，应用名称 */
  readonly VITE_APP_TITLE: string
  /** H5 入口 index.html 的初始标签标题（优先于 VITE_APP_TITLE） */
  readonly VITE_HTML_TITLE?: string
  /** 展示用版本号（与 manifest versionName 保持一致，小程序线上版优先用平台返回） */
  readonly VITE_APP_VERSION?: string
  /** 是否清除console */
  readonly VITE_DELETE_CONSOLE: string
  /** 应用首页路径（不含前导 /），如 pages/gc/index */
  readonly VITE_APP_HOME_PATH?: string
  /** 股本池捐款地址（留空则用链上服务公司地址） */
  readonly VITE_DONATION_ADDRESS?: string
  /** 测试链本地签名私钥（hex；仅本地测试，生产不要配置） */
  // 更多环境变量...
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
