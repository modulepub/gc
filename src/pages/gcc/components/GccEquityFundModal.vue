<template>
  <PitchFormModal
    :model-value="modelValue"
    title="捐赠股本池"
    @update:model-value="onVisible"
  >
    <view class="ef">
      <text class="ef-eyebrow">EQUITY FUND</text>
      <text class="ef-tip">扫码或复制地址转账；点「捐赠」直接调用合约入池</text>

      <view class="ef-qr-wrap">
        <view class="ef-qr-box">
          <image v-if="qr" class="ef-qr" :src="qr" mode="aspectFit" />
          <view v-else class="ef-qr-ph i-carbon-qr-code" />
        </view>
      </view>

      <text class="ef-addr mono">{{ address }}</text>

      <view class="ef-actions">
        <view class="ef-btn" hover-class="ef-btn-hover" @click="copyAddress">
          <view class="ef-btn-icon i-carbon-copy" />
          <text class="ef-btn-txt">复制地址</text>
        </view>
        <view class="ef-btn ef-btn--primary" hover-class="ef-btn-hover" @click="onDonate">
          <view class="ef-btn-icon i-carbon-gift" />
          <text class="ef-btn-txt">捐赠</text>
        </view>
      </view>

      <text class="ef-note">点「捐赠」直接调用合约进股本池（全额入池，可附留言）；扫码或复制地址转账的，到账后由服务公司记账入池。</text>

      <view class="ef-rank" hover-class="ef-rank-hover" @click="onLeaderboard">
        <view class="ef-rank-icon i-carbon-trophy" />
        <text class="ef-rank-txt">捐赠排行榜</text>
        <view class="ef-rank-arrow i-carbon-arrow-right" />
      </view>
    </view>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'

defineOptions({ name: 'GccEquityFundModal' })

const props = withDefaults(defineProps<{ modelValue: boolean, address?: string, qr?: string }>(), {
  address: '',
  qr: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'donate': []
  'leaderboard': []
}>()

function onVisible(value: boolean): void {
  emit('update:modelValue', value)
}

function copyAddress(): void {
  if (!props.address) {
    uni.showToast({ title: '还没有捐款地址', icon: 'none' })
    return
  }
  uni.setClipboardData({
    data: props.address,
    success: () => uni.showToast({ title: '捐款地址已复制', icon: 'none' }),
  })
}

function onDonate(): void {
  emit('update:modelValue', false)
  emit('donate')
}

function onLeaderboard(): void {
  emit('update:modelValue', false)
  emit('leaderboard')
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.ef {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 0 2px;
  text-align: center;
}

.ef-eyebrow {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $pitch-faint;
}

.ef-tip {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.ef-qr-wrap {
  display: flex;
  justify-content: center;
  margin: 18px 0 14px;
}

.ef-qr-box {
  width: 196px;
  height: 196px;
  padding: 10px;
  border-radius: 16px;
  background: #fff;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

.ef-qr {
  width: 100%;
  height: 100%;
}

.ef-qr-ph {
  width: 44px;
  height: 44px;
  font-size: 44px;
  color: #9aa;
}

.ef-addr {
  max-width: 100%;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-cyan;
  word-break: break-all;
}

.mono {
  font-family: ui-monospace, monospace;
}

.ef-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
}

.ef-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.35);
  background: rgba(46, 230, 197, 0.1);
}

.ef-btn--primary {
  border-color: rgba(46, 230, 197, 0.55);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.24), rgba(46, 230, 197, 0.08));
}

.ef-btn-hover {
  opacity: 0.86;
}

.ef-btn-icon {
  width: 13px;
  height: 13px;
  font-size: 13px;
  color: $pitch-cyan;
}

.ef-btn-txt {
  font-size: 12px;
  font-weight: 650;
  color: $pitch-ink;
}

.ef-note {
  max-width: 460px;
  margin-top: 14px;
  font-size: 11px;
  line-height: 1.6;
  color: $pitch-faint;
}

.ef-rank {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
}

.ef-rank-hover {
  opacity: 0.85;
}

.ef-rank-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-gold;
}

.ef-rank-txt {
  font-size: 12px;
  font-weight: 600;
  color: $pitch-ink;
}

.ef-rank-arrow {
  width: 12px;
  height: 12px;
  font-size: 12px;
  color: $pitch-faint;
}
</style>
