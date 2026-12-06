<template>
  <view class="co">
    <view class="co-head">
      <view class="co-main">
        <text v-if="eyebrow" class="co-eyebrow">{{ eyebrow }}</text>
        <text class="co-title">{{ title }}</text>
        <text class="co-desc">{{ desc }}</text>
      </view>
    </view>
    <slot />
  </view>
</template>

<script lang="ts" setup>
defineOptions({ name: 'GccCompanyBoard' })

/**
 * 公司面板的公共抬头。不再带「申请」按钮：这两个面板只对已有链上身份的地址显示，
 * 担保申请入口在「我的」面板，服务公司地址部署时写死、不能自助申请。
 */
defineProps<{
  title: string
  desc: string
  eyebrow?: string
}>()
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.co {
  padding-bottom: 8px;
}

.co-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.co-main {
  min-width: 0;
  flex: 1;
}

.co-eyebrow {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $pitch-faint;
}

.co-title {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: $pitch-ink;
}

.co-desc {
  display: block;
  margin-top: 8px;
  max-width: 560px;
  font-size: 13px;
  line-height: 1.65;
  color: $pitch-muted;
}
</style>
