<template>
  <view class="borrow">
    <view class="borrow-head">
      <text class="borrow-title">{{ mode === 'proxy' ? '借用股本' : '审批借用' }}</text>
      <text class="borrow-sub">{{ hint }}</text>
    </view>
    <view v-if="mode === 'proxy'" class="borrow-btn" hover-class="borrow-btn-hover" @click="onOpenRequest">
      申请借用
    </view>
    <view v-if="items.length" class="borrow-list">
      <view v-for="item in items" :key="item.id" class="borrow-row">
        <view class="borrow-main">
          <text class="borrow-amt">{{ item.amount }} USDT</text>
          <text class="borrow-meta">申请 {{ item.id }} · 截至 {{ item.deadlineLabel }} · 赞成 {{ item.yesVotes }} / 反对 {{ item.noVotes }}</text>
          <text class="borrow-meta">{{ statusOf(item) }}</text>
          <text v-if="actingId === item.id && status" class="borrow-status" :class="{ 'borrow-status--err': failed }">{{ status }}</text>
        </view>
        <view v-if="mode === 'proxy' && item.ready" class="borrow-actions">
          <view class="borrow-mini" hover-class="borrow-btn-hover" @click="onExecute(item.id)">执行</view>
        </view>
        <view v-else-if="mode === 'vote' && item.open" class="borrow-actions">
          <view class="borrow-mini" hover-class="borrow-btn-hover" @click="onVote(item.id, true)">赞成</view>
          <view class="borrow-mini borrow-mini--no" hover-class="borrow-btn-hover" @click="onVote(item.id, false)">反对</view>
        </view>
      </view>
    </view>
    <text v-else class="borrow-empty">还没有借用申请</text>
    <text v-if="status && open" class="borrow-status" :class="{ 'borrow-status--err': failed }">{{ status }}</text>

    <PitchFormModal :model-value="open" title="借用股本" @update:model-value="onVisible">
      <text class="borrow-sub">当前可借 {{ borrowable }} USDT。投票固定 7 天。通过后资金进入服务公司；还没有合格质押时，7 天后可以直接执行。</text>
      <input v-model="amount" class="borrow-input" type="text" placeholder="借用 USDT 数量" :disabled="busy">
      <text class="borrow-sub">可选：同时把标题和正文绑到这场借用投票。不填就只发起投票，之后可在投票页补内容。</text>
      <input v-model="docTitle" class="borrow-input" type="text" placeholder="投票标题（可选，≤120 字节）" :disabled="busy" maxlength="120">
      <textarea v-model="docBody" class="borrow-area" placeholder="投票正文（可选，≤1000 汉字）" :disabled="busy" maxlength="3000" />
      <input v-model="docName" class="borrow-input" type="text" placeholder="发起人账户名（可选，自述）" :disabled="busy" maxlength="60">
      <text v-if="status && open" class="borrow-status" :class="{ 'borrow-status--err': failed }">{{ status }}</text>
      <view class="borrow-foot">
        <view class="borrow-mini" :class="{ 'borrow-mini--off': busy }" hover-class="borrow-btn-hover" @click="onRequest">
          提交申请
        </view>
      </view>
    </PitchFormModal>
  </view>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import { requireChainAccess } from '../composables/useGccChainAccess'
import {
  executeEquityWithdraw,
  explainEquityError,
  loadCurrentVoteId,
  loadEquityWithdrawals,
  proxyApplyBlockReason,
  publishVoteDocument,
  requestEquityWithdraw,
  voteEquityWithdraw,
  type EquityWithdrawView,
} from '../composables/gccExchangeTrade'

defineOptions({ name: 'GccEquityBorrow' })

const props = defineProps<{ mode: 'proxy' | 'vote' }>()

const hint = props.mode === 'proxy'
  ? '写下数量。投票固定 7 天，人数在申请时锁定。剩下的票改变不了结果时，投票立刻结束。'
  : '赞成或反对都是地址一票。资格在申请时锁定。结果确定后投票立刻结束，通过则马上拨付。'

const open = ref(false)
const amount = ref('')
const docTitle = ref('')
const docBody = ref('')
const docName = ref('')
const borrowable = ref('—')
const items = ref<EquityWithdrawView[]>([])
const busy = ref(false)
const actingId = ref('')
const status = ref('')
const failed = ref(false)

function statusOf(item: EquityWithdrawView): string {
  if (item.executed)
    return '已拨给服务公司'
  if (item.closed)
    return '未通过'
  if (item.ready)
    return '已到截至，可以执行'
  return '投票中'
}

