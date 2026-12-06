<template>
  <view />
</template>

<script lang="ts" setup>
import { gccChainUrl } from '../constants/hub'

definePage({
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '工作台',
    navigationBarBackgroundColor: '#05070b',
    backgroundColor: '#05070b',
  },
})

onLoad((query) => {
  const role = String(query?.role || '').trim()
  uni.redirectTo({ url: gccChainUrl(role === 'guarantor' ? 'guarantor' : 'proxy') })
})
</script>
