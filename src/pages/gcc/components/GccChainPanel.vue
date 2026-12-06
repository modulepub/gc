<template>
  <view class="chain-panel">
    <view v-if="!embedded" class="chain-hero">
      <text class="chain-hero-kicker">ON-CHAIN</text>
      <text class="chain-hero-title">{{ GCC_BRAND }}</text>
      <text class="chain-hero-sub">{{ GCC_SUB }}</text>
    </view>

    <view class="chain-card">
      <view class="chain-card-top">
        <view class="chain-card-top-main">
          <text class="chain-card-eyebrow">LEDGER</text>
          <text class="chain-card-title">公共统计</text>
        </view>
        <view
          class="chain-refresh-btn"
          :class="{ 'chain-refresh-btn--busy': loading }"
          hover-class="chain-refresh-btn-hover"
          @click="refresh"
        >
          <view class="chain-refresh-btn-icon i-carbon-renew" :class="{ spin: loading }" />
        </view>
      </view>

      <view class="chain-meta">
        <text class="chain-meta-k">兑换合约</text>
        <text class="chain-meta-v mono">{{ stats.exchange || '未配置' }}</text>
      </view>

      <view class="stat-grid">
        <view
          v-for="cell in statCells"
          :key="cell.key"
          class="stat-cell"
          :class="{ 'stat-cell--link': cell.link }"
          :hover-class="cell.link ? 'stat-cell-hover' : 'none'"
          @click="onCellClick(cell)"
        >
          <view class="stat-head">
            <text class="stat-k">{{ cell.label }}</text>
            <view
              v-if="cell.key === 'equity'"
              class="stat-donate"
              hover-class="stat-donate-hover"
              @click.stop="openFundModal"
            >
              捐赠
            </view>
          </view>
          <text class="stat-v">
            {{ cell.value }}<text v-if="cell.unit" class="stat-unit">{{ cell.unit }}</text>
          </text>
          <view v-if="cell.link" class="stat-link">
            <text class="stat-link-txt">财务报表</text>
            <view class="stat-link-arrow i-carbon-arrow-right" />
          </view>
        </view>
      </view>

      <text v-if="stats.error" class="chain-foot chain-foot--err">{{ stats.error }}</text>
      <text v-else class="chain-foot">数据来自所选节点只读查询，可与 TronScan 交叉核对。</text>
      <text v-if="walletHost" class="chain-foot" :class="{ 'chain-foot--err': walletHost !== siteHost }">
        钱包节点 {{ walletHost }} · 本站 {{ siteHost }}{{ walletHost === siteHost ? '' : '（不一致会导致钱包拒绝签名）' }}
      </text>
      <text v-if="getBlockOk === false" class="chain-foot chain-foot--err">
        节点没有映射 /wallet/getblock（Quickstart 原生返回 405），TronLink 会拒绝签名：请重启 node chain/scripts/local-tron-proxy.mjs
      </text>
    </view>

    <PitchFormModal :model-value="donateOpen" title="捐赠金额" @update:model-value="onDonateVisible">
      <text class="donate-modal-hint">捐赠的 USDT 全额进入链上股本池，可附一句留言，账单里会显示「捐赠」。</text>
      <text class="donate-modal-addr mono">{{ donationAddress }}</text>
      <text class="donate-modal-node">由 TronLink 弹窗签名确认后才会扣款。</text>
      <input
        v-model="donateAmount"
        class="donate-modal-input"
        type="text"
        placeholder="捐赠金额 USDT"
        :disabled="donateBusy"
      >
      <input
        v-model="donateNote"
        class="donate-modal-input"
        type="text"
        :maxlength="60"
        placeholder="留言（选填）"
        :disabled="donateBusy"
      >
      <text v-if="donateStatus" class="donate-modal-status">{{ donateStatus }}</text>
      <view class="donate-modal-foot">
        <view class="donate-give" :class="{ 'donate-give--off': donateBusy }" @click="submitDonate">
          <text class="donate-give-txt">{{ donateBusy ? '提交中…' : '确认捐赠' }}</text>
        </view>
      </view>
    </PitchFormModal>

    <GccEquityFundModal
      v-model="fundOpen"
      :address="donationAddress"
      :qr="donationQr"
      @donate="openDonate"
      @leaderboard="goLeaderboard"
    />

    <GccDividendStatementsModal v-model="ledgerOpen" :chain-total="stats.totalHistoricalDividends" />
  </view>
