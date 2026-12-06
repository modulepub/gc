<template>
  <view class="md-editor">
    <view class="md-bar">
      <text class="md-label">{{ label }}</text>
      <view class="md-tools">
        <view class="md-tool" @click="wrap('**', '**')">B</view>
        <view class="md-tool" @click="wrap('*', '*')">I</view>
        <view class="md-tool" @click="linePrefix('## ')">H</view>
        <view class="md-tool" @click="linePrefix('- ')">•</view>
        <view class="md-tool" @click="wrap('`', '`')">&lt;/&gt;</view>
        <view class="md-tool" :class="{ 'is-on': preview }" @click="preview = !preview">
          {{ preview ? t('create.write') : t('create.preview') }}
        </view>
      </view>
    </view>
    <textarea
      v-show="!preview"
      class="md-input"
      :value="modelValue"
      :disabled="disabled"
      :placeholder="placeholder"
      @input="onInput"
    />
    <view v-show="preview" class="md-preview" v-html="html" />
  </view>
</template>

<script lang="ts" setup>
import { computed, getCurrentInstance, ref } from 'vue'
import { useLocale } from '../i18n/useLocale'
import { renderMarkdown } from '../i18n/markdown'

const props = defineProps<{
  modelValue: string
  label: string
  placeholder?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useLocale()
const preview = ref(false)
const instance = getCurrentInstance()

const html = computed(() => renderMarkdown(props.modelValue || ''))

function onInput(event: any): void {
  const value = event?.detail?.value ?? event?.target?.value ?? ''
  emit('update:modelValue', String(value))
}

function field(): HTMLTextAreaElement | null {
  const root = instance?.proxy?.$el as HTMLElement | undefined
  const found = root?.querySelector?.('textarea')
  return found instanceof HTMLTextAreaElement ? found : null
}

function replace(next: string, start: number, end: number): void {
  emit('update:modelValue', next)
  setTimeout(() => {
    const box = field()
    if (!box)
      return
    box.focus()
    box.setSelectionRange(start, end)
  }, 0)
}

function wrap(before: string, after: string): void {
  if (props.disabled)
    return
  const box = field()
  const value = props.modelValue || ''
  const start = box?.selectionStart ?? value.length
  const end = box?.selectionEnd ?? value.length
  const selected = value.slice(start, end) || 'text'
  const next = value.slice(0, start) + before + selected + after + value.slice(end)
  replace(next, start + before.length, start + before.length + selected.length)
}

function linePrefix(prefix: string): void {
  if (props.disabled)
    return
  const box = field()
  const value = props.modelValue || ''
  const start = box?.selectionStart ?? value.length
  const line = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1
  const next = value.slice(0, line) + prefix + value.slice(line)
  replace(next, start + prefix.length, start + prefix.length)
}
</script>

<style lang="scss" scoped>
.md-editor {
  margin-top: 12px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(0, 0, 0, 0.22);
  overflow: hidden;
}

.md-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(120, 180, 220, 0.12);
}

.md-label {
  font-size: 12px;
  color: #9bb6c9;
}

.md-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.md-tool {
  min-width: 28px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  font-size: 12px;
  font-weight: 700;
  color: #e8f4ff;
  text-align: center;
  cursor: pointer;
}

.md-tool.is-on {
  border-color: rgba(46, 230, 197, 0.45);
  color: #2ee6c5;
}

.md-input,
.md-preview {
  width: 100%;
  min-height: 280px;
  box-sizing: border-box;
  padding: 12px;
  font-size: 14px;
  line-height: 1.6;
  color: #e8f4ff;
  background: transparent;
}

.md-preview :deep(h1),
.md-preview :deep(h2),
.md-preview :deep(h3) {
  margin: 0.6em 0 0.3em;
  color: #e8eef6;
}

.md-preview :deep(p),
.md-preview :deep(ul),
.md-preview :deep(ol) {
  margin: 0.4em 0;
}

.md-preview :deep(code) {
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.06);
}

.md-preview :deep(a) {
  color: #2ee6c5;
}
</style>
