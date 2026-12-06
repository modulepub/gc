<template>
  <view class="node-bar" :class="{ 'node-bar--menu': menu }">
    <view class="node-bar-head">
      <text class="node-kicker">RPC</text>
      <text class="node-title">查询节点</text>
    </view>
    <PitchSelect :options="nodeOptions" :value="pickerIndex" @change="onPickerChange">
      <view class="node-select" hover-class="node-select-hover">
        <view class="node-select-main">
          <text class="node-select-label">{{ currentLabel }}</text>
          <text class="node-select-host">{{ effectiveHost }}</text>
        </view>
        <view class="node-select-caret i-carbon-chevron-down" />
      </view>
    </PitchSelect>

    <view v-if="showCustomField" class="node-custom">
      <input
        v-model="customFullHost"
        class="node-input"
        placeholder="https://api.trongrid.io"
        confirm-type="done"
        @confirm="onApplyCustom"
      >
      <view class="node-apply" hover-class="node-apply-hover" @click="onApplyCustom">
        <text class="node-apply-txt">确定</text>
      </view>
    </view>

    <text v-if="!menu" class="node-foot">可选网络来自当前环境配置。切换后使用该网络自己的合约地址；链上交易仍用 TronLink 签名。</text>
  </view>
</template>

<script lang="ts" setup>
import { buildTronNodePresets, normalizeFullHost } from '../constants/tronNodes'
import { getEffectiveTronFullHost, useTronNode } from '../composables/useTronNode'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'

defineOptions({ name: 'GccTronNodePicker' })

withDefaults(defineProps<{ menu?: boolean }>(), {
  menu: false,
})

const emit = defineEmits<{ changed: [] }>()

const {
  effectiveHost,
  customFullHost,
  applyPreset,
  applyCustomInput,
  resetToProjectDefault,
} = useTronNode()

const presets = computed(() => buildTronNodePresets())
const showCustomField = ref(false)

const nodeOptions = computed(() => presets.value.map(p => ({ label: p.label, hint: p.fullHost })))

const pickerItems = computed(() => presets.value.map(p => ({ kind: 'preset' as const, preset: p })))

const pickerIndex = computed(() => {
  const host = effectiveHost.value
  const idx = presets.value.findIndex(p => p.fullHost === host)
  return idx >= 0 ? idx : 0
})

const currentLabel = computed(() => {
  const host = effectiveHost.value
  const hit = presets.value.find(p => p.fullHost === host)
  if (hit)
    return hit.label
  if (showCustomField.value || pickerIndex.value === presets.value.length)
    return '自定义节点'
  return '当前节点'
})

function syncCustomVisibility(): void {
  const host = getEffectiveTronFullHost()
  const inPreset = presets.value.some(p => p.fullHost === host)
  showCustomField.value = !inPreset
  if (!customFullHost.value.trim() && !inPreset)
    customFullHost.value = host
}

onMounted(syncCustomVisibility)
watch(effectiveHost, syncCustomVisibility)

function onPickerChange(e: { detail: { value: string | number } }): void {
  const idx = Number(e.detail.value)
  const item = pickerItems.value[idx]
  if (!item)
    return
  if (item.kind === 'preset' && item.preset) {
    showCustomField.value = false
    applyPreset(item.preset)
    emit('changed')
    return
  }
  showCustomField.value = true
  if (!customFullHost.value.trim())
    customFullHost.value = effectiveHost.value
}

function onApplyCustom(): void {
  const h = normalizeFullHost(customFullHost.value)
  if (!h) {
    uni.showToast({ title: '请输入节点 URL', icon: 'none' })
    return
  }
  applyCustomInput()
  emit('changed')
}

function onResetIfNeeded(): void {
  resetToProjectDefault()
  showCustomField.value = false
  emit('changed')
}

defineExpose({ onResetIfNeeded })
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.node-bar {
  @include pitch-card;
  padding: 14px 16px;
  margin-bottom: 14px;
}

.node-bar--menu {
  margin-bottom: 4px;
  padding: 8px 8px 10px;
  background: transparent;
  border: none;
  box-shadow: none;
}

.node-bar--menu .node-title {
  font-size: 12px;
}

.node-bar--menu .node-select {
  padding: 8px 10px;
}

.node-bar-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}

.node-kicker {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: $pitch-cyan;
  opacity: 0.85;
}

.node-title {
  font-size: 15px;
  font-weight: 650;
  color: $pitch-ink;
}

.node-select {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.16);
  background: rgba(0, 0, 0, 0.28);
}

.node-select-hover {
  border-color: rgba(46, 230, 197, 0.35);
}

.node-select-main {
  flex: 1;
  min-width: 0;
}

.node-select-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: $pitch-ink;
}

.node-select-host {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  font-family: ui-monospace, monospace;
  color: $pitch-muted;
  word-break: break-all;
  line-height: 1.35;
}

.node-select-caret {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  font-size: 18px;
  color: $pitch-faint;
}

.node-custom {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  align-items: stretch;
}

.node-input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 12px;
  font-size: 12px;
  color: $pitch-ink;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.14);
}

.node-apply {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 16px;
  border-radius: 10px;
  background: rgba(46, 230, 197, 0.14);
  border: 1px solid rgba(46, 230, 197, 0.32);
}

.node-apply-hover {
  opacity: 0.9;
}

.node-apply-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-cyan;
}

.node-foot {
  display: block;
  margin-top: 10px;
  font-size: 11px;
  color: $pitch-faint;
  line-height: 1.45;
}
</style>