function onVisible(next: boolean): void {
  if (!busy.value)
    open.value = next
}

async function reload(): Promise<void> {
  try {
    const data = await loadEquityWithdrawals()
    borrowable.value = data.borrowable
    items.value = data.items
  }
  catch (error) {
    borrowable.value = '—'
    status.value = explainEquityError(error)
    failed.value = true
  }
}

function toastEquity(error: unknown): void {
  uni.showToast({ title: explainEquityError(error), icon: 'none' })
}

async function onOpenRequest(): Promise<void> {
  if (!(await requireChainAccess()))
    return
  try {
    const reason = await proxyApplyBlockReason()
    if (!reason.startsWith('当前钱包已经是服务公司')) {
      uni.showToast({ title: reason, icon: 'none' })
      return
    }
    open.value = true
  }
  catch (error) {
    toastEquity(error)
  }
}

async function onRequest(): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await requestEquityWithdraw(amount.value, (text) => {
      status.value = text
    })
    const id = await loadCurrentVoteId(4)
    const title = docTitle.value.trim()
    const body = docBody.value.trim()
    const name = docName.value.trim() || '服务公司'
    amount.value = ''
    docTitle.value = ''
    docBody.value = ''
    docName.value = ''
    open.value = false
    failed.value = false
    status.value = ''
    uni.showToast({ title: '已提交借用申请', icon: 'none' })
    if (title && body && id && id !== '0') {
      try {
        await publishVoteDocument('borrow-' + id, 4, id, name, title, body, (text) => {
          status.value = text
        })
      }
      catch (error: any) {
        uni.showToast({ title: '申请已提交，内容绑定失败：' + (error?.message || '未知错误'), icon: 'none' })
      }
    }
    await reload()
  }
  catch (error) {
    failed.value = true
    status.value = explainEquityError(error)
    toastEquity(error)
  }
  finally {
    busy.value = false
  }
}

async function onVote(id: string, yes: boolean): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  actingId.value = id
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await voteEquityWithdraw(id, yes, (text) => {
      status.value = text
    })
    status.value = ''
    actingId.value = ''
    uni.showToast({ title: yes ? '已投赞成' : '已投反对', icon: 'none' })
    await reload()
  }
  catch (error) {
    failed.value = true
    status.value = explainEquityError(error)
    toastEquity(error)
  }
  finally {
    busy.value = false
  }
}

async function onExecute(id: string): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  actingId.value = id
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await executeEquityWithdraw(id, (text) => {
      status.value = text
    })
    status.value = ''
    actingId.value = ''
    uni.showToast({ title: '借用已执行', icon: 'none' })
    await reload()
  }
  catch (error) {
    failed.value = true
    status.value = explainEquityError(error)
    toastEquity(error)
  }
  finally {
    busy.value = false
  }
}

onMounted(() => {
  void reload()
})
</script>

<style lang="scss" scoped>
.borrow-head {
  margin-bottom: 10px;
}

.borrow-title {
  display: block;
  font-size: 15px;
  font-weight: 650;
  color: #e8f4ff;
}

.borrow-sub,
.borrow-empty,
.borrow-meta {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: #7a9bb5;
}

.borrow-btn,
.borrow-mini {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 8px;
  text-align: center;
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.borrow-btn-hover {
  opacity: 0.85;
}

.borrow-list {
  margin-top: 12px;
}

.borrow-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
}

.borrow-main {
  min-width: 0;
}

.borrow-amt {
  display: block;
  font-size: 14px;
  font-weight: 650;
  color: #e8f4ff;
}

.borrow-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.borrow-mini--no {
  border-color: rgba(248, 113, 113, 0.45);
  background: rgba(248, 113, 113, 0.1);
}

.borrow-mini--off {
  opacity: 0.45;
}

.borrow-area {
  width: 100%;
  margin-top: 8px;
  padding: 9px 10px;
  box-sizing: border-box;
  min-height: 96px;
  border-radius: 8px;
  border: 1px solid rgba(120, 180, 220, 0.18);
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #e8f4ff;
}

.borrow-input {
  width: 100%;
  height: 42px;
  margin-top: 12px;
  padding: 0 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(0, 0, 0, 0.25);
  color: #e8f4ff;
  font-size: 15px;
}

.borrow-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.borrow-status {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.45;
  color: #2ee6c5;
}

.borrow-status--err {
  color: #f87171;
}
</style>
