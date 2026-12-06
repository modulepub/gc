<template>
  <view class="pitch-select" :class="{ 'is-open': open, 'is-fluid': fluid, 'is-disabled': disabled }">
    <view :id="triggerId" class="pitch-select-trigger" @click.stop="toggle">
      <slot />
    </view>
    <!-- #ifdef H5 -->
    <Teleport to="body">
    <!-- #endif -->
      <view v-if="open" class="pitch-select-mask" @click.stop="close" />
      <view v-if="open" class="pitch-select-menu" :style="menuStyle" @click.stop>
        <view
          v-for="(item, index) in items"
          :key="index"
          class="pitch-select-item"
          :class="{ 'is-active': index === value }"
          @click="choose(index)"
        >
          <view class="pitch-select-copy">
            <text class="pitch-select-label">{{ item.label }}</text>
            <text v-if="item.hint" class="pitch-select-hint">{{ item.hint }}</text>
          </view>
          <view v-if="index === value" class="pitch-select-check i-carbon-checkmark" />
        </view>
      </view>
    <!-- #ifdef H5 -->
    </Teleport>
    <!-- #endif -->
  </view>
</template>

<script lang="ts" setup>
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

defineOptions({ name: 'PitchSelect' })

const props = withDefaults(defineProps<{
  options: Array<string | { label: string, hint?: string }>
  value?: number
  disabled?: boolean
  /** 触发器占满父级。行内小下拉（如日历明细）传 false */
  fluid?: boolean
}>(), {
  value: 0,
  disabled: false,
  fluid: true,
})

const emit = defineEmits<{
  change: [event: { detail: { value: number } }]
}>()

interface MenuBox {
  left: number
  top: number
  width: number
  bottom: number
}

const selectBus: { close: (() => void) | null } = ((globalThis as any).__pitchSelectBus ??= { close: null })

const open = ref(false)
const menuStyle = ref<Record<string, string>>({})
const triggerId = `pitch-select-${Math.random().toString(36).slice(2, 8)}`
const instance = getCurrentInstance()

const items = computed(() => props.options.map((option) => {
  if (typeof option === 'string')
    return { label: option, hint: '' }
  return { label: option.label, hint: option.hint || '' }
}))

let detachViewport: (() => void) | null = null

function close(): void {
  open.value = false
  if (selectBus.close === close)
    selectBus.close = null
}

function choose(index: number): void {
  emit('change', { detail: { value: index } })
  close()
}

function viewport(): { width: number, height: number } {
  if (typeof window !== 'undefined')
    return { width: window.innerWidth, height: window.innerHeight }
  const info = uni.getSystemInfoSync()
  return { width: info.windowWidth, height: info.windowHeight }
}

function place(box: MenuBox): void {
  const edge = 12
  const gap = 8
  const view = viewport()
  const width = Math.min(Math.max(box.width, 220), view.width - edge * 2)
  let left = box.left
  if (left + width > view.width - edge)
    left = Math.max(edge, view.width - edge - width)
  const estimated = Math.min(320, items.value.length * 56 + 16)
  const spaceBelow = view.height - box.bottom
  const openUp = spaceBelow < Math.min(estimated, 160) && box.top > spaceBelow
  const top = openUp
    ? Math.max(edge, box.top - gap - estimated)
    : box.bottom + gap
  const maxHeight = Math.max(120, openUp ? box.top - gap - edge : view.height - top - edge)
  menuStyle.value = {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    maxHeight: `${Math.min(320, maxHeight)}px`,
  }
}

function measure(done: (box: MenuBox) => void): void {
  uni.createSelectorQuery()
    .in(instance?.proxy as any)
    .select(`#${triggerId}`)
    .boundingClientRect((rect) => {
      const box = (Array.isArray(rect) ? rect[0] : rect) as MenuBox | null
      if (box && box.width)
        done(box)
    })
    .exec()
}

function reposition(): void {
  if (!open.value)
    return
  measure(place)
}

function toggle(): void {
  if (props.disabled || !items.value.length)
    return
  if (open.value) {
    close()
    return
  }
  measure((box) => {
    place(box)
    selectBus.close?.()
    selectBus.close = close
    open.value = true
    nextTick(reposition)
  })
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape')
    close()
}

function onScroll(event: Event): void {
  const target = event.target
  if (target instanceof Element && target.closest('.pitch-select-menu'))
    return
  close()
}

onMounted(() => {
  if (typeof window === 'undefined')
    return
  window.addEventListener('resize', reposition)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('keydown', onKey)
  detachViewport = () => {
    window.removeEventListener('resize', reposition)
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('keydown', onKey)
  }
})

onBeforeUnmount(() => {
  detachViewport?.()
  close()
})
</script>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-select {
  position: relative;
  min-width: 0;
}

.pitch-select.is-fluid {
  display: block;
  width: 100%;
}

.pitch-select.is-disabled {
  cursor: default;
}

.pitch-select-trigger {
  min-width: 0;
  cursor: pointer;
}

.pitch-select.is-fluid .pitch-select-trigger :deep(> *) {
  width: 100%;
  box-sizing: border-box;
}

.pitch-select.is-open :deep(.headline-caret),
.pitch-select.is-open :deep(.node-select-caret) {
  transform: rotate(180deg);
}

.pitch-select :deep(.headline-caret),
.pitch-select :deep(.node-select-caret) {
  transition: transform 0.18s ease;
}

.pitch-select-mask {
  position: fixed;
  inset: 0;
  z-index: 2600;
  background: transparent;
}

.pitch-select-menu {
  position: fixed;
  z-index: 2610;
  box-sizing: border-box;
  overflow: auto;
  padding: 6px;
  border-radius: 14px;
  background: linear-gradient(165deg, rgba(18, 24, 33, 0.98), rgba(8, 12, 18, 0.98));
  border: 1px solid rgba(46, 230, 197, 0.28);
  box-shadow:
    0 18px 48px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(46, 230, 197, 0.05) inset;
  backdrop-filter: blur(16px);
}

.pitch-select-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
}

.pitch-select-item:hover,
.pitch-select-item:active {
  background: rgba(46, 230, 197, 0.08);
}

.pitch-select-item.is-active {
  background: rgba(46, 230, 197, 0.14);
}

.pitch-select-copy {
  flex: 1;
  min-width: 0;
}

.pitch-select-label {
  display: block;
  font-size: 14px;
  font-weight: 620;
  line-height: 1.4;
  color: $pitch-ink;
  word-break: break-all;
}

.pitch-select-item.is-active .pitch-select-label {
  color: $pitch-cyan;
}

.pitch-select-hint {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  line-height: 1.35;
  color: $pitch-muted;
  word-break: break-all;
}

.pitch-select-check {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-cyan;
}
</style>
