<template>
  <PitchFormModal
    :model-value="modelValue"
    :title="selected ? '财务报表详情' : '历史分红'"
    :subtitle="selected ? selected.period || selected.title : '财务报表与资金走向'"
    wide
    @update:model-value="onVisible"
  >
    <view v-if="selected" class="bill-detail">
      <view class="bill-back" hover-class="bill-row-hover" @click="selectedId = ''">
        <view class="bill-back-icon i-carbon-arrow-left" />
        <text class="bill-back-txt">返回财务报表</text>
      </view>

      <view class="bill-rows">
        <view class="bill-row">
          <text class="bill-k">来源项目</text>
          <text class="bill-v">{{ selected.projectName || '公共来源' }}</text>
        </view>
        <view class="bill-row">
          <text class="bill-k">金额</text>
          <text class="bill-v bill-v--num">{{ selected.amount }}<text class="bill-unit">USDT</text></text>
        </view>
        <view class="bill-row">
          <text class="bill-k">结算方式</text>
          <text class="bill-v">{{ selected.native ? '本地结算（不从钱包扣 USDT）' : '线上 USDT 结算' }}</text>
        </view>
        <view class="bill-row">
          <text class="bill-k">状态</text>
          <text class="bill-v">{{ selected.status || '—' }}</text>
        </view>
        <view v-if="recordedAt" class="bill-row">
          <text class="bill-k">记账时间</text>
          <text class="bill-v">{{ recordedAt }}</text>
        </view>
      </view>

      <view class="bill-block">
        <text class="bill-block-title">资金走向</text>
        <view class="bill-row">
          <text class="bill-k">股本池（1/3）</text>
          <text class="bill-v bill-v--num">{{ detailFlow.equityPool }}<text class="bill-unit">USDT</text></text>
        </view>
        <text class="bill-block-hint">
          {{ selected.native ? '这三分之一先记入股本池并抬价，随后退出池、记成一笔已领取完成的特殊借出。' : '这三分之一留在股本池里，股本池丰盈时抬升 GC 净值，不发给个人。' }}
        </text>
        <view class="bill-row">
          <text class="bill-k">{{ selected.native ? '本地结算（2/3）' : '持有人分红（2/3）' }}</text>
          <text class="bill-v bill-v--num">{{ detailFlow.holders }}<text class="bill-unit">USDT</text></text>
        </view>
        <text class="bill-block-hint">
          {{ selected.native ? '这三分之二进本地结算账户，服务公司线下付等值现金，持有人自己点确认，合约不记录。' : '这三分之二按质押票权记入在线分红，由持有人领取。' }}
        </text>
      </view>

      <view class="bill-block">
        <text class="bill-block-title">明细（{{ selected.days.length }} 天）</text>
        <view v-if="selected.days.length" class="bill-days">
          <view v-for="day in selected.days" :key="day.date" class="bill-day">
            <text class="bill-day-k">{{ day.date }}</text>
            <text class="bill-day-v">{{ day.amount }}<text class="bill-unit">USDT</text></text>
          </view>
        </view>
        <text v-else class="bill-empty">这笔账单没有按日明细，备注：{{ selected.summary || '—' }}</text>
      </view>

      <text class="bill-note">财务报表暂存在本机浏览器，换设备或清缓存后看不到；链上只记可领取余额。</text>
    </view>

    <view v-else>
      <view class="bill-block">
        <text class="bill-block-title">资金走向</text>
        <view class="bill-row">
          <text class="bill-k">账单合计</text>
          <text class="bill-v bill-v--num">{{ flow.total }}<text class="bill-unit">USDT</text></text>
        </view>
        <view class="bill-row">
          <text class="bill-k">进入股本池（1/3）</text>
          <text class="bill-v bill-v--num">{{ flow.equityPool }}<text class="bill-unit">USDT</text></text>
        </view>
        <view class="bill-row">
          <text class="bill-k">分给持有人（2/3）</text>
          <text class="bill-v bill-v--num">{{ flow.holders }}<text class="bill-unit">USDT</text></text>
        </view>
        <view class="bill-row bill-row--sub">
          <text class="bill-k">其中线上 {{ flow.onlineTotal }} USDT</text>
          <text class="bill-v">池 {{ flow.onlineEquityPool }} · 分红 {{ flow.onlineHolders }}</text>
        </view>
        <view class="bill-row bill-row--sub">
          <text class="bill-k">其中本地结算 {{ flow.nativeTotal }} USDT</text>
          <text class="bill-v">特殊借出 {{ flow.nativeEquityPool }} · 本地结算 {{ flow.nativeHolders }}</text>
        </view>
        <text class="bill-block-hint">点金额可见每日明细。链上累计历史分红 {{ chainTotal || '—' }} USDT。</text>
      </view>

      <view class="bill-block">
        <view class="bill-list-head">
          <text class="bill-block-title">财务报表</text>
          <view class="bill-reload" :class="{ 'bill-reload--busy': loading }" @click="reload">
            <view class="bill-reload-icon i-carbon-renew" />
          </view>
        </view>
        <view v-if="statements.length" class="bill-rows">
          <view
            v-for="item in statements"
            :key="item.id"
            class="bill-item"
            hover-class="bill-row-hover"
            @click="selectedId = item.id"
          >
            <view class="bill-item-main">
              <text class="bill-item-title">{{ item.period || item.title }}</text>
              <text class="bill-item-meta">{{ item.projectName || '公共来源' }} · {{ item.status || '—' }}</text>
            </view>
            <text class="bill-item-amount">{{ item.amount }}<text class="bill-unit">USDT</text></text>
            <view class="bill-item-arrow i-carbon-arrow-right" />
          </view>
        </view>
        <text v-else class="bill-empty">{{ loading ? '正在读财务报表…' : '还没有财务报表。服务公司上传后会出现在这里。' }}</text>
      </view>

      <text class="bill-note">财务报表暂存在本机浏览器，换设备或清缓存后看不到；链上只记可领取余额。</text>
    </view>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import type { DividendStatement } from '../composables/dividendStatements'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import { dividendFlow, loadDividendStatements } from '../composables/dividendStatements'

