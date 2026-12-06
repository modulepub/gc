<template>
  <GccSubShell title="担保公司" kicker="GUARANTOR" back-text="返回项目">
    <text class="gcc-note">创始人默认在位。其他人须连续质押满 1 年，并锁入大于 0 的担保价。担保价大于 0 的持续时段，时间系数是 2；这段之前的质押仍按当时的系数 1。</text>
    <view class="gcc-list">
      <text v-for="line in apis" :key="line" class="gcc-li">{{ line }}</text>
    </view>
    <text class="gcc-foot">股本借用由申请时锁定的质押地址一人一票，投票固定 7 天。剩下的票改变不了结果时立刻结束，通过则马上把资金拨给服务公司。担保人质押要等破产清算或创业成功后才能解除。</text>
  </GccSubShell>
</template>

<script lang="ts" setup>
import GccSubShell from '../components/GccSubShell.vue'

definePage({
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: 'GC · 担保',
    navigationBarBackgroundColor: '#060a0e',
    navigationBarTextStyle: 'white',
    backgroundColor: '#060a0e',
  },
})

const apis = [
  'bidGuarantee（新担保人须连续质押满 1 年，金额大于 0）',
  'releaseGuarantor（破产后公价卖单全部兑完，才解除本人担保身份）',
  'voteEquityWithdraw（质押账户对借用申请投赞成或反对，每项一次）',
  'executeEquityWithdraw（7 天截至后，赞成多于反对时执行；结果提前确定则当场结束）',
  'claim（按质押票权记入的可领取 USDT）',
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
