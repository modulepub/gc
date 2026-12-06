import type { CommunityFeedItem } from '../components/GccCommunityFeed.vue'
import type { CustomFeedTypeRecord, FeedTypeRankRow } from '../constants/feedTypes'
import {
  CUSTOM_FEED_TYPE_CODE_MIN,
  FIXED_FEED_TYPE_LABEL,
  feedTypeKind,
  isFixedFeedTypeCode,
} from '../constants/feedTypes'

/** 链下自定义类型目录（担保可维护 visible；接口待接 tg-boot） */
const customTypes = ref<CustomFeedTypeRecord[]>([
  { typeCode: 1001, label: '社区倡议', visible: true },
  { typeCode: 1002, label: '行业观察', visible: true },
  { typeCode: 1003, label: '治理议题', visible: true },
])

function labelForTypeCode(typeCode: number, fallback?: string): string {
  if (FIXED_FEED_TYPE_LABEL[typeCode])
    return FIXED_FEED_TYPE_LABEL[typeCode]
  const custom = customTypes.value.find(t => t.typeCode === typeCode)
  if (custom)
    return custom.label
  return fallback?.trim() || `自定义 #${typeCode}`
}

function isTypeVisibleInFeed(typeCode: number): boolean {
  if (isFixedFeedTypeCode(typeCode))
    return true
  const custom = customTypes.value.find(t => t.typeCode === typeCode)
  if (custom)
    return custom.visible
  return true
}

function ensureCustomType(typeCode: number, label: string): void {
  if (isFixedFeedTypeCode(typeCode) || typeCode < CUSTOM_FEED_TYPE_CODE_MIN)
    return
  if (customTypes.value.some(t => t.typeCode === typeCode))
    return
  customTypes.value.push({ typeCode, label, visible: true })
}

function rankFeedTypes(items: CommunityFeedItem[]): FeedTypeRankRow[] {
  const map = new Map<number, { label: string, count: number }>()
  for (const item of items) {
    if (item.hiddenByGuarantor)
      continue
    if (!isTypeVisibleInFeed(item.typeCode))
      continue
    const prev = map.get(item.typeCode)
    const label = labelForTypeCode(item.typeCode, item.typeLabel)
    if (prev)
      prev.count += 1
    else
      map.set(item.typeCode, { label, count: 1 })
    ensureCustomType(item.typeCode, label)
  }

  const rows: FeedTypeRankRow[] = []
  for (const [typeCode, { label, count }] of map) {
    rows.push({
      typeCode,
      label,
      kind: feedTypeKind(typeCode),
      count,
      visible: isTypeVisibleInFeed(typeCode),
    })
  }
  rows.sort((a, b) => b.count - a.count || a.typeCode - b.typeCode)
  return rows
}

function filterItemsForFeed(
  items: CommunityFeedItem[],
  channel: CommunityFeedItem['channel'],
  selectedTypeCode: number | null,
): CommunityFeedItem[] {
  return items.filter((item) => {
    if (item.channel !== channel)
      return false
    if (item.hiddenByGuarantor)
      return false
    if (!isTypeVisibleInFeed(item.typeCode))
      return false
    if (selectedTypeCode != null && item.typeCode !== selectedTypeCode)
      return false
    return true
  })
}

function countFeedItemsByType(items: CommunityFeedItem[], typeCode: number): number {
  return items.filter(i => i.typeCode === typeCode && !i.hiddenByGuarantor).length
}

function toggleCustomTypeVisible(typeCode: number): boolean | null {
  if (isFixedFeedTypeCode(typeCode)) {
    uni.showToast({ title: '固定类型不可隐藏', icon: 'none' })
    return null
  }
  const row = customTypes.value.find(t => t.typeCode === typeCode)
  if (!row) {
    uni.showToast({ title: '未知自定义类型', icon: 'none' })
    return null
  }
  row.visible = !row.visible
  return row.visible
}

export function useFeedTypeCatalog() {
  return {
    customTypes,
    labelForTypeCode,
    isTypeVisibleInFeed,
    isFixedFeedTypeCode,
    rankFeedTypes,
    countFeedItemsByType,
    filterItemsForFeed,
    toggleCustomTypeVisible,
  }
}
