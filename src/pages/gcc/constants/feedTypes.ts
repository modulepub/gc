/**
 * 人类决议下的类型：破产、创业成功、终止服务公司，以及服务器上的自定义议题
 */

import { CHAIN_VOTE_TYPE } from './governance'

export type FeedTypeKind = 'fixed' | 'custom'

/** 自定义类型 typeCode 自该值起由服务器分配（演示用） */
export const CUSTOM_FEED_TYPE_CODE_MIN = 1000

export function isFixedFeedTypeCode(typeCode: number): boolean {
  return (
    typeCode === CHAIN_VOTE_TYPE.BANKRUPTCY
    || typeCode === CHAIN_VOTE_TYPE.VENTURE
    || typeCode === CHAIN_VOTE_TYPE.TERMINATE_PROXY
  )
}

export function feedTypeKind(typeCode: number): FeedTypeKind {
  return isFixedFeedTypeCode(typeCode) ? 'fixed' : 'custom'
}

export type FeedTypeRankRow = {
  typeCode: number
  label: string
  kind: FeedTypeKind
  count: number
  visible: boolean
}

export type CustomFeedTypeRecord = {
  typeCode: number
  label: string
  visible: boolean
}

/** 固定类型（特殊类型）展示名 */
export const FIXED_FEED_TYPE_LABEL: Record<number, string> = {
  [CHAIN_VOTE_TYPE.BANKRUPTCY]: '破产清算',
  [CHAIN_VOTE_TYPE.VENTURE]: '创业成功',
  [CHAIN_VOTE_TYPE.TERMINATE_PROXY]: '终止服务公司',
}
