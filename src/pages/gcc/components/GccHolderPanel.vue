<template>
  <view class="holder-card">
    <text class="holder-kicker">ASSETS</text>
    <text class="holder-wallet">钱包 {{ walletLabel }}</text>
    <view class="asset-grid">
      <view class="asset-cell">
        <text class="asset-k">持有 GC</text>
        <view class="metric-row">
          <text class="asset-v">{{ heldGcc }}<text class="asset-unit">GC</text></text>
          <view class="asset-actions">
            <view class="asset-act" hover-class="asset-act-hover" @click="openDialog('deposit')">
              买入
            </view>
            <view class="asset-act" hover-class="asset-act-hover" @click="openDialog('redeem')">
              卖出
            </view>
          </view>
        </view>
      </view>
      <view class="asset-cell">
        <text class="asset-k">已质押</text>
        <view class="metric-row">
          <text class="asset-v">{{ stakedGcc }}<text class="asset-unit">GC</text></text>
          <view class="asset-actions">
            <view class="asset-act" hover-class="asset-act-hover" @click="openDialog('stake')">
              质押
            </view>
            <view class="asset-act" hover-class="asset-act-hover" @click="openDialog('unstake')">
              解押
            </view>
          </view>
        </view>
        <text class="asset-vote">当前票权 {{ voteWeight }}</text>
        <text class="asset-vote-note">当前股份占比，已解除不另计</text>
      </view>
      <view class="asset-cell">
        <text class="asset-k">我的积分</text>
        <text class="asset-v asset-v--solo">{{ assets?.points || '—' }}<text class="asset-unit">积分</text></text>
      </view>
      <view class="asset-cell asset-cell--link" hover-class="asset-cell-hover" @click="recordsOpen = true">
        <text class="asset-k">分红账户</text>
        <view class="metric-row">
          <text class="asset-v">{{ unsettledDividend }}<text class="asset-unit">USDT</text></text>
          <view class="asset-actions">
            <view class="asset-act" hover-class="asset-act-hover" @click.stop="openDialog('claim')">
              在线提现
            </view>
            <view class="asset-act" hover-class="asset-act-hover" @click.stop="onConfirmLocal">
              本地收款确认
            </view>
          </view>
        </view>
        <text class="asset-vote-note">未提现合计 · 在线 {{ onlinePending }} · 本地未确认 {{ localUnconfirmed }} · 点开看明细</text>
      </view>
    </view>

    <PitchFormModal
      :model-value="dialog != null"
      :title="dialogTitle"
      @update:model-value="onDialogVisible"
    >
      <template v-if="dialog === 'deposit' || dialog === 'redeem'">
        <input
          v-model="tradeAmount"
          class="holder-input"
          type="text"
          confirm-type="done"
          :placeholder="dialog === 'deposit' ? 'USDT 数量' : 'GC 数量'"
          :disabled="busy"
        >
        <text class="holder-hint">{{ tradeHint }}</text>
        <template v-if="dialog === 'redeem'">
          <text v-if="orders.length" class="holder-hint">股本池不够时，卖出会锁成公价卖单；未成交的挂单可以在这里撤掉。</text>
          <view v-if="orders.length" class="holder-list">
            <view v-for="item in orders" :key="`${item.side}-${item.id}`" class="holder-row">
              <view class="holder-row-main">
                <text class="holder-row-amt">{{ item.side === 'sell' ? '卖' : '买' }} {{ item.amount }} GC</text>
                <text class="holder-row-sub">{{ item.detail }}</text>
              </view>
              <view
                class="holder-mini"
                :class="{ 'holder-mini--off': busy || !item.canCancel }"
                hover-class="holder-tab-hover"
                @click="onCancelOrder(item)"
              >
                撤单
              </view>
            </view>
          </view>
          <text v-else-if="ready" class="holder-empty">没有未成交的挂单</text>
        </template>
      </template>

      <template v-else-if="dialog === 'stake'">
        <text class="holder-hint">{{ capacityHint }}</text>
        <PitchSelect
          v-if="projects.length"
          :options="projectLabels"
          :value="projectIndex"
          :disabled="busy"
          @change="onPickProject"
        >
          <view class="holder-input holder-pick">
            <text class="holder-pick-name">{{ selectedProject ? selectedProject.name : '不选项目' }}</text>
            <view class="holder-pick-side">
              <text v-if="selectedProject?.industry" class="holder-unit">{{ selectedProject.industry }}</text>
              <view class="holder-caret i-carbon-chevron-down" />
            </view>
          </view>
        </PitchSelect>
        <text v-else class="holder-hint">合约里还没有可定向投资的项目。</text>
        <text v-if="selectedProject?.summary" class="holder-hint">{{ selectedProject.summary }}</text>
        <view class="holder-fields">
          <input
            v-model="stakeAmount"
            class="holder-input"
            type="text"
            confirm-type="done"
            placeholder="GC 数量"
            :disabled="busy"
          >
          <input
            v-model="days"
            class="holder-input"
            type="text"
            confirm-type="done"
            placeholder="锁定天数"
            :disabled="busy"
          >
        </view>
      </template>

      <template v-else-if="dialog === 'claim'">
        <text class="holder-hint">{{ claimHint }}</text>
      </template>

      <template v-else>
        <text class="holder-hint">到期的普通质押可以取回。担保公司的仓位要等破产清算或创业成功。</text>
        <view v-if="positions.length" class="holder-list">
          <view v-for="item in positions" :key="item.id" class="holder-row">
            <view class="holder-row-main">
              <text class="holder-row-amt">{{ item.amount }} GC</text>
              <text class="holder-row-sub">{{ item.projectName || '未登记项目' }} · 仓位 {{ item.id }} · {{ item.unlockLabel }}</text>
            </view>
            <view
              class="holder-mini"
              :class="{ 'holder-mini--off': busy || !item.canUnstake }"
              hover-class="holder-tab-hover"
              @click="onUnstake(item)"
            >
              解押
            </view>
          </view>
        </view>
        <text v-else-if="ready" class="holder-empty">还没有质押仓位</text>
        <text v-else class="holder-empty">连接钱包后可以看到质押仓位</text>
      </template>

      <text v-if="status" class="holder-status" :class="{ 'holder-status--err': failed }">{{ status }}</text>
      <view v-if="dialog && dialog !== 'unstake'" class="holder-dialog-actions">
        <view
          class="holder-mini holder-mini--go"
          :class="{ 'holder-mini--off': busy }"
          hover-class="holder-tab-hover"
          @click="submitDialog"
        >
          {{ dialogTitle }}
        </view>
      </view>
    </PitchFormModal>

    <GccDividendRecordsModal
      v-model="recordsOpen"
      :statements="statements"
      :unsettled="unsettledDividend"
      :pending="onlinePending"
      :local-unconfirmed="localUnconfirmed"
    />
  </view>
