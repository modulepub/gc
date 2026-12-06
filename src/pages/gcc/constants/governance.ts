/**
 * 人类决议（与 chain/docs/执行.md #33–#35、白皮书 5.11 对齐）
 * 本期链上特殊投票是破产、创业成功、终止服务公司。自定义议题和项目备案留在服务器。
 */

/** 产品/文档中的总称 */
export const HUMAN_RESOLUTION_TERM = '人类决议'

/** 产品里给特殊投票用的类型码。合约按各自函数计票，不读这个码 */
export const CHAIN_VOTE_TYPE = {
  BANKRUPTCY: 1,
  VENTURE: 2,
  TERMINATE_PROXY: 3,
} as const

export type ChainVoteTypeCode = (typeof CHAIN_VOTE_TYPE)[keyof typeof CHAIN_VOTE_TYPE]

export const CHAIN_VOTE_TYPE_LABEL: Record<ChainVoteTypeCode, string> = {
  [CHAIN_VOTE_TYPE.BANKRUPTCY]: '破产清算',
  [CHAIN_VOTE_TYPE.VENTURE]: '创业成功',
  [CHAIN_VOTE_TYPE.TERMINATE_PROXY]: '终止服务公司',
}

/** 人类决议发布要素（服务器全量校验；链上仅存文案文件 hash 等约定字段） */
export type HumanResolutionPublishRequired = {
  /** 类型（固定 1/2/3 或自定义 ≥1000） */
  type: number
  /** 名称/标题（链下展示，链上不存正文） */
  name: string
  /** 文案源文件 32 字节 hash */
  bodyHash: string
}

/** @deprecated 使用 HumanResolutionPublishRequired */
export type GovernancePublishRequired = HumanResolutionPublishRequired

export const GOVERNANCE_PUBLISH_REQUIRED_HINT =
  `${HUMAN_RESOLUTION_TERM}在本页发布须已完成 KYC，并填写类型、名称、文案 hash。这是 dapp 限制；直接调用合约不受 KYC 约束。`

/** 创业成功发起条件（链上校验，见执行.md #32） */
export const VENTURE_PROPOSE_RULES = {
  equityPoolFull: '股本池丰盈：equityPool >= totalEquityCapital（2 亿 USDT）',
} as const

