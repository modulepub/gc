<template>
  <GccCompanyBoard
    eyebrow="SERVICE"
    title="服务公司"
    desc="周期从上线日自动接到今天。金额写在日历上，提交后转入合约并记下账单。借用股本写下数量，投票固定 7 天。"
  >
    <view class="s-grid">
      <view class="s-card">
        <GccCompanyHeadline
          :options="proxyOptions"
          :selected="proxyAddress"
          empty-label="还没有服务公司"
          :name="proxyCompanyName"
          :metrics="proxyMetrics"
          @select="proxyAddress = $event"
        />

        <view class="s-block">
          <view class="s-block-head">
            <text class="s-block-title">财务报表</text>
            <view class="s-btn" hover-class="s-btn-hover" @click="onOpenBill">上传</view>
          </view>
          <view v-if="statements.length" class="s-list">
            <view v-for="item in statements" :key="item.id" class="s-row">
              <text class="s-row-title">{{ item.title }}</text>
              <text class="s-row-meta">{{ billMeta(item) }}</text>
            </view>
          </view>
          <text v-else class="s-empty">还没有上传财务报表</text>
        </view>
      </view>

      <view class="s-card">
        <GccEquityBorrow mode="proxy" />
      </view>
    </view>

    <PitchFormModal :model-value="open" title="上传财务报表" wide @update:model-value="onVisible">
      <text class="bill-range">{{ rangeLabel }}</text>
      <text v-if="rangeHint" class="bill-hint">{{ rangeHint }}</text>

      <view class="bill-check" hover-class="wb-btn-hover" @click="native = !native">
        <view class="bill-box" :class="{ 'bill-box--on': native }" />
        <text class="bill-check-txt">本地结算</text>
      </view>
      <text class="bill-hint">{{ nativeHint }}</text>

      <view v-if="viewMonth" class="cal">
        <view class="cal-nav">
          <view
            class="cal-arrow"
            :class="{ 'cal-arrow--off': !canPrev }"
            hover-class="wb-btn-hover"
            @click="shiftMonth(-1)"
          >
            <text class="cal-arrow-txt">‹</text>
          </view>
          <text class="cal-month">{{ monthLabel }}</text>
          <view
            class="cal-arrow"
            :class="{ 'cal-arrow--off': !canNext }"
            hover-class="wb-btn-hover"
            @click="shiftMonth(1)"
          >
            <text class="cal-arrow-txt">›</text>
          </view>
        </view>
        <view class="cal-week">
          <text v-for="name in weekNames" :key="name" class="cal-week-name">{{ name }}</text>
        </view>
        <view class="cal-grid">
          <view
            v-for="cell in cells"
            :key="cell.date"
            class="cal-cell"
            :class="{
              'cal-cell--out': !cell.inMonth,
              'cal-cell--off': !cell.inRange,
              'cal-cell--filled': cell.inRange && filled(cell.date),
              'cal-cell--selected': cell.inRange && selectedDate === cell.date,
            }"
            @click="cell.inRange && selectDate(cell.date)"
          >
            <text class="cal-day">{{ cell.day }}</text>
            <text v-if="cell.inRange" class="cal-amount">{{ dayLabel(cell.date) }}</text>
          </view>
        </view>
        <view v-if="selectedDate" class="day-editor">
          <view class="day-head">
            <text class="day-title">{{ selectedDate }} 明细</text>
            <view class="day-add" hover-class="wb-btn-hover" @click="addEntry">+ 项目 / 金额</view>
          </view>
          <view v-if="selectedRows.length" class="day-rows">
            <view v-for="(row, index) in selectedRows" :key="index" class="day-row">
              <PitchSelect :fluid="false" :options="sourceOptions" :value="entrySourceIndex(row)" @change="onEntryProject(row, $event)">
                <view class="day-project">
                  <text class="day-project-name">{{ entryLabel(row) }}</text>
                  <view class="day-caret i-carbon-chevron-down" />
                </view>
              </PitchSelect>
              <input v-model="row.amount" class="day-input" type="text" placeholder="金额" :disabled="busy">
              <view class="day-del" hover-class="wb-btn-hover" @click="removeEntry(index)">删</view>
            </view>
          </view>
          <text v-else class="day-empty">这一天还没有项目金额，点右上角添加。</text>
        </view>
        <text class="bill-total">合计 {{ draftTotal }} USDT</text>
      </view>

      <text v-if="status" class="wb-status" :class="{ 'wb-status--err': failed }">{{ status }}</text>
      <view class="wb-foot">
        <view
          class="wb-mini"
          :class="{ 'wb-mini--off': busy || !span }"
          hover-class="wb-btn-hover"
          @click="onSubmit"
        >
          {{ busy ? '提交中' : '提交' }}
        </view>
      </view>
    </PitchFormModal>
  </GccCompanyBoard>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import PitchFormModal from '@/pages/pitch/components/PitchFormModal.vue'