</template>

<script lang="ts" setup>
import type { DividendStatement } from '../composables/dividendStatements'
import type { CatalogProject, HolderAssets, OpenOrderView, StakePositionView } from '../composables/gccExchangeTrade'
import { computed, onMounted, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'
import {
  addAmounts,
  confirmNativeReceipt,
  isNativeConfirmed,
  loadDividendStatements,
  localDividendAccount,
  subAmounts,
} from '../composables/dividendStatements'
import {
  cancelOpenOrder,

  claimDividend,
  depositGcc,
  depositUsesUsdtTransfer,

  loadCatalogProjects,
  loadHolderAssets,
  loadOpenOrders,
  loadStakePositions,

  parseTokenAmount,
  previewGccOut,
  previewUsdtCost,
  redeemGcc,
  stakeGcc,

  unstakeGcc,
} from '../composables/gccExchangeTrade'
import { requireChainAccess } from '../composables/useGccChainAccess'
import { shortTronAddress, tronWalletAddress, useTronWallet } from '../composables/useTronWallet'
import { localizeProject, useLocale } from '../i18n/useLocale'
import GccDividendRecordsModal from './GccDividendRecordsModal.vue'

defineOptions({ name: 'GccHolderPanel' })

const props = defineProps<{ quote: string, capacity: string }>()
const emit = defineEmits<{ done: [] }>()

type DeskTab = 'deposit' | 'redeem' | 'stake' | 'unstake' | 'claim'

const dialogLabels: Record<DeskTab, string> = {
  deposit: '买入',
  redeem: '卖出',
  stake: '质押',
  unstake: '解押',
  claim: '提现',
}

const { ready } = useTronWallet()
const dialog = ref<DeskTab | null>(null)
const tradeAmount = ref('')
const usdtTransferBuy = ref(false)
const stakeAmount = ref('')
const days = ref('7')
const busy = ref(false)
const status = ref('')
const failed = ref(false)
const assets = ref<HolderAssets | null>(null)
const localAccount = ref('—')
const localConfirmed = ref('—')
/** 本机分红报表（收支明细与本地收款确认都从这里来） */
const statements = ref<DividendStatement[]>([])
const recordsOpen = ref(false)
const positions = ref<StakePositionView[]>([])
const orders = ref<OpenOrderView[]>([])
const projects = ref<CatalogProject[]>([])
const projectIndex = ref(0)

const walletLabel = computed(() => {
  if (!ready.value || !tronWalletAddress.value)
    return '未连接'
  return shortTronAddress(tronWalletAddress.value)
})

const dialogTitle = computed(() => dialog.value ? dialogLabels[dialog.value] : '')

const heldGcc = computed(() => assets.value?.gcc ?? '—')
const stakedGcc = computed(() => assets.value?.staked ?? '—')
const usdtText = computed(() => assets.value?.usdt ?? '—')
const voteWeight = computed(() => assets.value?.share ?? '—')

const tradeHint = computed(() => {
  const quote = props.quote.trim()
  if (dialog.value === 'redeem') {
    if (!tradeAmount.value.trim())
      return '输入要卖出的 GC。股本池够付整笔就按公价到账。不够则整笔锁进公价卖单。这笔 USDT 须多于手续费，否则不能挂出。'
    if (!quote || quote === '—')
      return '等链上公价读出来后，这里会显示能兑回多少 USDT。'
    try {
      const got = previewUsdtCost(tradeAmount.value, quote)
      return `按公价 ${quote} 卖出 ${tradeAmount.value.trim()} GC。够付整笔则到账 ${got} USDT。不够则整笔挂成公价卖单；这笔少于或等于手续费时不能挂出。`
    }
    catch (error: any) {
      return error?.message || '请输入 GC 数量'
    }
  }
  if (!tradeAmount.value.trim()) {
    const balance = usdtText.value && usdtText.value !== '—' ? `钱包有 ${usdtText.value} USDT。` : ''
    return `${balance}${usdtTransferBuy.value
      ? '输入要转出的 USDT，钱包会弹出这笔转账，合约按公价把 GC 转回。'
      : '输入要支付的 USDT，合约按公价把 GC 转回。'}`
  }
  if (!quote || quote === '—')
    return '等链上公价读出来后，这里会显示能到账多少 GC。'
  try {
    const got = previewGccOut(tradeAmount.value, quote)
    const paid = tradeAmount.value.trim()
    return usdtTransferBuy.value
      ? `转入 ${paid} USDT，按公价 ${quote} 到账 ${got} GC。钱包弹出的是这笔 USDT 转账。`
      : `支付 ${paid} USDT，按公价 ${quote} 到账 ${got} GC。`
  }
  catch (error: any) {
    return error?.message || '请输入 USDT 数量'
  }
})

const { locale, t } = useLocale()
const projectLabels = computed(() => [
  t('project.none'),
  ...projects.value.map((item) => {
    const copy = localizeProject(item, locale.value)
    return copy.industry ? `${copy.name} · ${copy.industry}` : copy.name
  }),
])
const selectedProject = computed(() => projectIndex.value > 0 ? projects.value[projectIndex.value - 1] ?? null : null)

/** 在线待提现（链上 pending） */
const onlinePending = computed(() => assets.value?.pending ?? '—')

/** 本地已记入但还没确认收款的金额 = 本地已记入 − 已确认收款 */
const localUnconfirmed = computed(() => subAmounts(localAccount.value, localConfirmed.value))

/** 卡片上只显示未提现合计：在线待提现 + 本地未确认收款 */
const unsettledDividend = computed(() => addAmounts(onlinePending.value, localUnconfirmed.value))

const claimHint = computed(() => {
  const pending = assets.value?.pending
  if (!pending)
    return '待提现分红读取后可以领到当前钱包。'
  if (pending === '0')
    return '待提现 0 USDT。有分红记入后，可以一次性领到当前钱包。'
  return `待提现 ${pending} USDT，提现后打进当前钱包。`
})

const capacityHint = computed(() => {
  const cap = props.capacity.trim()
  const base = '单笔至少 1 GC。普通质押到期可解押；担保公司的质押要等破产清算或创业成功。'
  if (!cap || cap === '—')
    return `剩余可质押量读取中。${base}`
  return `剩余可质押 ${cap} GC。${base}`
})

function openDialog(next: DeskTab): void {
  if (busy.value)
    return
  dialog.value = next
  status.value = ''
  failed.value = false
}

function closeDialog(): void {
  if (busy.value)
    return
  dialog.value = null
  status.value = ''
  failed.value = false
}

function onDialogVisible(open: boolean): void {
  if (!open)
    closeDialog()
}

function finishOk(title: string): void {
  dialog.value = null
  status.value = ''
  failed.value = false
  uni.showToast({ title, icon: 'none' })
}

function submitDialog(): void {
  if (dialog.value === 'deposit')
    onDeposit()
  else if (dialog.value === 'redeem')
    onRedeem()
  else if (dialog.value === 'stake')
    void onStake()
  else if (dialog.value === 'claim')
    void onClaim()
}

function capacityRaw(): bigint | null {
  const cap = props.capacity.trim()
  if (!cap || cap === '—')
    return null
  if (cap === '0')
    return 0n
  try {
    return parseTokenAmount(cap)
  }
  catch {
    return null
  }
}

async function refreshBuyMode(): Promise<void> {
  try {
    usdtTransferBuy.value = await depositUsesUsdtTransfer()
  }
  catch {
    usdtTransferBuy.value = false
  }
}

async function reload(): Promise<void> {
  void refreshBuyMode()
  try {
    projects.value = await loadCatalogProjects()
    if (projectIndex.value > projects.value.length)
      projectIndex.value = 0
  }
  catch {
    projects.value = []
  }
  const owner = tronWalletAddress.value.trim()
  try {
    statements.value = await loadDividendStatements(owner)
    const local = localDividendAccount(statements.value, owner)
    localAccount.value = local.account
    localConfirmed.value = local.confirmed
  }
  catch {
    statements.value = []
    localAccount.value = '—'
    localConfirmed.value = '—'
  }
  if (!ready.value || !owner) {
    assets.value = null
    positions.value = []
    orders.value = []
    return
  }
  try {
    assets.value = await loadHolderAssets(owner)
  }
  catch {
    assets.value = null
  }
  try {
    positions.value = await loadStakePositions(owner)
  }
  catch {
    positions.value = []
  }
  try {
    orders.value = await loadOpenOrders(owner)
  }
  catch {
    orders.value = []
  }
}

function onPickProject(event: { detail?: { value?: string | number } }): void {
  const next = Number(event.detail?.value ?? 0)
  projectIndex.value = Number.isFinite(next) ? next : 0
}

/**
 * 本地结算走线下现金：点「本地收款确认」= 一次性确认所有还没确认的本地分红已收到现金，
 * 记进本机（按钱包地址存），不碰链上余额。
 */
async function onConfirmLocal(): Promise<void> {
  const owner = tronWalletAddress.value.trim()
  if (!owner) {
    uni.showToast({ title: '请先连接钱包', icon: 'none' })
    return
  }
  const todo = statements.value.filter(item => item.native && !isNativeConfirmed(owner, item.id))
  if (!todo.length) {
    uni.showToast({ title: '没有待确认的本地收款', icon: 'none' })
    return
  }
  const total = localUnconfirmed.value
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '确认本地收款',
      content: `本地结算是线下现金，确认已收到 ${total} USDT 的本地分红？确认后计入「已确认收款」。`,
      confirmText: '确认收款',
      cancelText: '取消',
      success: result => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed)
    return
  try {
    for (const item of todo)
      confirmNativeReceipt(owner, item.id)
    await reload()
    emit('done')
    uni.showToast({ title: `已确认 ${todo.length} 笔本地收款`, icon: 'none' })
  }
  catch (error: any) {
    uni.showToast({ title: error?.message || '确认失败', icon: 'none' })
  }
}

