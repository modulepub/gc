<template>
  <PitchFormModal :model-value="modelValue" title="申请担保公司" @update:model-value="onVisible">
    <text class="g-apply-hint">担保公司名称已固定，只需填写锁进担保池的 USDT。连续质押满 1 年、且锁入大于 0 才能提交。</text>
    <input v-model="amount" class="g-apply-input" type="text" placeholder="担保金额 USDT" :disabled="busy">
    <text v-if="status" class="g-apply-status">{{ status }}</text>
    <view class="g-apply-foot">
      <view class="g-btn" :class="{ 'g-btn--off': busy }" hover-class="g-btn-hover" @click="onSubmit">
        <text class="g-btn-txt">{{ busy ? '提交中…' : '提交申请' }}</text>
      </view>
    </view>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import { applyGuarantor, guarantorApplyBlockReason } from '../composables/gccExchangeTrade'
import { requireChainAccess } from '../composables/useGccChainAccess'

defineOptions({ name: 'GccGuarantorApplyModal' })

const emit = defineEmits<{
  applied: []
}>()

const model = defineModel<boolean>({ default: false })

const amount = ref('')
const busy = ref(false)
const status = ref('')

/**
 * 打开时先查链上资格：已经是担保、或连续质押不满 1 年，就不让填表单——
 * 这两种情况提交也必然失败。资格读不到时同样按不通过处理。
 */
async function guardOpen(): Promise<void> {
  try {
    if (!(await requireChainAccess())) {
      model.value = false
      return
    }
    const reason = await guarantorApplyBlockReason()
    if (reason) {
      uni.showToast({ title: reason, icon: 'none' })
      model.value = false
    }
  }
  catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '没有读到担保身份', icon: 'none' })
    model.value = false
  }
}

watch(model, (open) => {
  if (!open)
    return
  amount.value = ''
  status.value = ''
  void guardOpen()
})

function onVisible(next: boolean): void {
  if (!busy.value)
    model.value = next
}

async function onSubmit(): Promise<void> {
  if (busy.value)
    return
  status.value = ''
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await applyGuarantor(amount.value, (text) => {
      status.value = text
    })
    model.value = false
    uni.showToast({ title: '已申请担保公司', icon: 'none' })
    emit('applied')
  }
  catch (error) {
    status.value = error instanceof Error ? error.message : '未提交交易'
    uni.showToast({ title: status.value, icon: 'none' })
  }
  finally {
    busy.value = false
  }
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.g-apply-hint,
.g-apply-status {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: $pitch-muted;
}

.g-apply-status {
  color: #f87171;
}

.g-apply-input {
  width: 100%;
  height: 44px;
  margin-top: 12px;
  padding: 0 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(0, 0, 0, 0.25);
  color: $pitch-ink;
  font-size: 15px;
}

.g-apply-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.g-btn {
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(46, 230, 197, 0.14);
  border: 1px solid rgba(46, 230, 197, 0.42);
}

.g-btn--off {
  opacity: 0.6;
}

.g-btn-hover {
  opacity: 0.88;
}

.g-btn-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
}
</style>