</template>

<script lang="ts" setup>
import QRCode from 'qrcode'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import { donateToEquityPool } from '../composables/gccExchangeTrade'
import { requireChainAccess } from '../composables/useGccChainAccess'
import { useGccChainStats } from '../composables/useGccChainStats'
import { getEffectiveTronFullHost, useTronNode } from '../composables/useTronNode'
import { GCC_BRAND, GCC_SUB } from '../constants/menu'
import GccDividendStatementsModal from './GccDividendStatementsModal.vue'
import GccEquityFundModal from './GccEquityFundModal.vue'

defineOptions({ name: 'GccChainPanel' })

withDefaults(defineProps<{ embedded?: boolean }>(), {
  embedded: false,
})

const { stats, loading, refresh } = useGccChainStats()
const { activeNetwork } = useTronNode()

/** 钱包实际连的节点，用来判断为什么 TronLink 不肯签名 */
const walletHost = ref('')
const siteHost = ref('')
/** 节点是否映射了 TronLink 签名前必查的 /wallet/getblock（Quickstart 原生返回 405） */
const getBlockOk = ref<boolean | null>(null)

function readWalletHost(): void {
  siteHost.value = String(getEffectiveTronFullHost() || '').replace(/\/+$/, '')
  // #ifdef H5
  const tw = (window as any).tronWeb
  walletHost.value = String(tw?.fullNode?.host || '').replace(/\/+$/, '')
  // #endif
}

let getBlockTimer: ReturnType<typeof setInterval> | null = null

