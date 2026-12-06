<template>
  <PitchSelect class="locale-switch" :fluid="false" :options="labels" :value="index" @change="onChange">
    <view class="locale-trigger">
      <text class="locale-short">{{ current.short }}</text>
      <view class="locale-caret i-carbon-chevron-down" />
    </view>
  </PitchSelect>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import PitchSelect from './PitchSelect.vue'
import { useLocale } from '@/pages/gcc/i18n/useLocale'

defineOptions({ name: 'PitchLocaleSwitch' })

const { locale, locales, setLocale } = useLocale()
const labels = computed(() => locales.map(item => item.label))
const index = computed(() => Math.max(0, locales.findIndex(item => item.code === locale.value)))
const current = computed(() => locales[index.value] || locales[0])

function onChange(event: { detail: { value: number } }): void {
  const next = locales[Number(event.detail.value)]
  if (next)
    setLocale(next.code)
}
</script>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.locale-switch {
  flex-shrink: 0;
}

.locale-trigger {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.28);
  background: rgba(46, 230, 197, 0.08);
}

.locale-short {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: $pitch-ink;
}

.locale-caret {
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-cyan;
}
</style>