import PitchSelect from '@/pages/pitch/components/PitchSelect.vue'
import { localizeProject, useLocale } from '../i18n/useLocale'
import GccCompanyBoard from './GccCompanyBoard.vue'
import GccCompanyHeadline from './GccCompanyHeadline.vue'
import GccEquityBorrow from './GccEquityBorrow.vue'
import { ensureCompanyNames, proxyCompanyName } from '../composables/companyNames'
import {
  formatDateKey,
  loadDividendStatements,
  nativeDividendShare,
  nativeEquityBorrow,
  nextBillSpan,
  periodBounds,
  resolveOnlineDate,
  saveDividendBill,
  type BillDay,
  type BillSpan,
  type DividendStatement,
} from '../composables/dividendStatements'
import { contributeDividend, formatTokenAmount, loadCatalogProjects, parseTokenAmount, proxyApplyBlockReason, settleNativeDividend, type CatalogProject } from '../composables/gccExchangeTrade'
import { loadProxyHeadline } from '../composables/companyHeadlines'
import { getActiveTronNetwork, getEffectiveTronFullHost } from '../composables/useTronNode'
import { requireChainAccess } from '../composables/useGccChainAccess'
import { tronWalletAddress } from '../composables/useTronWallet'

defineOptions({ name: 'GccWorkbenchPanel' })

const proxyAddress = ref('')
const proxyDividend = ref('—')
const proxyBorrowed = ref('—')
const proxyOptions = computed(() => proxyAddress.value ? [{ address: proxyAddress.value }] : [])
const proxyMetrics = computed(() => [
  { label: '总分红利润', value: proxyDividend.value, unit: 'USDT' },
  { label: '借用总金额', value: proxyBorrowed.value, unit: 'USDT' },
])

type CalCell = {
  date: string
  day: number
  inMonth: boolean
  inRange: boolean
}

const weekNames = ['一', '二', '三', '四', '五', '六', '日']

const open = ref(false)
const native = ref(false)
const busy = ref(false)
const status = ref('')
const failed = ref(false)
const rangeReady = ref(false)
const onlineDate = ref('')
const statements = ref<DividendStatement[]>([])
const viewMonth = ref('')
type BillEntry = { projectId: number, projectName: string, amount: string }
const dayEntries = reactive<Record<string, BillEntry[]>>({})
const selectedDate = ref('')
const projects = ref<CatalogProject[]>([])

const span = computed<BillSpan | null>(() => {
  if (!rangeReady.value)
    return null
  return nextBillSpan(statements.value, onlineDate.value)
})

const draftDates = computed(() => Object.keys(dayEntries)
  .filter(date => (dayEntries[date] || []).some(row => String(row.amount || '').trim()))
  .sort())

const rangeLabel = computed(() => {
  if (!rangeReady.value)
    return '正在读取上线日期'
  if (draftDates.value.length)
    return `${draftDates.value[0]} 至 ${draftDates.value[draftDates.value.length - 1]}`
  return '选择日期录入金额'
})

const onlineNotYet = computed(() => {
  if (!rangeReady.value || span.value)
    return false
  return Boolean(onlineDate.value) && onlineDate.value > formatDateKey(new Date())
})

const rangeHint = computed(() => {
  if (!rangeReady.value)
    return ''
  return '点日期打开明细；一天可以填多个项目、多个金额。日期可以往前选，提交时按所选日期的最早到最晚作为账单区间。'
})

