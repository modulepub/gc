<template>
  <view class="headline">
    <view class="headline-top">
      <text class="headline-kicker">当前公司</text>
      <text class="headline-hint">{{ options.length ? `${options.length} 个在册` : '未登记' }}</text>
    </view>
    <PitchSelect :options="labels" :value="pickerIndex" :disabled="!options.length" @change="onPick">
      <view class="headline-pick" :class="{ 'headline-pick--empty': !options.length }" hover-class="headline-pick-hover">
        <text class="headline-pick-label">{{ currentLabel }}</text>
        <view v-if="options.length" class="headline-caret i-carbon-chevron-down" />
      </view>
    </PitchSelect>
    <view v-if="metrics.length" class="headline-metrics">
      <view v-for="item in metrics" :key="item.label" class="headline-metric">
        <text class="headline-k">{{ item.label }}</text>
        <text class="headline-v">
          {{ item.value }}<text v-if="item.unit" class="headline-u">{{ item.unit }}</text>
        </text>
      </view>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'

defineOptions({ name: 'GccCompanyHeadline' })

const props = defineProps<{
  options: { address: string }[]
  selected: string
  emptyLabel: string
  metrics: { label: string, value: string, unit: string }[]
  /** 当前公司的链上固定名称（部署时写入合约，不可改） */
  name?: string
}>()

const emit = defineEmits<{
  select: [address: string]
}>()

const labels = computed(() => props.options.map(item => companyLabel(item.address)))

const pickerIndex = computed(() => {
  const index = props.options.findIndex(item => item.address === props.selected)
  return index >= 0 ? index : 0
})

const currentLabel = computed(() => {
  if (!props.options.length)
    return props.emptyLabel
  return companyLabel(props.options[pickerIndex.value]?.address || '')
})

function companyLabel(address: string): string {
  const fixed = String(props.name || '').trim()
  if (fixed && (address === props.selected || props.options.length === 1))
    return fixed
  if (address.length > 12)
    return `${address.slice(0, 6)}…${address.slice(-4)}`
  return address || props.emptyLabel
}

function onPick(event: { detail: { value: string | number } }): void {
  const item = props.options[Number(event.detail.value)]
  if (item)
    emit('select', item.address)
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.headline-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.headline-kicker {
  font-size: 11px;
  font-weight: 650;
  color: $pitch-faint;
  letter-spacing: 0.04em;
}

.headline-hint {
  font-size: 11px;
  color: $pitch-faint;
}

.headline-pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(46, 230, 197, 0.22);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.1), rgba(46, 230, 197, 0.02));
  transition: border-color 0.2s ease;
}

.headline-pick--empty {
  border-color: rgba(120, 180, 220, 0.18);
  background: rgba(255, 255, 255, 0.02);
}

.headline-pick-hover {
  border-color: rgba(46, 230, 197, 0.45);
}

.headline-pick-label {
  min-width: 0;
  font-size: 16px;
  font-weight: 650;
  line-height: 1.4;
  color: $pitch-ink;
  word-break: break-all;
}

.headline-caret {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-cyan;
}

.headline-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.headline-metric {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid $pitch-line;
  background: rgba(0, 0, 0, 0.22);
}

.headline-k {
  display: block;
  font-size: 11px;
  color: $pitch-muted;
}

.headline-v {
  display: block;
  margin-top: 6px;
  font-size: 20px;
  font-weight: 700;
  color: $pitch-ink;
  @include pitch-num-font;
  word-break: break-all;
}

.headline-u {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: $pitch-faint;
}
</style>
