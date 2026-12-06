<script lang="ts" setup>
defineOptions({ name: 'PitchFormModal' })

const props = withDefaults(defineProps<{
  modelValue: boolean
  title: string
  subtitle?: string
  closeOnMask?: boolean
  /** 打开后铺满整个视口 */
  fullscreen?: boolean
  /** 只在手机宽度下铺满整个视口，桌面端保持合适宽度 */
  fullscreenOnMobile?: boolean
  /** 桌面端加宽，给日历用 */
  wide?: boolean
  /** 返回 false 时不关闭 */
  beforeClose?: () => boolean | Promise<boolean>
}>(), {
  closeOnMask: true,
  fullscreen: false,
  fullscreenOnMobile: false,
  wide: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  close: []
}>()

async function close(): Promise<void> {
  if (props.beforeClose) {
    const allowed = await props.beforeClose()
    if (!allowed)
      return
  }
  emit('update:modelValue', false)
  emit('close')
}

function onMaskClick(): void {
  if (props.closeOnMask)
    close()
}
</script>

<template>
  <!-- #ifdef H5 -->
  <Teleport to="body">
  <!-- #endif -->
    <view
      v-if="modelValue"
      class="pitch-form-modal-mask"
      :class="{ 'is-fullscreen': fullscreen, 'is-fullscreen-mobile': fullscreenOnMobile, 'is-wide': wide }"
      @click="onMaskClick"
    >
      <view class="pitch-form-modal" @click.stop>
        <view class="pitch-form-modal-head">
          <view class="pitch-form-modal-title-wrap">
            <text class="pitch-form-modal-title">{{ title }}</text>
            <text v-if="subtitle" class="pitch-form-modal-sub">{{ subtitle }}</text>
          </view>
          <view
            class="pitch-form-modal-close"
            hover-class="pitch-form-modal-close-hover"
            @click="close"
          >
            <text class="pitch-form-modal-close-txt">×</text>
          </view>
        </view>

        <scroll-view scroll-y class="pitch-form-modal-body" :show-scrollbar="false">
          <slot />
        </scroll-view>

        <view v-if="$slots.footer" class="pitch-form-modal-foot">
          <slot name="footer" />
        </view>
      </view>
    </view>
  <!-- #ifdef H5 -->
  </Teleport>
  <!-- #endif -->
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-form-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: row !important;
  justify-content: center;
  align-items: center;
  padding: calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: rgba(2, 6, 12, 0.72);
}

.pitch-form-modal {
  width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column !important;
  box-sizing: border-box;
  background: linear-gradient(180deg, rgba(14, 22, 32, 0.98), rgba(7, 11, 16, 0.98));
  border: 1px solid rgba(120, 180, 220, 0.18);
  animation: pitch-form-modal-in 0.2s ease;
}

@media (max-width: 767px) {
  .pitch-form-modal-mask.is-fullscreen {
    padding: 0;
    align-items: stretch;
    z-index: 2100;
  }

  .pitch-form-modal-mask.is-fullscreen .pitch-form-modal {
    width: 100%;
    height: 100%;
    max-height: 100%;
    border-radius: 0;
    border: none;
  }

  .pitch-form-modal-mask.is-fullscreen .pitch-form-modal-head {
    padding-top: calc(16px + env(safe-area-inset-top));
  }

  .pitch-form-modal {
    height: 100%;
    border-radius: 0;
  }
}

@media (min-width: 768px) {
  .pitch-form-modal {
    width: min(480px, 100%);
    max-height: min(720px, 100%);
    border-radius: 18px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
  }

  .pitch-form-modal-mask.is-wide .pitch-form-modal {
    width: min(560px, 100%);
    max-height: min(820px, 100%);
  }
}

.pitch-form-modal-mask.is-fullscreen {
  padding: 0;
  align-items: stretch;
}

.pitch-form-modal-mask.is-fullscreen .pitch-form-modal {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  border-radius: 0;
  border: none;
  box-shadow: none;
}

.pitch-form-modal-mask.is-fullscreen .pitch-form-modal-head {
  padding-top: calc(16px + env(safe-area-inset-top));
}

/* 只在手机宽度铺满：桌面端仍按 is-wide / 默认宽度显示 */
@media (max-width: 767px) {
  .pitch-form-modal-mask.is-fullscreen-mobile {
    padding: 0;
    align-items: stretch;
    z-index: 2100;
  }

  .pitch-form-modal-mask.is-fullscreen-mobile .pitch-form-modal {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: 100%;
    border-radius: 0;
    border: none;
    box-shadow: none;
  }

  .pitch-form-modal-mask.is-fullscreen-mobile .pitch-form-modal-head {
    padding-top: calc(16px + env(safe-area-inset-top));
  }
}

@keyframes pitch-form-modal-in {
  from {
    transform: translateY(12px) scale(0.98);
    opacity: 0.55;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

.pitch-form-modal-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 16px 12px;
  border-bottom: 1px solid rgba(120, 180, 220, 0.1);
}

.pitch-form-modal-title-wrap {
  flex: 1;
  min-width: 0;
}

.pitch-form-modal-title {
  display: block;
  font-size: 17px;
  font-weight: 650;
  color: $pitch-ink;
}

.pitch-form-modal-sub {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.45;
  color: $pitch-faint;
}

.pitch-form-modal-close {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(120, 170, 200, 0.18);
}

.pitch-form-modal-close-hover {
  opacity: 0.85;
}

.pitch-form-modal-close-txt {
  font-size: 22px;
  line-height: 1;
  color: $pitch-muted;
  margin-top: -2px;
}

.pitch-form-modal-body {
  flex: 1;
  min-height: 0;
  max-height: none;
  padding: 16px;
  box-sizing: border-box;
}

.pitch-form-modal-foot {
  flex-shrink: 0;
  padding: 0 16px calc(16px + env(safe-area-inset-bottom));
}
</style>
