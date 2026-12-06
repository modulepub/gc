import { useModuleTokenStore } from '@/utils/moduleAuth'
import { HOME_PATH } from '@/utils/authRouteGuard'
import { openTabBarPage } from '@/utils/tabBarNavigate'

/** 退出登录并回到首页（清空页面栈） */
export async function logoutToHome(withRequest = true) {
  const tokenStore = useModuleTokenStore()
  await tokenStore.logout(withRequest)
  openTabBarPage(HOME_PATH)
}