async function runTrade(action: 'deposit' | 'redeem'): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    const report = (text: string) => {
      status.value = text
    }
    if (action === 'deposit')
      await depositGcc(tradeAmount.value, report)
    else
      await redeemGcc(tradeAmount.value, report)
    finishOk(action === 'deposit' ? '买入成功' : '卖出成功')
    await reload()
    emit('done')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '交易失败'
  }
  finally {
    busy.value = false
  }
}

function onDeposit(): void {
  void runTrade('deposit')
}

function onRedeem(): void {
  void runTrade('redeem')
}

async function onStake(): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  if (!(await requireChainAccess()))
    return
  const room = capacityRaw()
  if (room === 0n) {
    failed.value = true
    status.value = '当前没有可质押额度。额度来自股本缺口，缺口用完后才能质押'
    return
  }
  busy.value = true
  try {
    if (room != null) {
      const want = parseTokenAmount(stakeAmount.value)
      if (want > room)
        throw new Error('超过剩余可质押量')
    }
    const project = selectedProject.value
    await stakeGcc(stakeAmount.value, days.value, project?.id ?? '', (text) => {
      status.value = text
    })
    finishOk(project ? `已定向投资 ${localizeProject(project, locale.value).name}` : '质押成功')
    await reload()
    emit('done')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '质押失败'
  }
  finally {
    busy.value = false
  }
}