function billMeta(item: DividendStatement): string {
  const source = '来源 ' + (item.projectName || '公共')
  if (!item.native)
    return '分红池 ' + item.pool + ' USDT · ' + source + ' · ' + item.status
  const share = nativeDividendShare(item.amount)
  const borrow = nativeEquityBorrow(item.amount)
  return '本地分红 ' + share + ' · 特殊借出 ' + borrow + ' 已领取完成（本地结算） · ' + source + ' · ' + item.status
}

const nativeHint = computed(() => {
  if (native.value)
    return '已勾选本地结算。不从钱包扣 USDT。三分之一仍先记入股本池并结算报价，池子丰盈时会抬升净值。这一份随后记成特殊借出：服务公司已经转入且已经领取完成，并标记为本地结算。其余分红记入本地结算账户，持有人收到等值款项后自行确认。'
  return '未勾选时从钱包扣 USDT。三分之一进入股本池并留在池中，其余按质押票权记入在线分红。股本池丰腴时这一步会抬升净值。'
})

const { locale, t } = useLocale()
const sourceOptions = computed(() => [t('bill.public'), ...projects.value.map(item => localizeProject(item, locale.value).name)])

const selectedRows = computed(() => dayEntries[selectedDate.value] || [])

function selectDate(date: string): void {
  selectedDate.value = date
  if (!dayEntries[date])
    dayEntries[date] = []
}

function addEntry(): void {
  if (!selectedDate.value)
    return
  if (!dayEntries[selectedDate.value])
    dayEntries[selectedDate.value] = []
  dayEntries[selectedDate.value].push({ projectId: 0, projectName: '公共来源', amount: '' })
}

function removeEntry(index: number): void {
  const rows = dayEntries[selectedDate.value]
  if (rows)
    rows.splice(index, 1)
}

function entrySourceIndex(row: BillEntry): number {
  if (!row.projectId)
    return 0
  const index = projects.value.findIndex(item => Number(item.id) === row.projectId)
  return index >= 0 ? index + 1 : 0
}

function entryLabel(row: BillEntry): string {
  if (!row.projectId)
    return t('bill.public')
  const project = projects.value.find(item => Number(item.id) === row.projectId)
  return project ? localizeProject(project, locale.value).name : row.projectName
}

function onEntryProject(row: BillEntry, event: any): void {
  const index = Number(event?.detail?.value ?? 0)
  if (!Number.isFinite(index) || index <= 0) {
    row.projectId = 0
    row.projectName = t('bill.public')
    return
  }
  const project = projects.value[index - 1]
  if (!project)
    return
  row.projectId = Number(project.id)
  row.projectName = localizeProject(project, locale.value).name
}

function dayUnits(date: string): bigint {
  let total = 0n
  for (const row of dayEntries[date] || []) {
    const raw = String(row.amount || '').trim()
    if (!raw)
      continue
    total += parseTokenAmount(raw)
  }
  return total
}

function dayLabel(date: string): string {
  const rows = (dayEntries[date] || []).filter(row => String(row.amount || '').trim())
  if (!rows.length)
    return ''
  try {
    return formatTokenAmount(dayUnits(date))
  }
  catch {
    return '—'
  }
}

const monthLabel = computed(() => {
  const [year, month] = viewMonth.value.split('-')
  if (!year || !month)
    return ''
  return `${year}年${Number(month)}月`
})

const canPrev = computed(() => !!viewMonth.value && viewMonth.value > '2020-01')
const canNext = computed(() => !!viewMonth.value && viewMonth.value < formatDateKey(new Date()).slice(0, 7))

const cells = computed<CalCell[]>(() => {
  if (!/^\d{4}-\d{2}$/.test(viewMonth.value))
    return []
  const [year, month] = viewMonth.value.split('-').map(Number)
  const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const count = new Date(year, month, 0).getDate()
  const list: CalCell[] = []
  for (let index = 0; index < firstWeekday; index++)
    list.push(makeCell(new Date(year, month - 1, 1 - (firstWeekday - index)), false))
  for (let day = 1; day <= count; day++)
    list.push(makeCell(new Date(year, month - 1, day), true))
  const tail = (7 - (list.length % 7)) % 7
  for (let index = 1; index <= tail; index++)
    list.push(makeCell(new Date(year, month - 1, count + index), false))
  return list
})

