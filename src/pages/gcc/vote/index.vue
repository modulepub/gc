<template>
  <GccSubShell title="人类决议 · 固定类型" kicker="HUMAN RESOLUTION" back-text="返回项目">
    <text class="gcc-note">
      本期链上特殊投票是破产、创业成功和终止服务公司。计票看质押：可解除时间晚于截至，这样的在押至少 1 GC，一个地址一票。钱包里有 GC 不等于有票。名称和正文以链上事件记录，按 key 分版本。自定义议题和项目备案不进本期合约。
    </text>
    <view class="content-bar">
      <view class="content-btn" hover-class="sub-tab-hover" @click="createOpen = true">发起投票</view>
      <view class="content-btn" hover-class="sub-tab-hover" @click="contentOpen = true">发布 / 修订投票内容</view>
    </view>
    <view class="type-grid">
      <view v-for="t in specialTypes" :key="t.code" class="type-card">
        <text class="type-code">{{ t.code }}</text>
        <text class="type-name">{{ t.label }}</text>
        <text class="type-desc">{{ t.desc }}</text>
      </view>
    </view>
    <view class="docs">
      <view class="docs-head">
        <text class="docs-title">投票内容</text>
        <view class="docs-refresh" hover-class="sub-tab-hover" @click="loadDocs">{{ docsLoading ? '读取中' : '刷新' }}</view>
      </view>
      <text v-if="docsError" class="docs-err">{{ docsError }}</text>
      <view v-for="g in docGroups" :key="g.key" class="doc-card">
        <view class="doc-top">
          <text class="doc-title">{{ g.latest.title }}</text>
          <text class="doc-status" :class="g.latest.status === 'active' ? 'doc-status--on' : 'doc-status--pass'">{{ g.latest.status === 'active' ? '投票中' : '通过' }}</text>
        </view>
        <text class="doc-meta">{{ g.latest.authorName || g.latest.author }} · v{{ g.latest.version }}</text>
        <text class="doc-body">{{ g.latest.body }}</text>
        <view v-if="g.history.length" class="doc-history-toggle" hover-class="sub-tab-hover" @click="toggleHistory(g.key)">
          {{ expanded[g.key] ? '收起历史' : `历史版本（${g.history.length}）` }}
        </view>
        <view v-if="expanded[g.key]" class="doc-history">
          <view v-for="h in g.history" :key="h.key + '-' + h.version" class="doc-history-item">
            <view class="doc-top">
              <text class="doc-history-title">{{ h.title }}</text>
              <text class="doc-history-version">v{{ h.version }} · {{ h.status === 'passed' ? '通过' : '投票中' }}</text>
            </view>
            <text class="doc-body">{{ h.body }}</text>
          </view>
        </view>
      </view>
      <text v-if="!docsLoading && !docGroups.length" class="docs-empty">暂无投票中或通过的文档。</text>
    </view>
    <view class="gcc-list">
      <text v-for="line in apis" :key="line" class="gcc-li">{{ line }}</text>
    </view>
    <text class="gcc-foot">终止服务公司只能在创业成功之后发起。通过后该地址失去身份，合约不写入新地址。资产交接由社区监管委员会在现实中办理。</text>
    <GccVoteContentModal v-model="contentOpen" @published="loadDocs" />
    <GccCreateVoteModal v-model="createOpen" @created="loadDocs" />
  </GccSubShell>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import GccSubShell from '../components/GccSubShell.vue'
import GccVoteContentModal from '../components/GccVoteContentModal.vue'
import GccCreateVoteModal from '../components/GccCreateVoteModal.vue'
import { CHAIN_VOTE_TYPE, CHAIN_VOTE_TYPE_LABEL, VENTURE_PROPOSE_RULES } from '../constants/governance'
import { loadDocumentEvents, type VoteDocument } from '../composables/gccExchangeTrade'

definePage({
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: 'GC · 人类决议',
    navigationBarBackgroundColor: '#060a0e',
    navigationBarTextStyle: 'white',
    backgroundColor: '#060a0e',
  },
})

const contentOpen = ref(false)
const createOpen = ref(false)
type DocGroup = { key: string, latest: VoteDocument, history: VoteDocument[] }
const docGroups = ref<DocGroup[]>([])
const expanded = ref<Record<string, boolean>>({})
const docsLoading = ref(false)
const docsError = ref('')

