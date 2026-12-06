<template>
  <PitchFormModal
    :model-value="modelValue"
    title="分红收支明细"
    @update:model-value="onVisible"
  >
    <view class="rec-summary">
      <text class="rec-summary-k">未提现合计</text>
      <text class="rec-summary-v">{{ unsettled }}<text class="rec-summary-u">USDT</text></text>
      <text class="rec-summary-note">在线待提现 {{ pending }} · 本地未确认 {{ localUnconfirmed }}</text>
    </view>

    <view v-if="rows.length" class="rec-list">
      <view v-for="row in rows" :key="row.id" class="rec-row">
        <view class="rec-main">
          <view class="rec-title-row">
            <text class="rec-type" :class="row.native ? 'rec-type--local' : 'rec-type--online'">
              {{ row.native ? '本地' : '在线' }}
            </text>
            <text class="rec-title">{{ row.title }}</text>
          </view>
          <text class="rec-sub">{{ row.period }} · {{ row.status }}</text>
          <text v-if="row.native" class="rec-sub">
            本地分红 {{ row.share }} · 特殊借出 {{ row.borrow }} 已领取完成（本地结算） · 来源 {{ row.source }}
          </text>
          <text v-else class="rec-sub">分红池 {{ row.pool }} USDT · 来源 {{ row.source }}</text>
          <view v-if="row.days.length" class="rec-days">
            <text v-for="day in row.days" :key="day.date" class="rec-day">{{ day.date.slice(5) }} {{ day.amount }}</text>
          </view>
          <text v-else class="rec-sub">{{ row.summary }}</text>
        </view>
        <text class="rec-amt">+{{ row.amount }}<text class="rec-amt-unit">USDT</text></text>
      </view>
    </view>
    <text v-else class="rec-empty">还没有分红记录。服务公司上传财务报表后，每一笔的期间、类型和金额会列在这里。</text>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import type { DividendStatement } from '../composables/dividendStatements'
import { computed } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import { nativeDividendShare, nativeEquityBorrow } from '../composables/dividendStatements'

defineOptions({ name: 'GccDividendRecordsModal' })

const props = withDefaults(defineProps<{
  modelValue: boolean
  statements?: DividendStatement[]
  unsettled?: string
  pending?: string
  localUnconfirmed?: string
}>(), {
  statements: () => [],
  unsettled: '—',
  pending: '—',
  localUnconfirmed: '—',
})

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const rows = computed(() => props.statements.map(item => ({
  id: item.id,
  title: item.title,
  period: item.period,
  status: item.status,
  native: item.native === true,
  amount: item.amount,
  share: item.native ? nativeDividendShare(item.amount) : '',
  borrow: item.native ? nativeEquityBorrow(item.amount) : '',
  pool: item.pool,
  source: item.projectName || '公共',
  summary: item.summary,
  days: item.days,
})))

function onVisible(value: boolean): void {
  emit('update:modelValue', value)
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.rec-summary {
  padding: 12px;
  margin-bottom: 8px;
  border-radius: 12px;
  border: 1px solid rgba(46, 230, 197, 0.22);
  background: rgba(46, 230, 197, 0.06);
}

.rec-summary-k {
  display: block;
  font-size: 11px;
  color: $pitch-muted;
}

.rec-summary-v {
  display: block;
  margin-top: 4px;
  font-size: 20px;
  font-weight: 700;
  @include pitch-num-font;
  color: $pitch-ink;
  word-break: break-all;
}

.rec-summary-u {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: $pitch-muted;
}

.rec-summary-note {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.5;
  color: $pitch-cyan;
}

.rec-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
}

.rec-main {
  min-width: 0;
  flex: 1;
}

.rec-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.rec-type {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 650;
  line-height: 16px;
}

.rec-type--online {
  color: $pitch-cyan;
  border: 1px solid rgba(46, 230, 197, 0.4);
  background: rgba(46, 230, 197, 0.1);
}

.rec-type--local {
  color: $pitch-gold;
  border: 1px solid rgba(245, 165, 36, 0.4);
  background: rgba(245, 165, 36, 0.1);
}

.rec-title {
  min-width: 0;
  font-size: 13px;
  font-weight: 650;
  color: $pitch-ink;
}

.rec-sub {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: $pitch-muted;
}

.rec-amt {
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 650;
  @include pitch-num-font;
  color: $pitch-cyan;
  white-space: nowrap;
}

.rec-amt-unit {
  margin-left: 3px;
  font-size: 10px;
  font-weight: 500;
  color: $pitch-muted;
}

.rec-days {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.rec-day {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 11px;
  color: rgba(232, 244, 255, 0.86);
  background: rgba(46, 230, 197, 0.08);
}

.rec-empty {
  display: block;
  margin-top: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}
</style>
