<template>
  <PitchShell layout="scroll" wide>
    <template #subnav>
      <view class="nav-bar">
        <view class="nav-back" hover-class="nav-back-hover" @click="goBack">
          <view class="nav-back-icon i-carbon-arrow-left" />
          <text class="nav-back-txt">项目</text>
        </view>
        <text class="nav-bar-title">捐赠排行榜</text>
      </view>
    </template>

    <view class="head">
      <text class="head-eyebrow">EQUITY FUND</text>
      <text class="head-title">捐赠股本池</text>
      <text class="head-desc">排行榜按捐赠金额从高到低排列；数据直接读链上捐赠账单。</text>
    </view>

    <view class="summary">
      <view class="summary-cell">
        <text class="summary-k">总捐赠</text>
        <text class="summary-v">{{ fmt(totalAmount) }}<text class="summary-u">USDT</text></text>
      </view>
      <view class="summary-cell">
        <text class="summary-k">捐赠笔数</text>
        <text class="summary-v">{{ list.length }}<text class="summary-u">笔</text></text>
      </view>
      <view class="summary-cell">
        <text class="summary-k">捐赠人数</text>
        <text class="summary-v">{{ donorRows.length }}<text class="summary-u">人</text></text>
      </view>
    </view>

    <view class="seg">
      <view class="seg-item" :class="{ 'seg-item--active': tab === 'donor' }" @click="tab = 'donor'">
        <text class="seg-txt">按人排行</text>
      </view>
      <view class="seg-item" :class="{ 'seg-item--active': tab === 'single' }" @click="tab = 'single'">
        <text class="seg-txt">按笔明细</text>
      </view>
    </view>

    <view v-if="loading" class="empty">
      <text class="empty-txt">读取链上账单中…</text>
    </view>

    <view v-else-if="tab === 'donor' && !donorRows.length" class="empty">
      <text class="empty-txt">还没有捐赠，来做第一位捐赠人。</text>
    </view>

    <view v-else-if="tab === 'donor'" class="rank-list">
      <view v-for="(row, index) in donorRows" :key="row.donor" class="rank-row">
        <view class="rank-index" :class="rankClass(index)">{{ index + 1 }}</view>
        <view class="rank-main">
          <view class="rank-top">
            <text class="rank-name">{{ shortAddress(row.donor) }}</text>
            <text class="rank-amount">{{ fmt(row.total) }}<text class="rank-unit">USDT</text></text>
          </view>
          <text v-if="row.note" class="rank-note">“{{ row.note }}”</text>
          <text class="rank-meta">{{ row.count }} 笔 · 最近 {{ formatTime(row.at) }}</text>
        </view>
      </view>
    </view>

    <view v-else-if="!list.length" class="empty">
      <text class="empty-txt">还没有捐赠记录。</text>
    </view>

    <view v-else class="rank-list">
      <view v-for="(item, index) in singleRows" :key="item.id" class="rank-row">
        <view class="rank-index" :class="rankClass(index)">{{ index + 1 }}</view>
        <view class="rank-main">
          <view class="rank-top">
            <text class="rank-name">{{ fmt(Number(item.amount)) }} USDT</text>
            <text class="rank-meta-inline">{{ shortAddress(item.donor) }}</text>
          </view>
          <text v-if="item.note" class="rank-note">“{{ item.note }}”</text>
          <text class="rank-meta">{{ formatTime(item.at) }}</text>
        </view>
      </view>
    </view>
  </PitchShell>
</template>

<script lang="ts" setup>
import PitchShell from '@/pages/pitch/components/PitchShell.vue'
import { loadEquityDonations, type EquityDonation } from '../composables/gccExchangeTrade'

definePage({
  excludeLoginPath: true,
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '捐赠排行榜',
    navigationBarBackgroundColor: '#05070b',
    backgroundColor: '#05070b',
  },
})

defineOptions({ name: 'GccDonationRank' })

const list = ref<EquityDonation[]>([])
const loading = ref(false)
const tab = ref<'donor' | 'single'>('donor')

const totalAmount = computed(() => list.value.reduce((sum, item) => sum + Number(item.amount || 0), 0))

const donorRows = computed(() => {
  const map = new Map<string, { donor: string, total: number, count: number, note: string, at: number }>()
  for (const item of list.value) {
    const key = item.donor || '匿名'
    const row = map.get(key) ?? { donor: key, total: 0, count: 0, note: '', at: 0 }
    row.total += Number(item.amount || 0)
    row.count += 1
    if (item.at >= row.at) {
      row.at = item.at
      row.note = item.note || row.note
    }
    map.set(key, row)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
})

const singleRows = computed(() => [...list.value].sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0)))

