<template>
  <PitchFormModal :model-value="modelValue" title="发起投票" wide @update:model-value="onVisible">
    <text class="cv-hint">发起后自动把标题和正文绑到这场投票。投票资格仍是质押地址、解锁晚于截止、在押 ≥1 GC，一人一票。</text>

    <view class="cv-row">
      <text class="cv-label">类型</text>
      <PitchSelect class="cv-pick" :options="kindLabels" :value="kindIndex" :disabled="busy" @change="onKindChange">
        <view class="cv-value">
          <text>{{ kindLabels[kindIndex] }}</text>
          <view class="cv-caret i-carbon-chevron-down" />
        </view>
      </PitchSelect>
    </view>

    <view v-if="kind === 3" class="cv-row">
      <text class="cv-label">终止对象</text>
      <text class="cv-value">{{ proxy || proxyError || '读取中' }}</text>
    </view>

    <input v-model="keyText" class="cv-input" placeholder="关联 key（同 key 表示同一提案的不同版本）" :disabled="busy">
    <input v-model="authorName" class="cv-input" placeholder="发起人账户名（自述）" :disabled="busy" maxlength="60">
    <input v-model="title" class="cv-input" placeholder="标题（≤120 字节）" :disabled="busy" maxlength="120">
    <textarea v-model="body" class="cv-area" placeholder="正文（≤1000 汉字 / 3000 字节）" :disabled="busy" maxlength="3000" />

    <text v-if="status" class="cv-status" :class="{ 'cv-status--err': failed }">{{ status }}</text>
    <view class="cv-foot">
      <view class="cv-btn" :class="{ 'cv-btn--off': !canSubmit }" hover-class="wb-btn-hover" @click="onSubmit">
        {{ busy ? '提交中' : '发起并绑定内容' }}
      </view>
    </view>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'
import { loadCurrentProxy, loadCurrentVoteId, proposeVote, publishVoteDocument } from '../composables/gccExchangeTrade'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void, (e: 'created'): void }>()

const kindLabels = ['破产清算', '创业成功', '终止服务公司']
const kindIndex = ref(0)
const keyText = ref('')
const authorName = ref('')
const title = ref('')
const body = ref('')
const proxy = ref('')
const proxyError = ref('')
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
  if (!keyText.value.trim() || !title.value.trim() || !body.value.trim())
    return false
  if (kind.value === 3 && !proxy.value)
    return false
  return bytes(authorName.value.trim()) <= 60
    && bytes(title.value.trim()) <= 120
    && bytes(body.value.trim()) <= 3000
})

function onVisible(value: boolean): void {
  if (!busy.value)
    emit('update:modelValue', value)
}

async function refreshProxy(): Promise<void> {
  if (kind.value !== 3)
    return
  proxyError.value = ''
  try {
    proxy.value = await loadCurrentProxy()
    if (!proxy.value)
      proxyError.value = '服务公司已清空，不能发起终止投票'
  }
  catch (error: any) {
    proxy.value = ''
    proxyError.value = error?.message || '读取服务公司失败'
  }
}

function onKindChange(event: any): void {
  const next = Number(event?.detail?.value ?? 0)
  kindIndex.value = Number.isFinite(next) ? next : 0
  void refreshProxy()
}

async function onSubmit(): Promise<void> {
  if (!canSubmit.value) {
    failed.value = true
    status.value = '请把 key、标题、正文填好；终止投票还需要服务公司地址'
    return
  }
  busy.value = true
  failed.value = false
  status.value = ''
  let voteId = ''
  try {
    await proposeVote(kind.value, proxy.value, (text) => { status.value = text })
    voteId = await loadCurrentVoteId(kind.value)
    if (!voteId || voteId === '0')
      throw new Error('没有读到新投票编号')
    try {
      await publishVoteDocument(
        keyText.value.trim(),
        kind.value,
        voteId,
        authorName.value.trim(),
        title.value.trim(),
        body.value.trim(),
        (text) => { status.value = text },
      )
    }
    catch (error: any) {
      throw new Error('投票已发起（编号 ' + voteId + '），但内容绑定失败：' + (error?.message || '未知错误'))
    }
    emit('created')
    emit('update:modelValue', false)
    uni.showToast({ title: '投票已发起', icon: 'none' })
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '发起失败'
  }
  finally {
    busy.value = false
  }
}

watch(() => props.modelValue, (open) => {
  if (!open)
    return
  status.value = ''
  failed.value = false
  if (!keyText.value.trim())
    keyText.value = 'proposal-' + kind.value + '-' + Date.now()
  void refreshProxy()
})
</script>

<style lang="scss" scoped>
.cv-hint {
  display: block;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.cv-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}

.cv-label {
  width: 72px;
  flex: none;
  font-size: 13px;
  color: #9bb6c9;
}

.cv-pick {
  flex: 1;
  min-width: 0;
}

.cv-value {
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
  word-break: break-all;
}

.cv-caret {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: #7a9bb5;
}

.cv-input,
.cv-area {
  width: 100%;
  margin-top: 12px;
  padding: 9px 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #e8f4ff;
}

.cv-area {
  min-height: 120px;
}

.cv-status {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: #2ee6c5;
}

.cv-status--err {
  color: #f87171;
}

.cv-foot {
  display: flex;
  justify-content: flex-end;
}

.cv-btn {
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

.cv-btn--off {
  opacity: 0.4;
}
</style>