async function onClaim(): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  if (!(await requireChainAccess()))
    return
  if (!assets.value || assets.value.pending === '0') {
    failed.value = true
    status.value = '当前没有可提现的分红'
    return
  }
  busy.value = true
  try {
    await claimDividend((text) => {
      status.value = text
    })
    finishOk('提现成功')
    await reload()
    emit('done')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '提现失败'
  }
  finally {
    busy.value = false
  }
}

async function onCancelOrder(item: OpenOrderView): Promise<void> {
  if (busy.value || !item.canCancel)
    return
  failed.value = false
  status.value = ''
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await cancelOpenOrder(item, (text) => {
      status.value = text
    })
    finishOk(item.side === 'sell' ? '卖单已撤，GC 回到钱包' : '买单已撤，USDT 回到钱包')
    await reload()
    emit('done')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '撤单失败'
  }
  finally {
    busy.value = false
  }
}

async function onUnstake(item: StakePositionView): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''
  if (!item.canUnstake) {
    failed.value = true
    status.value = item.guarantorLock
      ? '这笔是担保锁定，要等破产清算或创业成功'
      : '还没到可解押时间'
    return
  }
  if (!(await requireChainAccess()))
    return
  busy.value = true
  try {
    await unstakeGcc(item.id, (text) => {
      status.value = text
    })
    finishOk('解押成功')
    await reload()
    emit('done')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '解押失败'
  }
  finally {
    busy.value = false
  }
}

