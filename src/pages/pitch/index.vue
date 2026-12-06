<script lang="ts" setup>
import { gccHubUrl } from '@/pages/gcc/constants/hub'

defineOptions({ name: 'PitchPoolRedirect' })

definePage({
  excludeLoginPath: true,
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '社区',
    navigationBarBackgroundColor: '#05070b',
    backgroundColor: '#05070b',
  },
})

onLoad(() => {
  uni.redirectTo({ url: gccHubUrl() })
})
</script>

<template>
  <view class="redirect-hint">
    <text>正在进入社区…</text>
  </view>
</template>

<style scoped>
.redirect-hint {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #05070b;
  color: #7a9bb5;
  font-size: 14px;
}
</style>