defineOptions({ name: 'GccDividendStatementsModal' })

defineProps<{
  /** 链上累计历史分红，只在列表页做一句对照 */
  chainTotal?: string
}>()

const model = defineModel<boolean>({ default: false })

const statements = ref<DividendStatement[]>([])
const loading = ref(false)
const selectedId = ref('')

const selected = computed(() => statements.value.find(item => item.id === selectedId.value) || null)
const flow = computed(() => dividendFlow(statements.value))
const detailFlow = computed(() => dividendFlow(selected.value ? [selected.value] : []))

/** 账单 id 是上传时的毫秒时间戳；老数据不是就留空，不硬猜 */
const recordedAt = computed(() => {
  const id = selected.value?.id || ''
  if (!/^\d{13}$/.test(id))
    return ''
  const date = new Date(Number(id))
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
})

async function reload(): Promise<void> {
  if (loading.value)
    return
  loading.value = true
  try {
    statements.value = await loadDividendStatements('')
  }
  finally {
    loading.value = false
  }
}

function onVisible(next: boolean): void {
  model.value = next
}

watch(model, (open) => {
  if (!open)
    return
  selectedId.value = ''
  void reload()
})
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.bill-block {
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(120, 180, 220, 0.12);
  background: rgba(0, 0, 0, 0.22);
  margin-bottom: 12px;
}

.bill-block-title {
  display: block;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.02em;
  color: $pitch-ink;
  margin-bottom: 8px;
}

.bill-block-hint {
  display: block;
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: $pitch-faint;
}

.bill-rows {
  display: flex;
  flex-direction: column;
}

.bill-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.07);
}

.bill-row:first-child {
  border-top: none;
  padding-top: 0;
}

.bill-row--sub {
  padding-left: 10px;
}

.bill-k {
  flex-shrink: 0;
  font-size: 12px;
  color: $pitch-muted;
  line-height: 1.5;
}

.bill-v {
  flex: 1;
  min-width: 0;
  text-align: right;
  font-size: 12px;
  color: $pitch-ink;
  line-height: 1.5;
  word-break: break-all;
}

.bill-v--num {
  @include pitch-num-font;
  font-size: 14px;
  font-weight: 650;
}

.bill-unit {
  margin-left: 4px;
  font-size: 10px;
  font-weight: 500;
  color: $pitch-muted;
}

.bill-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.bill-reload {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  opacity: 0.6;
}

.bill-reload--busy .bill-reload-icon {
  animation: bill-spin 0.9s linear infinite;
}

.bill-reload-icon {
  width: 15px;
  height: 15px;
  font-size: 15px;
  color: $pitch-muted;
}

.bill-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-top: 1px solid rgba(120, 180, 220, 0.07);
}

.bill-item:first-child {
  border-top: none;
}

.bill-item-main {
  flex: 1;
  min-width: 0;
}

.bill-item-title {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
}

.bill-item-meta {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: $pitch-faint;
}

.bill-item-amount {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 650;
  @include pitch-num-font;
  color: $pitch-cyan;
}

.bill-item-arrow {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  font-size: 12px;
  color: $pitch-faint;
}

.bill-row-hover {
  background: rgba(46, 230, 197, 0.06);
}

.bill-empty {
  display: block;
  padding: 10px 0;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-faint;
}

.bill-back {
  display: flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  padding: 4px 8px 4px 0;
  margin-bottom: 8px;
}

.bill-back-icon {
  width: 13px;
  height: 13px;
  font-size: 13px;
  color: $pitch-cyan;
}

.bill-back-txt {
  font-size: 12px;
  color: $pitch-cyan;
}

.bill-days {
  display: flex;
  flex-direction: column;
}

.bill-day {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.06);
}

.bill-day:first-child {
  border-top: none;
}

.bill-day-k {
  font-size: 12px;
  color: $pitch-muted;
}

.bill-day-v {
  font-size: 12px;
  font-weight: 600;
  @include pitch-num-font;
  color: $pitch-ink;
}

.bill-note {
  display: block;
  font-size: 11px;
  line-height: 1.6;
  color: $pitch-faint;
}

@keyframes bill-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
