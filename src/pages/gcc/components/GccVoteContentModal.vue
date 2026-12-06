<template>
  <PitchFormModal :model-value="modelValue" title="发布 / 修订投票内容" wide @update:model-value="onVisible">
    <text class="vc-hint">只有该场投票的发起人能绑定内容；一场投票只能绑一次。修订请新发起一场同类型投票，并沿用同一个 key。</text>

    <view class="vc-row">
      <text class="vc-label">投票类型</text>
      <PitchSelect class="vc-pick" :options="kindLabels" :value="kindIndex" :disabled="busy" @change="onKindChange">
        <view class="vc-value">
          <text>{{ kindLabels[kindIndex] }}</text>
          <view class="vc-caret i-carbon-chevron-down" />
        </view>
      </PitchSelect>
    </view>

    <view class="vc-row">
      <text class="vc-label">投票编号</text>
      <input v-model="voteId" class="vc-input" placeholder="epoch / requestId" :disabled="busy">
    </view>

    <view class="vc-row">
      <text class="vc-label">关联 key</text>
      <input v-model="keyText" class="vc-input" placeholder="同一提案沿用同一个 key" :disabled="busy">
    </view>

    <input v-model="authorName" class="vc-input vc-input--full" placeholder="修订者账户名（自述）" :disabled="busy" maxlength="60">
    <input v-model="title" class="vc-input vc-input--full" placeholder="标题（≤120 字节）" :disabled="busy" maxlength="120">
    <textarea v-model="body" class="vc-area" placeholder="正文（≤1000 汉字 / 3000 字节）" :disabled="busy" maxlength="3000" />

    <text v-if="status" class="vc-status" :class="{ 'vc-status--err': failed }">{{ status }}</text>
    <view class="vc-foot">
      <view class="vc-btn" :class="{ 'vc-btn--off': !canSubmit }" hover-class="wb-btn-hover" @click="onSubmit">
        {{ busy ? '提交中' : '发布并绑定' }}
      </view>
    </view>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'
import { loadCurrentVoteId, publishVoteDocument } from '../composables/gccExchangeTrade'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void, (e: 'published'): void }>()

const kindLabels = ['破产清算', '创业成功', '终止服务公司', '股本借用']
const kindIndex = ref(0)
const voteId = ref('')
const keyText = ref('')
const authorName = ref('')
const title = ref('')
const body = ref('')
const busy = ref(false)
const status = ref('')
const failed = ref(false)

const kind = computed(() => kindIndex.value + 1)

function bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

const canSubmit = computed(() => {
  if (busy.value)
    return false
  if (!/^\d+$/.test(voteId.value.trim()) || !keyText.value.trim() || !title.value.trim() || !body.value.trim())
    return false
  return bytes(authorName.value.trim()) <= 60
    && bytes(title.value.trim()) <= 120
    && bytes(body.value.trim()) <= 3000
})

function onVisible(value: boolean): void {
  if (!busy.value)
    emit('update:modelValue', value)
}

async function refreshVoteId(): Promise<void> {
  try {
    const id = await loadCurrentVoteId(kind.value)
    if (id && id !== '0')
      voteId.value = id
  }
  catch {}
}

function onKindChange(event: any): void {
  const next = Number(event?.detail?.value ?? 0)
  kindIndex.value = Number.isFinite(next) ? next : 0
  void refreshVoteId()
}

async function onSubmit(): Promise<void> {
  if (!canSubmit.value) {
    failed.value = true
    status.value = '请把类型、编号、key、标题和正文填好，正文不超过 3000 字节'
    return
  }
  busy.value = true
  failed.value = false
  status.value = ''
  try {
    await publishVoteDocument(
      keyText.value.trim(),
      kind.value,
      voteId.value.trim(),
      authorName.value.trim(),
      title.value.trim(),
      body.value.trim(),
      (text) => { status.value = text },
    )
    emit('published')
    emit('update:modelValue', false)
    uni.showToast({ title: '投票内容已绑定', icon: 'none' })
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '发布失败'
  }
  finally {
    busy.value = false
  }
}

watch(() => props.modelValue, (open) => {
  if (open) {
    status.value = ''
    failed.value = false
    if (!keyText.value.trim())
      keyText.value = 'proposal-' + kind.value + '-' + (voteId.value || '')
    void refreshVoteId()
  }
})
</script>

<style lang="scss" scoped>
.vc-hint {
  display: block;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.vc-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}

.vc-label {
  width: 72px;
  flex: none;
  font-size: 13px;
  color: #9bb6c9;
}

.vc-pick {
  flex: 1;
  min-width: 0;
}

.vc-value {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #e8f4ff;
}

.vc-caret {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: #7a9bb5;
}

.vc-input,
.vc-area {
  width: 100%;
  padding: 9px 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #e8f4ff;
}

.vc-row .vc-input {
  flex: 1;
}

.vc-input--full {
  margin-top: 12px;
}

.vc-area {
  margin-top: 12px;
  min-height: 120px;
}

.vc-status {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: #2ee6c5;
}

.vc-status--err {
  color: #f87171;
}

.vc-foot {
  display: flex;
  justify-content: flex-end;
}

.vc-btn {
  display: inline-block;
  margin-top: 14px;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.vc-btn--off {
  opacity: 0.4;
}
</style>