watch([tronWalletAddress, ready], () => {
  void reload()
})

onMounted(() => {
  void reload()
})

defineExpose({ reload })
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.holder-card {
  @include pitch-card;
  padding: 16px;
  margin-bottom: 18px;
}

.holder-kicker {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: $pitch-faint;
}

.holder-wallet {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: $pitch-muted;
}

.asset-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

@media (max-width: 720px) {
  .asset-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.asset-cell {
  padding: 12px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(120, 180, 220, 0.12);
}

.asset-cell--link {
  cursor: pointer;
}

.asset-cell-hover {
  border-color: rgba(46, 230, 197, 0.45);
}

.asset-k {
  display: block;
  font-size: 11px;
  color: $pitch-muted;
}

.metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-top: 8px;
}

.asset-actions {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.asset-act {
  flex-shrink: 0;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.5);
  background: rgba(46, 230, 197, 0.12);
  color: #e7fff8;
  font-size: 12px;
  font-weight: 650;
  line-height: 18px;
  letter-spacing: 0.04em;
}

.asset-act-hover {
  background: rgba(46, 230, 197, 0.28);
}

.asset-v {
  display: block;
  min-width: 0;
  flex: 1;
  font-size: 16px;
  font-weight: 650;
  color: $pitch-ink;
  word-break: break-all;
}

