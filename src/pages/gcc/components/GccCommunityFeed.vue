<template>
  <view class="community-feed">
    <view v-if="loading" class="state-box">
      <text class="state-txt">加载中…</text>
    </view>
    <view v-else-if="error" class="state-box">
      <text class="state-err">{{ error }}</text>
    </view>
    <view v-else-if="!items.length" class="state-box">
      <text class="state-txt">{{ emptyLabel }}</text>
    </view>

    <view v-for="item in items" :key="item.id" class="feed-card">
      <view class="feed-head">
        <text class="feed-title">{{ item.name }}</text>
        <text v-if="item.typeLabel" class="feed-type">{{ item.typeLabel }}</text>
      </view>
      <view class="feed-meta">
        <text class="feed-author">{{ item.authorLabel }}</text>
        <text class="feed-time">{{ item.createdAt }}</text>
      </view>
      <text v-if="item.summary" class="feed-summary">{{ item.summary }}</text>
      <view class="feed-badges">
        <text
          class="badge"
          :class="item.chainStatus === 'onChain' ? 'badge--on' : item.chainStatus === 'voted' ? 'badge--voted' : 'badge--local'"
        >
          {{ statusLabel(item.chainStatus) }}
        </text>
        <text v-if="item.hiddenByGuarantor" class="badge badge--hidden">担保已隐藏</text>
      </view>
      <view
        v-if="item.bodyHash"
        class="hash-row"
        hover-class="hash-row-hover"
        @click="onDownloadHash(item)"
      >
        <text class="hash-label">文案 hash</text>
        <text class="hash-value">{{ shortHash(item.bodyHash) }}</text>
      </view>
    </view>
  </view>
</template>

<script lang="ts" setup>
import type { FeedChannelKey } from '../constants/hub'
import { CHAIN_STATUS_LABEL } from '../constants/menu'

defineOptions({ name: 'GccCommunityFeed' })

export type CommunityFeedItem = {
  id: string
  channel: FeedChannelKey
  /** 必填：名称 */
  name: string
  /** 必填：类型（展示用文案） */
  typeLabel: string
  typeCode: number
  /** 必填：文案源文件 hash（链上仅存 hash） */
  bodyHash: string
  authorLabel: string
  summary?: string
  createdAt: string
  chainStatus: 'local' | 'onChain' | 'voted'
  downloadUrl?: string
  hiddenByGuarantor?: boolean
}

withDefaults(defineProps<{
  items?: CommunityFeedItem[]
  loading?: boolean
  error?: string
  embedded?: boolean
  emptyLabel?: string
}>(), {
  items: () => [],
  loading: false,
  error: '',
  embedded: true,
  emptyLabel: '暂无人类决议',
})

function shortHash(hash: string): string {
  const h = hash.trim()
  if (h.length <= 16)
    return h
  return `${h.slice(0, 8)}…${h.slice(-8)}`
}

function statusLabel(s: CommunityFeedItem['chainStatus']): string {
  if (s === 'onChain')
    return CHAIN_STATUS_LABEL.onChain
  if (s === 'voted')
    return CHAIN_STATUS_LABEL.voted
  return CHAIN_STATUS_LABEL.local
}

function onDownloadHash(item: CommunityFeedItem): void {
  if (item.downloadUrl) {
    // #ifdef H5
    window.open(item.downloadUrl, '_blank')
    // #endif
    // #ifndef H5
    uni.setClipboardData({
      data: item.bodyHash,
      success: () => uni.showToast({ title: '已复制 hash', icon: 'none' }),
    })
    // #endif
    return
  }
  uni.setClipboardData({
    data: item.bodyHash,
    success: () => uni.showToast({ title: '已复制 hash（下载接口待接）', icon: 'none' }),
  })
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.community-feed {
  @include pitch-body-font;
}

.state-box {
  padding: 24px;
  text-align: center;
}

.state-txt {
  font-size: 13px;
  color: $pitch-muted;
}

.state-err {
  font-size: 13px;
  color: #f87171;
}

.feed-card {
  padding: 14px;
  margin-bottom: 12px;
  border-radius: 14px;
  border: 1px solid rgba(120, 180, 220, 0.14);
  background: rgba(255, 255, 255, 0.03);
}

.feed-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}

.feed-title {
  font-size: 16px;
  font-weight: 650;
  color: $pitch-ink;
}

.feed-type {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  color: $pitch-cyan;
  border: 1px solid rgba(46, 230, 197, 0.35);
}

.feed-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
  font-size: 12px;
  color: $pitch-muted;
}

.feed-author {
  color: $pitch-cyan;
  font-weight: 600;
}

.feed-summary {
  display: block;
  margin-top: 8px;
  font-size: 13px;
  color: rgba(200, 225, 240, 0.88);
  line-height: 1.5;
}

.feed-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.badge {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
}

.badge--local {
  color: $pitch-muted;
  background: rgba(120, 140, 160, 0.2);
}

.badge--on {
  color: $pitch-cyan;
  background: rgba(46, 230, 197, 0.12);
  border: 1px solid rgba(46, 230, 197, 0.35);
}

.badge--voted {
  color: #a8d4ff;
  background: rgba(100, 160, 220, 0.15);
}

.badge--hidden {
  color: #ffb0a0;
  background: rgba(228, 87, 77, 0.12);
}

.hash-row {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.25);
}

.hash-row-hover {
  opacity: 0.9;
}

.hash-label {
  display: block;
  font-size: 10px;
  color: $pitch-muted;
}

.hash-value {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  font-family: ui-monospace, monospace;
  color: $pitch-cyan;
  word-break: break-all;
}
</style>
