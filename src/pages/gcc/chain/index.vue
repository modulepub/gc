<script lang="ts" setup>
import { gccHubUrl } from '../constants/hub'

definePage({
  excludeLoginPath: true,
  style: {
    navigationStyle: 'custom',
    navigationBarBackgroundColor: '#05070b',
  },
})

onLoad(() => {
  // 转账/公共统计已并入项目页顶部，旧路径直接回首页
  uni.redirectTo({ url: gccHubUrl() })
})
</script>

<template>
  <view />
</template>
