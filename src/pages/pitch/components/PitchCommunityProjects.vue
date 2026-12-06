<template>
  <view class="center-page">
    <view class="top-bar" :class="{ 'top-bar--compact': embedded }">
      <text v-if="!embedded" class="section-kicker">{{ t('project.title') }}</text>
      <text class="top-count">{{ totalLabel }}</text>
    </view>

    <view class="search-row">
      <input
        v-model="keyword"
        class="search-input"
        type="text"
        confirm-type="search"
        :placeholder="t('project.search')"
        placeholder-class="search-ph"
      >
      <view
        class="search-btn"
        :class="{ disabled: loading }"
        hover-class="search-btn-hover"
        @tap.stop="reload"
      >
        <text class="search-btn-txt">{{ loading ? t('project.querying') : t('project.query') }}</text>
      </view>
    </view>

    <view v-if="industryFilters.length > 1" class="filter-row">
      <view
        v-for="item in industryFilters"
        :key="item.value || 'all'"
        class="filter-chip"
        :class="{ active: industry === item.value }"
        @click="industry = item.value"
      >
        <text class="filter-txt">{{ item.label }}</text>
      </view>
    </view>

    <view v-if="loading && !projects.length" class="skel-grid">
      <view v-for="i in 6" :key="i" class="skel-card" />
    </view>

    <view v-else-if="!loading && !visibleProjects.length" class="empty-box">
      <text class="empty-title">
        {{ loadError ? t('project.readFail') : (hasActiveFilter ? t('project.emptyTitle') : t('project.emptyChain')) }}
      </text>
      <text class="empty-desc">
        {{ loadError || (hasActiveFilter ? t('project.emptyFilter') : t('project.desc')) }}
      </text>
      <view class="empty-btn" hover-class="empty-btn-hover" @click="reload">
        <text class="empty-btn-txt">{{ t('project.retry') }}</text>
      </view>
    </view>

    <view v-else class="card-waterfall">
      <view
        v-for="item in visibleProjects"
        :key="item.id"
        class="project-card"
        hover-class="project-card-hover"
        @click="openDetail(item)"
      >
        <view class="project-head">
          <text class="project-name">{{ copyOf(item).name }}</text>
          <text v-if="copyOf(item).industry" class="project-industry">{{ copyOf(item).industry }}</text>
        </view>
        <text class="project-summary">{{ copyOf(item).summary || t('project.noSummary') }}</text>
        <view class="project-foot">
          <text class="project-foot-label">{{ t('project.stake') }}</text>
          <text class="project-foot-value">{{ stakeOf(item) }} GC</text>
        </view>
      </view>
    </view>

    <view v-if="detail" class="detail-mask" @click="detail = null">
      <view class="detail-card" @click.stop>
        <view class="detail-head">
          <text class="detail-title">{{ copyOf(detail).name }}</text>
          <text class="detail-close" @click="detail = null">×</text>
        </view>
        <view class="detail-meta">
          <text v-if="copyOf(detail).industry" class="project-industry">{{ copyOf(detail).industry }}</text>
          <text class="detail-stake">{{ t('project.stake') }} {{ stakeOf(detail) }} GC</text>
        </view>
        <scroll-view scroll-y class="detail-body">
          <text class="detail-text">{{ copyOf(detail).summary || t('project.noSummary') }}</text>
          <view v-if="copyOf(detail).body" class="detail-md" v-html="renderMarkdown(copyOf(detail).body || '')" />
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script lang="ts" setup>
import type { CatalogProject } from '@/pages/gcc/composables/gccExchangeTrade'
import { loadCatalogProjects, loadProjectStakes } from '@/pages/gcc/composables/gccExchangeTrade'
import { localizeProject, useLocale } from '@/pages/gcc/i18n/useLocale'
import { renderMarkdown } from '@/pages/gcc/i18n/markdown'

defineOptions({ name: 'PitchCommunityProjects' })

withDefaults(defineProps<{ embedded?: boolean }>(), {
  embedded: false,
})

const { locale, t } = useLocale()

/** 链上目录里的社区项目（名称 / 简介 / 行业 / 质押量都来自合约） */
const projects = ref<CatalogProject[]>([])
/** projectId → 全链在押数量（人类可读） */
const stakes = ref<Record<string, string>>({})
const keyword = ref('')
const industry = ref('')
const loading = ref(false)
const loadError = ref('')
const detail = ref<CatalogProject | null>(null)

const hasActiveFilter = computed(() => !!keyword.value.trim() || !!industry.value)

const industries = computed(() => {
  const set = new Set<string>()
  for (const item of projects.value) {
    const name = copyOf(item).industry.trim()
    if (name)
      set.add(name)
  }
  return [...set]
})

const industryFilters = computed(() => [
  { value: '', label: t('project.all') },
  ...industries.value.map(name => ({ value: name, label: name })),
])

function copyOf(item: CatalogProject) {
  return localizeProject(item, locale.value)
}

const visibleProjects = computed(() => {
  const word = keyword.value.trim().toLowerCase()
  const picked = industry.value.trim()
  return projects.value.filter((item) => {
    const copy = copyOf(item)
    if (picked && copy.industry.trim() !== picked)
      return false
    if (!word)
      return true
    const haystack = [item.code, copy.name, copy.summary, copy.body || '', ...(item.locales || []).flatMap(row => [row.name, row.summary, row.body || ''])]
    return haystack.some(text => text.toLowerCase().includes(word))
  })
})

const totalLabel = computed(() => {
  if (loading.value && !projects.value.length)
    return t('project.loading')
  return t('project.count', { n: visibleProjects.value.length })
})

function stakeOf(item: CatalogProject): string {
  return stakes.value[item.id] || '0'
}