.asset-v--solo {
  margin-top: 8px;
}

.asset-unit {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: $pitch-muted;
}

.asset-vote {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.4;
  color: $pitch-ink;
  word-break: break-all;
}

.asset-vote-note {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: $pitch-muted;
}

.holder-dialog-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.holder-mini {
  flex-shrink: 0;
  min-width: 72px;
  padding: 8px 14px;
  border-radius: 8px;
  text-align: center;
  font-size: 13px;
  font-weight: 650;
  color: $pitch-ink;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.holder-mini--go {
  min-width: 88px;
}

.holder-mini--off {
  opacity: 0.45;
}

.holder-tab-hover,
.holder-btn-hover {
  opacity: 0.85;
}

.holder-fields {
  display: grid;
  grid-template-columns: 1.4fr 0.8fr;
  gap: 10px;
}

.holder-input {
  width: 100%;
  height: 42px;
  margin-top: 12px;
  padding: 0 12px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(0, 0, 0, 0.25);
  color: $pitch-ink;
  font-size: 15px;
}

.holder-fields .holder-input {
  margin-top: 12px;
}

.holder-pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
}

.holder-pick-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.holder-pick-side {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.holder-unit {
  font-size: 12px;
  color: $pitch-muted;
}

.holder-caret {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-faint;
}

.holder-hint,
.holder-empty {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: $pitch-muted;
}

.holder-btn {
  text-align: center;
  padding: 11px 0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 650;
}

.holder-btn--in {
  margin-top: 12px;
  background: #2ee6c5;
  color: #06221c;
}

.holder-btn--out {
  border: 1px solid rgba(46, 230, 197, 0.45);
  color: #2ee6c5;
}

.holder-btn--small {
  flex-shrink: 0;
  min-width: 72px;
  margin-top: 0;
  padding: 8px 12px;
}

.holder-btn--busy {
  opacity: 0.55;
}

.holder-list {
  margin-top: 8px;
}

.holder-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
}

.holder-row-amt {
  display: block;
  font-size: 14px;
  font-weight: 650;
  color: $pitch-ink;
}

.holder-row-sub {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: $pitch-muted;
}

.holder-status {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.5;
  color: #2ee6c5;
}

.holder-status--err {
  color: #f87171;
}
</style>