function fmt(value: number): string {
  if (!Number.isFinite(value))
    return '0'
  const fixed = Number(value.toFixed(2))
  return fixed.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function shortAddress(address: string): string {
  const text = String(address || '').trim()
  if (text.length <= 14)
    return text || '匿名'
  return `${text.slice(0, 6)}…${text.slice(-4)}`
}

function formatTime(at: number): string {
  if (!at)
    return '—'
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function rankClass(index: number): string {
  if (index === 0)
    return 'rank-index--gold'
  if (index === 1)
    return 'rank-index--silver'
  if (index === 2)
    return 'rank-index--bronze'
  return ''
}

function goBack(): void {
  uni.navigateBack({ delta: 1 })
}

async function load(): Promise<void> {
  loading.value = true
  try {
    list.value = await loadEquityDonations(300)
  }
  catch {
    list.value = []
  }
  finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.nav-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 10px;
}

.nav-back {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px 6px 8px;
  border-radius: 999px;
  border: 1px solid rgba(120, 180, 220, 0.18);
  background: rgba(255, 255, 255, 0.03);
}

.nav-back-hover {
  opacity: 0.85;
}

.nav-back-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-cyan;
}

.nav-back-txt {
  font-size: 12px;
  color: $pitch-muted;
}

.nav-bar-title {
  font-size: 13px;
  font-weight: 650;
  color: $pitch-ink;
}

.head {
  margin-bottom: 16px;
}

.head-eyebrow {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $pitch-faint;
}

.head-title {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
  color: $pitch-ink;
}

.head-desc {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.summary-cell {
  @include pitch-card;
  padding: 14px 16px;
}

.summary-k {
  display: block;
  font-size: 11px;
  color: $pitch-muted;
}

.summary-v {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
  color: $pitch-ink;
  @include pitch-num-font;
  word-break: break-all;
}

.summary-u {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: $pitch-faint;
}

.seg {
  display: inline-flex;
  gap: 6px;
  padding: 5px;
  margin-bottom: 14px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.12);
  background: rgba(10, 15, 22, 0.72);
}

.seg-item {
  min-width: 108px;
  padding: 8px 16px;
  border-radius: 9px;
  border: 1px solid transparent;
  text-align: center;
}

.seg-item--active {
  border-color: rgba(46, 230, 197, 0.35);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.18), rgba(46, 230, 197, 0.04));
}

.seg-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-muted;
}

.seg-item--active .seg-txt {
  color: $pitch-ink;
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rank-row {
  @include pitch-card;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
}

.rank-index {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  line-height: 28px;
  text-align: center;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  color: $pitch-muted;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(120, 180, 220, 0.14);
  @include pitch-num-font;
}

.rank-index--gold {
  color: #3a2d05;
  background: linear-gradient(135deg, #f6d97a, #d4b56a);
  border-color: rgba(212, 181, 106, 0.6);
}

.rank-index--silver {
  color: #2a2f36;
  background: linear-gradient(135deg, #e6ecf2, #b9c4cf);
  border-color: rgba(185, 196, 207, 0.6);
}

.rank-index--bronze {
  color: #33200f;
  background: linear-gradient(135deg, #e2b48c, #b98155);
  border-color: rgba(185, 129, 85, 0.6);
}

.rank-main {
  flex: 1;
  min-width: 0;
}

.rank-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.rank-name {
  font-size: 14px;
  font-weight: 650;
  color: $pitch-ink;
  font-variant-numeric: tabular-nums;
}

.rank-amount {
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 700;
  color: $pitch-cyan;
  @include pitch-num-font;
}

.rank-unit {
  margin-left: 3px;
  font-size: 10px;
  font-weight: 500;
  color: $pitch-faint;
}

.rank-meta-inline {
  flex-shrink: 0;
  font-size: 11px;
  color: $pitch-faint;
}

.rank-note {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.55;
  color: rgba(186, 208, 224, 0.94);
  word-break: break-all;
}

.rank-meta {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: $pitch-faint;
}

.empty {
  padding: 40px 16px;
  text-align: center;
}

.empty-txt {
  font-size: 13px;
  color: $pitch-muted;
}

@media (max-width: 560px) {
  .summary {
    grid-template-columns: 1fr;
  }

  .seg {
    display: flex;
  }

  .seg-item {
    flex: 1;
    min-width: 0;
  }
}
</style>
