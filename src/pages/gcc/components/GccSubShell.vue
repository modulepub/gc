<script lang="ts" setup>
defineOptions({ name: 'GccSubShell' })

defineProps<{
  title: string
  kicker?: string
  backText: string
}>()

function back(): void {
  uni.navigateBack({
    fail: () => uni.redirectTo({ url: '/pages/gcc/index' }),
  })
}
</script>

<template>
  <view class="gcc-sub-page">
    <view class="gcc-sub-top">
      <view class="gcc-sub-back" hover-class="gcc-sub-back-hover" @click="back">
        <text class="gcc-sub-back-txt">← {{ backText }}</text>
      </view>
      <text v-if="kicker" class="gcc-sub-kicker">{{ kicker }}</text>
      <text class="gcc-sub-title">{{ title }}</text>
    </view>
    <view class="gcc-sub-body">
      <slot />
    </view>
  </view>
</template>

<style lang="scss" scoped>
.gcc-sub-page {
  min-height: 100vh;
  padding: 16px;
  box-sizing: border-box;
  background: #060a0e;
  color: #e8f4ff;
}

.gcc-sub-back {
  display: inline-flex;
  padding: 6px 0;
  margin-bottom: 8px;
}

.gcc-sub-back-hover {
  opacity: 0.85;
}

.gcc-sub-back-txt {
  font-size: 13px;
  color: #2ee6c5;
}

.gcc-sub-kicker {
  display: block;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: #7a9bb5;
  margin-bottom: 4px;
}

.gcc-sub-title {
  display: block;
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 14px;
}

.gcc-sub-body {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid rgba(46, 230, 197, 0.15);
  background: rgba(12, 17, 24, 0.85);
}
</style>
