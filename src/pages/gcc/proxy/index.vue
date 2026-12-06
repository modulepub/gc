<template>
  <GccSubShell title="服务公司" kicker="PROXY" back-text="返回项目">
    <text class="gcc-note">
      链上身份为服务公司。5% 截留在链外，<text class="gcc-mono">contribute(P)</text> 的 P 为截留后净额。
    </text>
    <view class="gcc-list">
      <text v-for="line in apis" :key="line" class="gcc-li">{{ line }}</text>
    </view>
    <text class="gcc-foot">服务公司发文、CMS、非链上投票在三方服务器；此处仅链上运营 API。</text>
  </GccSubShell>
</template>

<script lang="ts" setup>
import GccSubShell from '../components/GccSubShell.vue'

definePage({
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: 'GC · 服务公司',
    navigationBarBackgroundColor: '#060a0e',
    navigationBarTextStyle: 'white',
    backgroundColor: '#060a0e',
  },
})

const apis = [
  'contribute（线上结算，三分之一留在股本池）· settleNative（本地结算）',
  'requestEquityWithdraw(数量)，投票固定 7 天',
  '服务公司地址在部署时确定，不能更换',
]
</script>

<style lang="scss" scoped>
.gcc-note,
.gcc-foot {
  display: block;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.gcc-mono {
  color: #2ee6c5;
}

.gcc-list {
  margin: 12px 0;
}

.gcc-li {
  display: block;
  font-size: 13px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(120, 180, 220, 0.08);
  color: #c8dce8;
}
</style>