async function probeGetBlock(): Promise<void> {
  const base = siteHost.value
  if (!base)
    return
  try {
    const res = await fetch(`${base}/wallet/getblock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
    getBlockOk.value = res.ok
  }
  catch {
    getBlockOk.value = false
  }
}

onMounted(() => {
  readWalletHost()
  void probeGetBlock()
  const timer = setInterval(readWalletHost, 3000)
  getBlockTimer = setInterval(() => void probeGetBlock(), 10000)
  onUnmounted(() => {
    clearInterval(timer)
    if (getBlockTimer)
      clearInterval(getBlockTimer)
  })
})

/** 股本池捐款地址：优先取环境变量，没配就用链上服务公司地址 */
const donationAddress = computed(() => {
  const configured = String(import.meta.env.VITE_DONATION_ADDRESS || '').trim()
  if (configured)
    return configured
  const operator = String(stats.value.proxy || '').trim()
  return operator && operator !== '—' ? operator : ''
})

const donationQr = ref('')

watch(donationAddress, async (address) => {
  if (!address) {
    donationQr.value = ''
    return
  }
  try {
    donationQr.value = await QRCode.toDataURL(address, { width: 260, margin: 1 })
  }
  catch {
    donationQr.value = ''
  }
}, { immediate: true })

const donateOpen = ref(false)
const donateAmount = ref('')
const donateNote = ref('')
const donateBusy = ref(false)
const donateStatus = ref('')

/** 股本池卡片改成弹窗：点「捐赠」按钮先看收款地址与二维码，再进金额表单 */
const fundOpen = ref(false)

function openFundModal(): void {
  if (!donationAddress.value) {
    uni.showToast({ title: '还没有捐款地址', icon: 'none' })
    return
  }
  fundOpen.value = true
}

function openDonate(): void {
  if (!donationAddress.value) {
    uni.showToast({ title: '还没有捐款地址', icon: 'none' })
    return
  }
  donateStatus.value = ''
  donateOpen.value = true
}

function onDonateVisible(next: boolean): void {
  if (!donateBusy.value)
    donateOpen.value = next
}

/** 钱包没切到本地节点时，交易组不出来也不弹签名，这里给出可操作提示 */
function describeDonateError(error: unknown): string {
  if (error instanceof Error)
    return error.message
  if (typeof error === 'string')
    return error
  const detail = error as { code?: number, message?: string, msg?: string } | null
  if (detail?.code === 4001)
    return '你在 TronLink 里取消了签名'
  return detail?.message || detail?.msg || '未提交交易，请确认 TronLink 已连接且节点正确'
}

async function submitDonate(): Promise<void> {
  if (donateBusy.value)
    return
  donateBusy.value = true
  donateStatus.value = ''
  try {
    if (!(await requireChainAccess())) {
      donateStatus.value = '请先在 TronLink 里登录并授权钱包'
      return
    }
    await donateToEquityPool(donateAmount.value, donateNote.value, (text) => {
      donateStatus.value = text
    })
    donateOpen.value = false
    donateAmount.value = ''
    donateNote.value = ''
    uni.showToast({ title: '已捐入股本池', icon: 'none' })
    refresh()
  }
  catch (error) {
    donateStatus.value = describeDonateError(error)
  }
  finally {
    donateBusy.value = false
  }
}

function goLeaderboard(): void {
  uni.navigateTo({ url: '/pages/gcc/donations/index' })
}

watch(() => activeNetwork.value?.id, () => {
  refresh()
})

const equityCell = computed(() => {
  const pool = stats.value.equityPool
  const gap = stats.value.equityGap
  if (!pool || pool === '—' || !gap || gap === '—')
    return '—'
  return `${pool}/${gap}`
})

interface StatCell {
  key: string
  label: string
  value: string
  unit: string
  /** 点开要看明细的格子（目前只有历史分红） */
  link?: boolean
}

const statCells = computed<StatCell[]>(() => [
  { key: 'equity', label: '股本池/已借用', value: equityCell.value, unit: 'USDT' },
  { key: 'quote', label: 'GC 净值', value: stats.value.quote, unit: 'USDT' },
  { key: 'guarantee', label: '担保总额', value: stats.value.guaranteeTotal, unit: 'USDT' },
  { key: 'gcc', label: '库存/流通', value: `${stats.value.inventory}/${stats.value.outstandingGcc}`, unit: 'GC' },
  { key: 'cap', label: '可质押总量/已质押/剩余', value: `${stats.value.equityGap}/${stats.value.totalStaked}/${stats.value.stakeCapacity}`, unit: 'GC' },
  { key: 'div', label: '历史分红', value: stats.value.totalHistoricalDividends, unit: 'USDT', link: true },
  { key: 'points', label: '积分池总数', value: stats.value.pointsPool, unit: '积分' },
])

/** 历史分红点开是财务报表与资金走向；其它格子只展示 */
const ledgerOpen = ref(false)

function onCellClick(cell: StatCell): void {
  if (cell.link)
    ledgerOpen.value = true
}

onMounted(() => {
  refresh()
})

defineExpose({ refresh })
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.chain-panel {
  @include pitch-body-font;
  padding-bottom: 8px;
}

.chain-hero {
  margin-bottom: 14px;
}

.chain-hero-kicker {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: $pitch-cyan;
}

.chain-hero-title {
  display: block;
  margin-top: 4px;
  font-size: 22px;
  font-weight: 750;
  @include pitch-brand-font;
  color: $pitch-ink;
}

.chain-hero-sub {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: $pitch-muted;
  line-height: 1.45;
}

.chain-card {
  @include pitch-card;
  padding: 16px;
  margin-bottom: 18px;
}

.chain-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.chain-card-eyebrow {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: $pitch-faint;
}

.chain-card-title {
  display: block;
  margin-top: 2px;
  font-size: 16px;
  font-weight: 650;
  color: $pitch-ink;
}

.chain-refresh-btn {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  opacity: 0.55;
}

.chain-refresh-btn-hover {
  opacity: 0.95;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(120, 180, 220, 0.12);
}

.chain-refresh-btn--busy {
  opacity: 0.85;
}

.chain-refresh-btn-icon {
  width: 18px;
  height: 18px;
  font-size: 18px;
  color: $pitch-muted;
}

.chain-refresh-btn-icon.spin {
  animation: chain-spin 0.9s linear infinite;
  color: $pitch-cyan;
}

.chain-meta {
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid $pitch-line;
}

.chain-meta-k {
  display: block;
  font-size: 11px;
  color: $pitch-faint;
  margin-bottom: 4px;
}

.chain-meta-v {
  font-size: 12px;
  color: $pitch-cyan;
  word-break: break-all;
  line-height: 1.4;
}

.mono {
  font-family: ui-monospace, monospace;
  font-size: 11px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 720px) {
  .stat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.stat-cell {
  padding: 12px 12px 10px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.04) 0%, rgba(0, 0, 0, 0.2) 100%);
  border: 1px solid rgba(120, 180, 220, 0.1);
  min-height: 64px;
  box-sizing: border-box;
}

.stat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.stat-k {
  display: block;
  font-size: 11px;
  color: $pitch-muted;
  line-height: 1.3;
}

/** 股本池格子右上角的捐赠入口：点开是收款地址/二维码弹窗 */
.stat-donate {
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
  font-size: 10px;
  font-weight: 650;
  line-height: 1.6;
  color: $pitch-cyan;
  white-space: nowrap;
}

.stat-donate-hover {
  opacity: 0.82;
  background: rgba(46, 230, 197, 0.2);
}

.stat-v {
  display: block;
  margin-top: 6px;
  font-size: 15px;
  font-weight: 650;
  @include pitch-num-font;
  color: $pitch-ink;
  word-break: break-all;
}

.stat-unit {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 500;
  color: $pitch-muted;
}

.stat-cell--link {
  cursor: pointer;
}

.stat-cell-hover {
  border-color: rgba(46, 230, 197, 0.35);
  background: linear-gradient(160deg, rgba(46, 230, 197, 0.1) 0%, rgba(0, 0, 0, 0.2) 100%);
}

.stat-link {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: 6px;
}

.stat-link-txt {
  font-size: 10px;
  color: $pitch-cyan;
}

.stat-link-arrow {
  width: 10px;
  height: 10px;
  font-size: 10px;
  color: $pitch-cyan;
}

.chain-party {
  margin-top: 12px;
}

.chain-party-item + .chain-party-item {
  margin-top: 10px;
}

.chain-party-name {
  display: block;
  margin-top: 4px;
  font-size: 15px;
  font-weight: 650;
  color: #e8f4ff;
}

.chain-party .chain-meta-v {
  display: block;
  margin-top: 4px;
}

@keyframes chain-spin {
  to {
    transform: rotate(360deg);
  }
}

.chain-foot {
  display: block;
  margin-top: 12px;
  font-size: 11px;
  color: $pitch-faint;
  line-height: 1.5;
}

.chain-foot--err {
  color: #f87171;
}

.donate-give {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 16px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.55);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.24), rgba(46, 230, 197, 0.08));
}

.donate-give--off {
  opacity: 0.6;
}

.donate-give-icon {
  width: 13px;
  height: 13px;
  font-size: 13px;
  color: $pitch-cyan;
}

.donate-give-txt {
  font-size: 12px;
  font-weight: 650;
  color: $pitch-ink;
}

.donate-modal-hint {
  display: block;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.donate-modal-addr {
  display: block;
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.5;
  color: $pitch-cyan;
  word-break: break-all;
}

.donate-modal-node {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.5;
  color: #f5a524;
  word-break: break-all;
}

.donate-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.donate-box {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 4px;
  border: 1px solid rgba(120, 180, 220, 0.4);
  background: rgba(0, 0, 0, 0.3);
}

.donate-box--on {
  border-color: rgba(46, 230, 197, 0.75);
  background: rgba(46, 230, 197, 0.35);
}

.donate-toggle-txt {
  flex: 1;
  font-size: 11px;
  line-height: 1.5;
  color: $pitch-muted;
}

.donate-modal-input {
  margin-top: 12px;
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.22);
  background: rgba(0, 0, 0, 0.25);
  color: #e8f4ff;
  font-size: 14px;
}

.donate-modal-status {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: $pitch-cyan;
}

.donate-modal-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