const draftTotal = computed(() => {
  try {
    let total = 0n
    for (const date of Object.keys(dayEntries)) {
      for (const row of dayEntries[date] || []) {
        const raw = String(row.amount || '').trim()
        if (raw)
          total += parseTokenAmount(raw)
      }
    }
    return formatTokenAmount(total)
  }
  catch {
    return '—'
  }
})

function makeCell(date: Date, inMonth: boolean): CalCell {
  const key = formatDateKey(date)
  const today = formatDateKey(new Date())
  return {
    date: key,
    day: date.getDate(),
    inMonth,
    inRange: key >= '2020-01-01' && key <= today,
  }
}

function filled(date: string): boolean {
  return dayLabel(date) !== ''
}

function shiftMonth(delta: number): void {
  if (busy.value)
    return
  if (delta < 0 && !canPrev.value)
    return
  if (delta > 0 && !canNext.value)
    return
  const [year, month] = viewMonth.value.split('-').map(Number)
  viewMonth.value = formatDateKey(new Date(year, month - 1 + delta, 1)).slice(0, 7)
}

function onVisible(next: boolean): void {
  if (!busy.value)
    open.value = next
  if (!next)
    native.value = false
}

function clearAmounts(): void {
  for (const key of Object.keys(dayEntries))
    delete dayEntries[key]
  selectedDate.value = ''
}

async function reload(): Promise<void> {
  statements.value = await loadDividendStatements('')
}

function toastReason(error: unknown, fallback: string): void {
  uni.showToast({ title: error instanceof Error ? error.message : fallback, icon: 'none' })
}

async function onOpenBill(): Promise<void> {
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
    toastReason(error, '未提交交易')
  }
}

async function prepare(): Promise<void> {
  await reload()
  try {
    projects.value = await loadCatalogProjects()
  }
  catch {
    projects.value = []
  }
  rangeReady.value = true
  if (!viewMonth.value)
    viewMonth.value = formatDateKey(new Date()).slice(0, 7)
  const network = getActiveTronNetwork()
  const next = await resolveOnlineDate(network?.exchange || '', getEffectiveTronFullHost())
  if (next)
    onlineDate.value = next
}

