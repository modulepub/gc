<template>
  <PitchFormModal
    :model-value="modelValue"
    :title="t('create.title')"
    wide
    fullscreen-on-mobile
    :before-close="beforeClose"
    @update:model-value="onVisible"
  >
    <text class="pc-hint">{{ t('create.hint') }}</text>
    <text class="pc-balance">{{ t('create.balance', { n: balanceText }) }}</text>
    <text class="pc-progress">{{ t('create.progress', { n: filledCount }) }}</text>

    <view class="pc-langs">
      <view
        v-for="item in locales"
        :key="item.code"
        class="pc-lang"
        :class="{ 'is-on': item.code === locale, 'is-done': filled(item.code) }"
        @click="setLocale(item.code)"
      >
        <text class="pc-lang-txt">{{ item.short }}</text>
      </view>
    </view>

    <input v-model="name" class="pc-input" :placeholder="t('create.name')" :disabled="busy" maxlength="120">
    <input v-model="industry" class="pc-input" :placeholder="t('create.industry')" :disabled="busy" maxlength="40">
    <textarea v-model="summary" class="pc-input pc-summary" :placeholder="t('create.summary')" :disabled="busy" maxlength="360" />
    <GccMarkdownField v-model="body" :label="t('create.content')" :placeholder="t('create.content')" :disabled="busy" />

    <text v-if="status" class="pc-status" :class="{ 'pc-status--err': failed }">{{ status }}</text>
    <template #footer>
      <view class="pc-foot">
        <view class="pc-btn pc-btn--ghost" :class="{ 'pc-btn--off': busy }" hover-class="wb-btn-hover" @click="onSave">
          {{ t('create.save') }}
        </view>
        <view class="pc-btn" :class="{ 'pc-btn--off': !canSubmit }" hover-class="wb-btn-hover" @click="onSubmit">
          {{ busy ? t('create.submitting') : t('create.submit') }}
        </view>
      </view>
    </template>
  </PitchFormModal>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import GccMarkdownField from './GccMarkdownField.vue'
import { publishProject, walletGccBalance } from '../composables/gccExchangeTrade'
import { tronWalletAddress } from '../composables/useTronWallet'
import { LOCALE_ORDER, type LocaleCode } from '../i18n/messages'
import { clearProjectDraft, emptyDraft, loadProjectDraft, localeFilled, saveProjectDraft, type ProjectDraft } from '../i18n/projectDraft'
import { useLocale } from '../i18n/useLocale'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void, (e: 'created'): void }>()

const { locale, locales, setLocale, t } = useLocale()
const draft = reactive(emptyDraft())
const name = computed({
  get: () => draft.docs[locale.value].name,
  set: (value: string) => { draft.docs[locale.value].name = value },
})
const industry = computed({
  get: () => draft.docs[locale.value].industry,
  set: (value: string) => { draft.docs[locale.value].industry = value },
})
const summary = computed({
  get: () => draft.docs[locale.value].summary,
  set: (value: string) => { draft.docs[locale.value].summary = value },
})
const body = computed({
  get: () => draft.docs[locale.value].body,
  set: (value: string) => { draft.docs[locale.value].body = value },
})

const busy = ref(false)
const status = ref('')
const failed = ref(false)
const balance = ref<bigint | null>(null)
const HISTORY_KEY = 'gcc-project-create'
let ignorePop = false

const balanceText = computed(() => {
  if (balance.value === null)
    return '—'
  return (Number(balance.value) / 1_000_000).toFixed(2)
})

function bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

function filled(code: LocaleCode): boolean {
  return localeFilled(draft.docs[code])
}

const filledCount = computed(() => LOCALE_ORDER.filter(code => filled(code)).length)

function hasInput(): boolean {
  return LOCALE_ORDER.some((code) => {
    const doc = draft.docs[code]
    return !!(doc.name.trim() || doc.industry.trim() || doc.summary.trim() || doc.body.trim())
  })
}

const lengthsOk = computed(() => {
  return LOCALE_ORDER.every((code) => {
    const doc = draft.docs[code]
    return bytes(doc.name.trim()) <= 120
      && bytes(doc.summary.trim()) <= 360
      && bytes(doc.industry.trim()) <= 40
      && bytes(doc.body.trim()) <= 4000
  })
})

const canSubmit = computed(() => {
  if (busy.value || balance.value === null || balance.value < 1_000_000n)
    return false
  if (filledCount.value !== LOCALE_ORDER.length)
    return false
  return lengthsOk.value
})

function onVisible(value: boolean): void {
  if (!busy.value)
    emit('update:modelValue', value)
}

function snapshot(): ProjectDraft {
  return {
    code: draft.code,
    docs: LOCALE_ORDER.reduce((out, code) => {
      out[code] = { ...draft.docs[code] }
      return out
    }, {} as ProjectDraft['docs']),
  }
}

