<template>
  <GccSubShell title="本地结算" kicker="NATIVE" back-text="返回项目">
    <text class="gcc-note">
      本地结算的到账由持有人自己点确认，什么时候确认由持有人决定。合约不记录，也没有一年放弃。
    </text>
    <view class="gcc-list">
      <text v-for="line in apis" :key="line" class="gcc-li">{{ line }}</text>
    </view>
    <text class="gcc-foot">合约不记录这笔确认，也没有满一年未确认就放弃。</text>
  </GccSubShell>
</template>

<script lang="ts" setup>
import GccSubShell from '../components/GccSubShell.vue'

definePage({
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: 'GC · 本土分红',
    navigationBarBackgroundColor: '#060a0e',
    navigationBarTextStyle: 'white',
    backgroundColor: '#060a0e',
  },
})

const apis = [
  'settleNative：不从钱包扣 USDT。三分之一先按进池记账，再记成已领取完成的本地结算借出',
  '其余份额记在持有人的本地分红账户。持有人自己点已确认，时间自定',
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

.gcc-highlight {
  margin: 12px 0;
  padding: 10px;
  border-radius: 8px;
  background: rgba(46, 230, 197, 0.08);
}

.gcc-highlight-k {
  display: block;
  font-size: 11px;
  color: #7a9bb5;
}

.gcc-highlight-v {
  display: block;
  margin-top: 4px;
  font-size: 16px;
  font-weight: 700;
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