function openDetail(item: CatalogProject): void {
  detail.value = item
}

async function reload(): Promise<void> {
  if (loading.value)
    return
  loading.value = true
  loadError.value = ''
  try {
    const list = await loadCatalogProjects()
    projects.value = list
    // 质押量属于附加信息，读不到不影响项目列表展示
    stakes.value = await loadProjectStakes().catch(() => ({}))
  }
  catch (error: any) {
    projects.value = []
    stakes.value = {}
    loadError.value = error?.message || error?.msg || '请确认本地链节点已启动'
  }
  finally {
    loading.value = false
  }
}

watch(locale, () => {
  industry.value = ''
})

onMounted(() => {
  void reload()
})

defineExpose({ reload })
</script>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.center-page {
  @include pitch-body-font;
  box-sizing: border-box;
}

.top-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.top-bar--compact {
  justify-content: flex-end;
  margin-bottom: 10px;
}

.section-kicker {
  font-size: 15px;
  font-weight: 700;
  color: $pitch-ink;
}

.top-count {
  flex-shrink: 0;
  font-size: 12px;
  color: $pitch-muted;
}

.search-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.search-input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(120, 170, 200, 0.22);
  color: #e8f4ff;
  font-size: 13px;
}

.search-ph {
  color: rgba(150, 180, 200, 0.45);
}

.search-btn {
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  border: 1px solid rgba(46, 230, 197, 0.35);
  background: rgba(46, 230, 197, 0.1);
}

.search-btn-hover {
  opacity: 0.88;
}

.search-btn.disabled {
  opacity: 0.7;
}

.search-btn-txt {
  font-size: 13px;
  color: $pitch-cyan;
  font-weight: 600;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.filter-chip {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(120, 170, 200, 0.22);
  background: rgba(255, 255, 255, 0.03);
}

.filter-chip.active {
  border-color: rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.filter-txt {
  font-size: 12px;
  color: $pitch-muted;
  font-weight: 600;
}

.filter-chip.active .filter-txt {
  color: $pitch-cyan;
}

.skel-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.skel-card {
  min-height: 132px;
  border-radius: 16px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.04));
  background-size: 200% 100%;
  animation: shimmer 1.2s linear infinite;
}

@keyframes shimmer {
  0% { background-position: 100% 0; }
  100% { background-position: -100% 0; }
}

.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 20px;
}

.empty-title {
  font-size: 16px;
  font-weight: 650;
  color: #e8f4ff;
}

.empty-desc {
  font-size: 12px;
  color: $pitch-muted;
  text-align: center;
  line-height: 1.6;
}

.empty-btn {
  margin-top: 8px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(120, 170, 200, 0.3);
}

.empty-btn-hover {
  opacity: 0.85;
}

.empty-btn-txt {
  font-size: 13px;
  color: rgba(200, 225, 240, 0.9);
}

.card-waterfall {
  display: grid;
  grid-template-columns: 1fr;
  align-items: stretch;
  gap: 12px;
  padding-bottom: 4px;
}

.project-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 132px;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid rgba(120, 180, 220, 0.16);
  background: linear-gradient(160deg, rgba(24, 38, 52, 0.92), rgba(12, 20, 28, 0.96));
}

.project-card-hover {
  border-color: rgba(46, 230, 197, 0.4);
}

.project-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.project-name {
  flex: 1;
  font-size: 16px;
  font-weight: 700;
  color: #eaf6ff;
  line-height: 1.35;
}

.project-industry {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: $pitch-cyan;
  border: 1px solid rgba(46, 230, 197, 0.35);
  background: rgba(46, 230, 197, 0.08);
}

.project-summary {
  flex: 1;
  font-size: 12px;
  line-height: 1.65;
  max-height: 59px;
  color: rgba(176, 200, 216, 0.92);
  overflow: hidden;
}

.project-foot {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid rgba(120, 180, 220, 0.1);
}

.project-foot-label {
  font-size: 11px;
  color: $pitch-muted;
}

.project-foot-value {
  font-size: 13px;
  font-weight: 700;
  color: $pitch-cyan;
}

.detail-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(3, 6, 10, 0.72);
}

.detail-card {
  width: 100%;
  max-width: 520px;
  max-height: 72vh;
  display: flex;
  flex-direction: column;
  padding: 18px 18px 16px;
  border-radius: 18px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: linear-gradient(160deg, rgba(22, 34, 46, 0.98), rgba(10, 16, 22, 0.99));
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail-title {
  flex: 1;
  font-size: 17px;
  font-weight: 700;
  color: #eaf6ff;
  line-height: 1.4;
}

.detail-close {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  line-height: 22px;
  text-align: center;
  border-radius: 50%;
  font-size: 18px;
  color: $pitch-muted;
  border: 1px solid rgba(120, 180, 220, 0.25);
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0;
}

.detail-stake {
  font-size: 12px;
  color: $pitch-cyan;
  font-weight: 600;
}

.detail-body {
  flex: 1;
  min-height: 120px;
  max-height: 52vh;
}

.detail-text {
  font-size: 13px;
  line-height: 1.8;
  color: rgba(186, 208, 224, 0.94);
  white-space: pre-wrap;
}

.detail-md {
  display: block;
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.7;
  color: rgba(232, 238, 246, 0.94);
}

.detail-md :deep(h1),
.detail-md :deep(h2),
.detail-md :deep(h3) {
  margin: 0.6em 0 0.3em;
}

.detail-md :deep(a) {
  color: #2ee6c5;
}

@media (min-width: 640px) {
  .card-waterfall,
  .skel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
}

@media (min-width: 960px) {
  .card-waterfall,
  .skel-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }
}
</style>
