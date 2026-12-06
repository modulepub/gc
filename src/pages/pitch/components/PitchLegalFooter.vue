<script lang="ts" setup>
import { PITCH_COPYRIGHT, PITCH_ICP_NO, PITCH_ICP_URL } from '../constants/content'
import { useLocale } from '@/pages/gcc/i18n/useLocale'

defineOptions({ name: 'PitchLegalFooter' })

const { t } = useLocale()

function openIcpBeian() {
  // #ifdef H5
  window.open(PITCH_ICP_URL, '_blank', 'noopener,noreferrer')
  // #endif
  // #ifndef H5
  plus.runtime.openURL(PITCH_ICP_URL)
  // #endif
}
</script>

<template>
  <view class="pitch-legal-footer">
    <view class="legal-line">
      <text class="legal-txt">{{ t('footer.icp') }} </text>
      <text class="legal-txt legal-link" @click="openIcpBeian">{{ PITCH_ICP_NO }}</text>
    </view>
    <text class="legal-txt">{{ PITCH_COPYRIGHT }}</text>
  </view>
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-legal-footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom));
  text-align: center;
}

.legal-line {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: baseline;
}

.legal-txt {
  display: inline;
  font-size: 12px;
  line-height: 1.5;
  color: rgba(180, 190, 200, 0.72);
}

.legal-link {
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