function applyDraft(): void {
  const saved = loadProjectDraft()
  draft.code = saved.code
  for (const code of LOCALE_ORDER)
    Object.assign(draft.docs[code], saved.docs[code])
}

function ensureCode(): void {
  if (!draft.code.trim())
    draft.code = `p${Date.now().toString(36)}`
}

function confirmLeave(): Promise<boolean> {
  if (!hasInput())
    return Promise.resolve(true)
  return new Promise((resolve) => {
    uni.showModal({
      title: t('create.leaveBack'),
      content: t('create.leave'),
      confirmText: t('create.leaveBack'),
      cancelText: t('create.leaveStay'),
      success: result => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
}

function dropHistory(): void {
  if (typeof history === 'undefined' || history.state?.gccCreate !== HISTORY_KEY)
    return
  ignorePop = true
  history.back()
}

async function beforeClose(): Promise<boolean> {
  const allowed = await confirmLeave()
  if (!allowed)
    return false
  dropHistory()
  return true
}

function onPopState(): void {
  if (ignorePop || !props.modelValue)
    return
  void confirmLeave().then((allowed) => {
    if (allowed) {
      emit('update:modelValue', false)
      return
    }
    if (typeof history !== 'undefined')
      history.pushState({ gccCreate: HISTORY_KEY }, '')
  })
}

function bindHistory(open: boolean): void {
  if (typeof window === 'undefined')
    return
  if (open) {
    if (history.state?.gccCreate !== HISTORY_KEY)
      history.pushState({ gccCreate: HISTORY_KEY }, '')
    window.addEventListener('popstate', onPopState)
    return
  }
  window.removeEventListener('popstate', onPopState)
  ignorePop = false
}

function onSave(): void {
  if (busy.value)
    return
  ensureCode()
  saveProjectDraft(snapshot())
  failed.value = false
  status.value = t('create.saved')
  uni.showToast({ title: t('create.saved'), icon: 'none' })
}

async function refresh(): Promise<void> {
  try {
    balance.value = tronWalletAddress.value ? await walletGccBalance() : 0n
  }
  catch {
    balance.value = null
  }
}

async function onSubmit(): Promise<void> {
  if (!canSubmit.value) {
    failed.value = true
    status.value = balance.value !== null && balance.value < 1_000_000n
      ? t('create.needGcc')
      : filledCount.value !== LOCALE_ORDER.length
        ? t('create.needAll')
        : t('create.needFields')
    return
  }
  busy.value = true
  failed.value = false
  status.value = ''
  try {
    ensureCode()
    const names = LOCALE_ORDER.map(code => draft.docs[code].name.trim())
    const summaries = LOCALE_ORDER.map(code => draft.docs[code].summary.trim())
    const industries = LOCALE_ORDER.map(code => draft.docs[code].industry.trim())
    const bodies = LOCALE_ORDER.map(code => draft.docs[code].body.trim())
    await publishProject(draft.code.trim(), names, summaries, industries, bodies, (text) => {
      status.value = text
    })
    clearProjectDraft()
    applyDraft()
    dropHistory()
    emit('created')
    emit('update:modelValue', false)
    uni.showToast({ title: t('create.done'), icon: 'none' })
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || t('create.needFields')
  }
  finally {
    busy.value = false
  }
}

watch(() => props.modelValue, (open) => {
  bindHistory(open)
  if (!open)
    return
  status.value = ''
  failed.value = false
  applyDraft()
  void refresh()
})

watch(tronWalletAddress, () => {
  if (props.modelValue)
    void refresh()
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined')
    window.removeEventListener('popstate', onPopState)
})
</script>

<style lang="scss" scoped>
.pc-hint,
.pc-progress {
  display: block;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.pc-balance,
.pc-progress {
  margin-top: 6px;
  color: #2ee6c5;
}

.pc-langs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.pc-lang {
  min-width: 42px;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(255, 255, 255, 0.03);
  text-align: center;
  cursor: pointer;
}

.pc-lang.is-done {
  border-color: rgba(46, 230, 197, 0.45);
}

.pc-lang.is-on {
  background: rgba(46, 230, 197, 0.16);
}

.pc-lang-txt {
  font-size: 12px;
  font-weight: 650;
  color: #e8f4ff;
}

.pc-input,
.pc-summary {
  width: 100%;
  margin-top: 12px;
  padding: 10px 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(255, 255, 255, 0.03);
  font-size: 14px;
  color: #e8f4ff;
}

.pc-summary {
  min-height: 88px;
}

.pc-status {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: #2ee6c5;
}

.pc-status--err {
  color: #f87171;
}

.pc-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.pc-btn {
  display: inline-block;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.pc-btn--ghost {
  background: transparent;
}

.pc-btn--off {
  opacity: 0.4;
}
</style>