async function onSubmit(): Promise<void> {
  if (busy.value)
    return
  failed.value = false
  status.value = ''

  type CollectedRow = { date: string, projectId: number, projectName: string, units: bigint }
  const rows: CollectedRow[] = []
  try {
    for (const date of Object.keys(dayEntries).sort()) {
      for (const entry of dayEntries[date] || []) {
        const raw = String(entry.amount || '').trim()
        if (!raw)
          continue
        let units = 0n
        try {
          units = parseTokenAmount(raw)
        }
        catch (error: any) {
          throw new Error(date.slice(5) + ' 的金额格式不对：' + (error?.message || '最多 6 位小数'))
        }
        if (units <= 0n)
          throw new Error(date.slice(5) + ' 的金额要大于 0')
        rows.push({ date, projectId: entry.projectId, projectName: entry.projectName, units })
      }
    }
    if (!rows.length)
      throw new Error('请先选择日期并填写至少一个项目金额')
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '请检查日历上的金额'
    return
  }

  const start = rows[0].date
  const end = rows[rows.length - 1].date
  const bounds = periodBounds(start, end)
  const settleNative = native.value

  type Group = { projectId: number, projectName: string, total: bigint, days: Map<string, bigint> }
  const groups = new Map<number, Group>()
  let grandTotal = 0n
  for (const row of rows) {
    grandTotal += row.units
    let group = groups.get(row.projectId)
    if (!group) {
      group = { projectId: row.projectId, projectName: row.projectName || '公共来源', total: 0n, days: new Map() }
      groups.set(row.projectId, group)
    }
    group.total += row.units
    group.days.set(row.date, (group.days.get(row.date) || 0n) + row.units)
  }

  const daysOf = (map: Map<string, bigint>): BillDay[] => [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, units]) => ({ date, amount: formatTokenAmount(units) }))

  busy.value = true
  try {
    if (settleNative) {
      await settleNativeDividend(formatTokenAmount(grandTotal), bounds.periodStart, bounds.periodEnd, (text) => {
        status.value = text
      })
      const nativeDays = new Map<string, bigint>()
      for (const row of rows)
        nativeDays.set(row.date, (nativeDays.get(row.date) || 0n) + row.units)
      const label = groups.size === 1 ? [...groups.values()][0].projectName : groups.size + ' 个项目'
      status.value = '正在记下本地结算账单'
      await saveDividendBill({
        periodStart: start,
        periodEnd: end,
        total: formatTokenAmount(grandTotal),
        days: daysOf(nativeDays),
        native: true,
        projectName: label,
      })
    }
    else {
      let index = 0
      for (const group of groups.values()) {
        index++
        status.value = '正在提交 ' + group.projectName + '（' + index + '/' + groups.size + '）'
        await contributeDividend(
          formatTokenAmount(group.total),
          bounds.periodStart,
          bounds.periodEnd,
          (text) => { status.value = text },
          BigInt(group.projectId),
        )
        status.value = '正在记下 ' + group.projectName + ' 的账单'
        await saveDividendBill({
          periodStart: start,
          periodEnd: end,
          total: formatTokenAmount(group.total),
          days: daysOf(group.days),
          native: false,
          projectName: group.projectName,
        })
      }
    }
    clearAmounts()
    native.value = false
    open.value = false
    uni.showToast({ title: settleNative ? '本地结算账单已记下' : '账单已提交', icon: 'none' })
    await reload()
  }
  catch (error: any) {
    failed.value = true
    status.value = error?.message || '提交失败；已经提交的项目不会回滚，请不要重复提交'
  }
  finally {
    busy.value = false
  }
}

watch(span, (next) => {
  if (!next)
    return
  const endMonth = next.end.slice(0, 7)
  const startMonth = next.start.slice(0, 7)
  if (!viewMonth.value || viewMonth.value < startMonth || viewMonth.value > endMonth)
    viewMonth.value = endMonth
})

watch(open, (next) => {
  if (next)
    void prepare()
})

onMounted(() => {
  void prepare()
  void loadProxyAddress()
  void ensureCompanyNames()
})

async function loadProxyAddress(): Promise<void> {
  try {
    const headline = await loadProxyHeadline()
    proxyAddress.value = headline.address
    proxyDividend.value = headline.dividend
    proxyBorrowed.value = headline.borrowed
  }
  catch {
    proxyAddress.value = ''
    proxyDividend.value = '—'
    proxyBorrowed.value = '—'
  }
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.s-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
  margin-top: 18px;
}

.s-card {
  @include pitch-card;
  padding: 18px;
}

.s-block {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid $pitch-line;
}

.s-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.s-block-title {
  font-size: 14px;
  font-weight: 650;
  color: $pitch-ink;
}

.s-btn {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(46, 230, 197, 0.38);
  background: rgba(46, 230, 197, 0.12);
}

.s-btn-hover {
  opacity: 0.86;
}

.s-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.s-row {
  padding: 11px 13px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.1);
  background: rgba(255, 255, 255, 0.025);
}

.s-row-title {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
}

.s-row-meta {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: $pitch-muted;
}

.s-empty {
  display: block;
  font-size: 12px;
  color: $pitch-faint;
}

@media (min-width: 960px) {
  .s-grid {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  }
}

.workbench {
  padding: 4px 0 20px;
}

.wb-title {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: #e8f4ff;
}

.wb-desc,
.wb-empty,
.wb-row-meta,
.bill-hint {
  display: block;
  margin-top: 8px;
  font-size: 13px;
  color: #7a9bb5;
  line-height: 1.55;
}