function toggleHistory(key: string): void {
  expanded.value[key] = !expanded.value[key]
}

async function loadDocs(): Promise<void> {
  docsLoading.value = true
  docsError.value = ''
  try {
    const all = await loadDocumentEvents()
    const byKey = new Map<string, VoteDocument[]>()
    for (const d of all) {
      const list = byKey.get(d.key) || []
      list.push(d)
      byKey.set(d.key, list)
    }
    docGroups.value = [...byKey.entries()].map(([key, list]) => {
      list.sort((a, b) => b.version - a.version)
      return { key, latest: list[0], history: list.slice(1) }
    }).sort((a, b) => b.latest.version - a.latest.version)
  }
  catch (error: any) {
    docsError.value = error?.message || '读取失败'
  }
  finally {
    docsLoading.value = false
  }
}

onMounted(loadDocs)

const specialTypes = [
  {
    code: CHAIN_VOTE_TYPE.BANKRUPTCY,
    label: CHAIN_VOTE_TYPE_LABEL[CHAIN_VOTE_TYPE.BANKRUPTCY],
    desc: 'proposeBankruptcy；公价卖单挂满 1 年仍未兑付。地址一人一票，质押解锁期须晚于投票截至',
  },
  {
    code: CHAIN_VOTE_TYPE.VENTURE,
    label: CHAIN_VOTE_TYPE_LABEL[CHAIN_VOTE_TYPE.VENTURE],
    desc: `proposeVenture；发起须${VENTURE_PROPOSE_RULES.equityPoolFull}。不能和破产或终止服务公司同时开着`,
  },
  {
    code: CHAIN_VOTE_TYPE.TERMINATE_PROXY,
    label: CHAIN_VOTE_TYPE_LABEL[CHAIN_VOTE_TYPE.TERMINATE_PROXY],
    desc: 'proposeTerminateProxy；只能在创业成功后发起。通过后服务公司地址清空，不写入新地址',
  },
]

const apis = [
  'proposeBankruptcy · proposeVenture · proposeTerminateProxy',
  '投票固定 7 天。同一类型结束后锁定 7 天',
  '赞成多于反对且发起条件仍成立，才执行',
]
</script>

<style lang="scss" scoped>
.docs {
  margin: 14px 0;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.14);
  background: rgba(0, 0, 0, 0.2);
}

.docs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.docs-title {
  font-size: 14px;
  font-weight: 700;
  color: #e8f4ff;
}

.docs-refresh {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid rgba(46, 230, 197, 0.35);
  font-size: 12px;
  color: #2ee6c5;
}

.docs-err {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #f87171;
}

.doc-card {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.03);
}

.doc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.doc-title {
  flex: 1;
  font-size: 14px;
  font-weight: 650;
  color: #e8f4ff;
}

.doc-status {
  flex: none;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 999px;
}

.doc-status--on {
  color: #2ee6c5;
  border: 1px solid rgba(46, 230, 197, 0.4);
}

.doc-status--pass {
  color: #93c5fd;
  border: 1px solid rgba(147, 197, 253, 0.4);
}

.doc-meta {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: #7a9bb5;
}

.doc-body {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.55;
  color: #cfe3f2;
  white-space: pre-wrap;
}

.doc-history-toggle {
  display: inline-block;
  margin-top: 8px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(120, 180, 220, 0.25);
  font-size: 11px;
  color: #93c5fd;
}

.doc-history {
  margin-top: 8px;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
  padding-top: 4px;
}

.doc-history-item {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.18);
}

.doc-history-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #cfe3f2;
}

.doc-history-version {
  flex: none;
  font-size: 11px;
  color: #7a9bb5;
}

.docs-empty {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #7a9bb5;
}

.content-bar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.content-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
}

.gcc-note,
.gcc-foot {
  display: block;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.type-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin: 14px 0;
}

@media (min-width: 560px) {
  .type-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.type-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.14);
  background: rgba(0, 0, 0, 0.2);
}

.type-code {
  font-size: 11px;
  color: #2ee6c5;
  font-weight: 700;
}

.type-name {
  display: block;
  margin-top: 4px;
  font-size: 15px;
  font-weight: 650;
  color: #e8f4ff;
}

.type-desc {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #7a9bb5;
  line-height: 1.45;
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
