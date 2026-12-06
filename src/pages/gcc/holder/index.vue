<script lang="ts" setup>
import { gccHubUrl } from '../constants/hub'

definePage({
  excludeLoginPath: true,
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '我的',
    navigationBarBackgroundColor: '#05070b',
    backgroundColor: '#05070b',
  },
})

// 资产卡与钱包登录已收进「我的」面板，旧链接直接转过去
onLoad(() => {
  uni.redirectTo({ url: gccHubUrl('mine') })
})
</script>

<template>
  <view />
</template>
