<script lang="ts" setup>
import { PITCH_COMMUNITY_PATH } from '../constants/content'
import { useLocale } from '@/pages/gcc/i18n/useLocale'

defineOptions({ name: 'PitchTopBrand' })

const { t } = useLocale()
const logoSrc = '/static/logo.svg'

function goHome(): void {
  uni.redirectTo({
    url: PITCH_COMMUNITY_PATH,
    fail: () => uni.navigateTo({ url: PITCH_COMMUNITY_PATH }),
  })
}
</script>

<template>
  <view class="pitch-brand" hover-class="pitch-brand-hover" @click="goHome">
    <image class="pitch-brand-logo" :src="logoSrc" mode="aspectFit" />
    <text class="pitch-brand-txt">{{ t('brand') }}</text>
  </view>
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  min-width: 0;
  padding: 4px 6px 4px 2px;
  border-radius: 10px;
}

.pitch-brand-hover {
  opacity: 0.88;
}

.pitch-brand-logo {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
}

.pitch-brand-txt {
  font-family: Syne, Manrope, system-ui, sans-serif;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: $pitch-ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 400px) {
  .pitch-brand-txt {
    font-size: 14px;
  }
}
</style>
