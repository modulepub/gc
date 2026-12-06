/** 项目路演管理系统文案与 Tab */

export const PITCH_BRAND = '通用共识'

export const PITCH_BRAND_FULL = '通用共识'

export const PITCH_SLOGAN = '项目 · 任务 · 人类决议'

export const PITCH_ICP_NO = '鲁ICP备2020040397号'
export const PITCH_ICP_URL = 'https://beian.miit.gov.cn/'
export const PITCH_COPYRIGHT = 'copyright@众联共识网络科技有限公司'

/** 顶栏已改为单页「社区动态」；保留类型供旧代码引用 */
export const PITCH_TAB_ITEMS = [] as const

export const PITCH_VOTE_PATH = '/pages/pitch/vote/list'

/** 社区统一入口（含社区动态 / 转账 / 服务公司工作台） */
export const PITCH_GCC_PATH = '/pages/gcc/index'
export const PITCH_COMMUNITY_PATH = '/pages/gcc/index'

export type PitchTabKey = 'community' | 'taskHall' | 'mine' | 'vote'

export type PitchProjectStatus = 'raising' | 'pitching' | 'running' | 'settled'

export const PITCH_STATUS_LABEL: Record<PitchProjectStatus, string> = {
  raising: '招募中',
  pitching: '路演中',
  running: '进行中',
  settled: '已结算',
}

export const MINE_SECTIONS = [
  { key: 'created', label: '我创建的项目', icon: 'i-carbon-edit' },
  { key: 'joined', label: '我参与的项目', icon: 'i-carbon-group' },
  { key: 'claimedTasks', label: '我认领的任务', icon: 'i-carbon-task-complete' },
  { key: 'favorite', label: '我收藏的项目', icon: 'i-carbon-bookmark' },
  { key: 'liquidation', label: '我的清算', icon: 'i-carbon-recycle' },
] as const

export type MineSectionKey = (typeof MINE_SECTIONS)[number]['key']

/** 个人中心「我的」入口（原侧栏二级菜单） */
export const MINE_NAV_ITEMS = [
  {
    key: 'created',
    label: '我创建的项目',
    desc: '我发起的路演项目',
    icon: 'i-carbon-edit',
    path: '/pages/pitch/mine?section=created',
    requireRnv: false,
  },
  {
    key: 'joined',
    label: '我参与的项目',
    desc: '持有票据的共建项目',
    icon: 'i-carbon-group',
    path: '/pages/pitch/mine?section=joined',
    requireRnv: false,
  },
  {
    key: 'claimedTasks',
    label: '我认领的任务',
    desc: '已认领、进行中的任务',
    icon: 'i-carbon-task-complete',
    path: '/pages/pitch/mine?section=claimedTasks',
    requireRnv: false,
  },
  {
    key: 'favorite',
    label: '我收藏的项目',
    desc: '手动收藏的路演项目',
    icon: 'i-carbon-bookmark',
    path: '/pages/pitch/mine?section=favorite',
    requireRnv: false,
  },
  {
    key: 'card',
    label: '我的名片',
    desc: '对外展示的路演名片',
    icon: 'i-carbon-identification',
    path: '/pages/pitch/card/manage',
    requireRnv: true,
  },
  {
    key: 'shareTransfer',
    label: '票据转让',
    desc: '发起或确认票据转让',
    icon: 'i-carbon-arrows-horizontal',
    path: '/pages/pitch/share-transfer/pick',
    requireRnv: true,
  },
  {
    key: 'liquidation',
    label: '我的清算',
    desc: '投票通过后进入清算期的项目',
    icon: 'i-carbon-recycle',
    path: '/pages/pitch/mine?section=liquidation',
    requireRnv: false,
  },
] as const

export type MineNavKey = (typeof MINE_NAV_ITEMS)[number]['key']
