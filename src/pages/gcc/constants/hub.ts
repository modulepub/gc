/**
 * 一级菜单平铺：项目、服务公司、担保公司、投票、我的。
 * 转账（公共统计 / 捐赠股本池）已并入项目页顶部，不再单独占一个菜单。
 * 「服务」「担保」要链上公司身份才显示，见 canSeeCommunityPanel。
 */

export type CommunityPanelKey = 'projects' | 'proxy' | 'guarantor' | 'matters' | 'mine'

/** 链上公司身份（useGccCompanyRole 读出来的那两个） */
export interface CompanyRoleFlags {
  serviceCompany: boolean
  guarantor: boolean
}

/** 项目内部：项目列表 / 任务中心 */
export type ProjectSectionKey = 'list' | 'tasks'

/** 投票内部：特殊投票 / 人类决议 */
export type MattersSectionKey = 'special' | 'feed'

/** 旧链接里的链上分段，会打开对应的一级菜单 */
export type ChainSectionKey = 'chain' | 'proxy' | 'guarantor' | 'vote'

/** 「人类决议」列表频道：公司 / 用户 */
export type FeedChannelKey = 'company' | 'user'

export const COMMUNITY_MAIN_NAV: {
  key: CommunityPanelKey
  label: string
  icon: string
}[] = [
  { key: 'projects', label: '项目', icon: 'i-carbon-tree' },
  { key: 'proxy', label: '服务', icon: 'i-carbon-tool-kit' },
  { key: 'guarantor', label: '担保', icon: 'i-carbon-user-certification' },
  { key: 'matters', label: '投票', icon: 'i-carbon-checkbox-checked' },
  { key: 'mine', label: '我的', icon: 'i-carbon-user-avatar' },
]

/**
 * 这个面板能不能给当前身份看：服务公司面板只给链上 `proxy` 本人，担保公司面板只给在位担保。
 * 身份读不到时调用方传两个 false，于是这两个面板对普通地址就是不存在的。
 */
export function canSeeCommunityPanel(panel: CommunityPanelKey, role: CompanyRoleFlags): boolean {
  if (panel === 'proxy')
    return role.serviceCompany
  if (panel === 'guarantor')
    return role.guarantor
  return true
}

export const FEED_CHANNEL_NAV: { key: FeedChannelKey, label: string }[] = [
  { key: 'company', label: '公司动态' },
  { key: 'user', label: '用户动态' },
]

export const PITCH_COMMUNITY_HOME = '/pages/gcc/index'

/** 旧链接 `?panel=chain` 已经合并进项目页顶部，统一回到首页 */
export function gccChainUrl(section: ChainSectionKey = 'chain'): string {
  if (section === 'vote')
    return `${PITCH_COMMUNITY_HOME}?panel=matters`
  if (section === 'chain')
    return PITCH_COMMUNITY_HOME
  return `${PITCH_COMMUNITY_HOME}?panel=${section}`
}

export function gccTasksUrl(): string {
  return `${PITCH_COMMUNITY_HOME}?panel=projects&section=tasks`
}

export const GCC_WORKBENCH_PAGE = gccChainUrl('proxy')
export const GCC_GUARANTOR_WORKBENCH_PAGE = gccChainUrl('guarantor')

export function gccHubUrl(panel: CommunityPanelKey = 'projects', feedChannel?: FeedChannelKey): string {
  if (panel === 'projects')
    return PITCH_COMMUNITY_HOME
  let url = `${PITCH_COMMUNITY_HOME}?panel=${panel}`
  if (panel === 'matters' && feedChannel)
    url += `&feed=${feedChannel}`
  return url
}
