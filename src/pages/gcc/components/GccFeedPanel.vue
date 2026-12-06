<template>
  <view class="feed-panel">
    <view class="feed-channels">
      <view
        v-for="ch in FEED_CHANNEL_NAV"
        :key="ch.key"
        class="feed-ch"
        :class="{ 'feed-ch--active': channel === ch.key }"
        hover-class="feed-ch-hover"
        @click="emit('update:channel', ch.key)"
      >
        <text class="feed-ch-txt">{{ ch.label }}</text>
      </view>
    </view>

    <view class="kyc-banner">
      <text class="kyc-banner-txt">{{ GOVERNANCE_PUBLISH_REQUIRED_HINT }}</text>
      <text class="kyc-banner-sub">人类决议含固定类型与自定义类型；列表按各类型下条目数量排序。</text>
    </view>

    <scroll-view v-if="typeRank.length" scroll-x class="type-rail" :show-scrollbar="false">
      <view class="type-rail-inner">
        <view
          class="type-chip"
          :class="{ 'type-chip--active': selectedTypeCode === null }"
          @click="selectedTypeCode = null"
        >
          <text class="type-chip-txt">全部 {{ totalVisibleCount }}</text>
        </view>
        <view
          v-for="row in typeRank"
          :key="row.typeCode"
          class="type-chip"
          :class="{ 'type-chip--active': selectedTypeCode === row.typeCode }"
          @click="selectedTypeCode = row.typeCode"
        >
          <text class="type-chip-txt">{{ row.label }} · {{ row.count }}</text>
        </view>
      </view>
    </scroll-view>

    <GccCommunityFeed
      embedded
      :items="displayItems"
      :empty-label="emptyLabel"
    />
  </view>
</template>

<script lang="ts" setup>
import GccCommunityFeed from './GccCommunityFeed.vue'
import type { CommunityFeedItem } from './GccCommunityFeed.vue'
import { FEED_CHANNEL_NAV, type FeedChannelKey } from '../constants/hub'
import { GOVERNANCE_PUBLISH_REQUIRED_HINT } from '../constants/governance'
import { useFeedTypeCatalog } from '../composables/useFeedTypeCatalog'

defineOptions({ name: 'GccFeedPanel' })

const props = defineProps<{
  channel: FeedChannelKey
  items: CommunityFeedItem[]
}>()

const emit = defineEmits<{ 'update:channel': [FeedChannelKey] }>()

const { rankFeedTypes, filterItemsForFeed } = useFeedTypeCatalog()
const selectedTypeCode = ref<number | null>(null)

watch(() => props.channel, () => {
  selectedTypeCode.value = null
})

const channelItems = computed(() =>
  props.items.filter(i => i.channel === props.channel),
)

const typeRank = computed(() => rankFeedTypes(channelItems.value))

const totalVisibleCount = computed(() =>
  filterItemsForFeed(props.items, props.channel, null).length,
)

const displayItems = computed(() =>
  filterItemsForFeed(props.items, props.channel, selectedTypeCode.value),
)

const emptyLabel = computed(() => {
  if (selectedTypeCode.value != null) {
    const row = typeRank.value.find(r => r.typeCode === selectedTypeCode.value)
    return row ? `「${row.label}」下暂无动态` : '暂无动态'
  }
  return props.channel === 'company' ? '暂无公司频道人类决议' : '暂无用户频道人类决议'
})
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.feed-panel {
  @include pitch-body-font;
}

.feed-channels {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.feed-ch {
  flex: 1;
  text-align: center;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.18);
  background: rgba(255, 255, 255, 0.03);
}

.feed-ch--active {
  border-color: rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.1);
}

.feed-ch-hover {
  opacity: 0.9;
}

.feed-ch-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-muted;
}

.feed-ch--active .feed-ch-txt {
  color: $pitch-cyan;
}

.kyc-banner {
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.12);
  background: rgba(0, 0, 0, 0.22);
}

.kyc-banner-txt {
  font-size: 12px;
  color: $pitch-muted;
  line-height: 1.55;
  display: block;
}

.kyc-banner-sub {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: rgba(122, 155, 181, 0.95);
  line-height: 1.45;
}

.type-rail {
  margin-bottom: 14px;
  white-space: nowrap;
}

.type-rail-inner {
  display: inline-flex;
  gap: 8px;
  padding-bottom: 2px;
}

.type-chip {
  display: inline-flex;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(255, 255, 255, 0.04);
}

.type-chip--active {
  border-color: rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.type-chip-txt {
  font-size: 12px;
  font-weight: 600;
  color: $pitch-muted;
}

.type-chip--active .type-chip-txt {
  color: $pitch-cyan;
}
</style>