.bill-check {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.bill-box {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid rgba(46, 230, 197, 0.7);
}

.bill-box--on {
  background: #2ee6c5;
}

.bill-check-txt {
  font-size: 14px;
  font-weight: 650;
  color: #e8f4ff;
}

.bill-source {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.bill-source-label {
  font-size: 14px;
  color: #9bb6c9;
}

.bill-source-picker {
  flex: 1;
}

.bill-source-value {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(120, 180, 220, 0.25);
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
  color: #e8f4ff;
  text-align: right;
}

.wb-btn,
.wb-mini {
  display: inline-block;
  margin-top: 14px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
  border: 1px solid rgba(46, 230, 197, 0.45);
  background: rgba(46, 230, 197, 0.12);
}

.wb-btn-hover {
  opacity: 0.85;
}

.wb-mini--off {
  opacity: 0.45;
}

.wb-list {
  margin-top: 8px;
}

.wb-row {
  padding: 10px 0;
  border-top: 1px solid rgba(120, 180, 220, 0.12);
}

.wb-row-title {
  display: block;
  font-size: 14px;
  font-weight: 650;
  color: #e8f4ff;
}

.wb-split {
  height: 1px;
  margin: 18px 0;
  background: rgba(120, 180, 220, 0.12);
}

.wb-foot {
  display: flex;
  justify-content: flex-end;
}

.wb-status {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #2ee6c5;
}

.wb-status--err {
  color: #f87171;
}

.bill-range {
  display: block;
  font-size: 16px;
  font-weight: 700;
  color: #e8f4ff;
}

.cal {
  margin-top: 14px;
}

.cal-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cal-month {
  font-size: 14px;
  font-weight: 650;
  color: #e8f4ff;
}

.cal-arrow {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(120, 180, 220, 0.2);
}

.cal-arrow--off {
  opacity: 0.35;
}

.cal-arrow-txt {
  font-size: 18px;
  line-height: 1;
  color: #e8f4ff;
}

.cal-week,
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.cal-week {
  margin-top: 10px;
}

.cal-week-name {
  text-align: center;
  font-size: 11px;
  color: #7a9bb5;
}

.cal-grid {
  margin-top: 6px;
}

.cal-cell {
  min-height: 52px;
  padding: 4px 2px;
  box-sizing: border-box;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
}

.cal-cell--out {
  background: transparent;
}

.cal-cell--off {
  opacity: 0.35;
}

.cal-cell--filled {
  background: rgba(46, 230, 197, 0.1);
}

.cal-day {
  display: block;
  text-align: center;
  font-size: 11px;
  color: #9bb6c9;
}

.cal-cell--filled .cal-day,
.cal-cell:not(.cal-cell--off) .cal-day {
  color: #e8f4ff;
}

.cal-cell--selected {
  border: 1px solid rgba(46, 230, 197, 0.6);
  background: rgba(46, 230, 197, 0.16);
}

.cal-amount {
  display: block;
  margin-top: 2px;
  text-align: center;
  font-size: 10px;
  line-height: 1.2;
  color: #2ee6c5;
  word-break: break-all;
}

.day-editor {
  margin-top: 12px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid rgba(120, 180, 220, 0.16);
  background: rgba(0, 0, 0, 0.2);
}

.day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.day-title {
  font-size: 13px;
  font-weight: 650;
  color: #e8f4ff;
}

.day-add {
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(46, 230, 197, 0.4);
  font-size: 11px;
  color: #2ee6c5;
}

.day-rows {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.day-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.day-project {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 132px;
  padding: 7px 8px;
  border-radius: 7px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(255, 255, 255, 0.03);
  font-size: 12px;
  color: #e8f4ff;
}

.day-project-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.day-caret {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: #7a9bb5;
}

.day-input {
  flex: 1;
  min-width: 0;
  padding: 7px 8px;
  border-radius: 7px;
  border: 1px solid rgba(120, 180, 220, 0.2);
  background: rgba(255, 255, 255, 0.03);
  font-size: 12px;
  color: #e8f4ff;
}

.day-del {
  flex: none;
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid rgba(248, 113, 113, 0.3);
  font-size: 11px;
  color: #f87171;
}

.day-empty {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #7a9bb5;
}

.bill-total {
  display: block;
  margin-top: 12px;
  font-size: 14px;
  font-weight: 650;
  color: #2ee6c5;
}
</style>

