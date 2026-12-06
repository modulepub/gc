<template>
  <view class="matters">
    <text class="matters-rule">同一类型的特殊投票同时只能有一场。这场结束后锁定 7 天，锁定期内不能再发起同一类型。破产清算和创业成功各算一类，两类不能同时开着。</text>
    <text v-if="error" class="matters-err">{{ error }}</text>
    <view v-for="item in items" :key="item.key" class="matter">
      <view class="matter-top">
        <text class="matter-name">{{ item.name }}</text>
        <text class="matter-status" :class="{ 'matter-status--on': item.live }">{{ item.status }}</text>
      </view>
      <text class="matter-meta">{{ item.meta }}</text>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue'
import { GCC_EXCHANGE_READ_ABI } from '../constants/exchangeReadAbi'
import { loadContractOnReadNode } from '../composables/tronReadClient'
import { useTronNode } from '../composables/useTronNode'

defineOptions({ name: 'GccSpecialMatters' })

const LOCK_SECONDS = 7 * 24 * 60 * 60

type Matter = {
  key: string
  name: string
  status: string
  meta: string
  live: boolean
}

const items = ref<Matter[]>([])
const error = ref('')

function asBigint(raw: unknown): bigint {
  const text = String(raw ?? '0').trim()
  if (text.startsWith('0x') || text.startsWith('0X'))
    return BigInt(text)
  if (/^\d+$/.test(text))
    return BigInt(text)
  return 0n
}

function asBool(raw: unknown): boolean {
  return raw === true || raw === 'true' || raw === 1 || raw === '1'
}

function field(row: unknown, index: number, name: string): unknown {
  if (Array.isArray(row))
    return row[index]
  if (row && typeof row === 'object') {
    const record = row as Record<string, unknown>
    if (name in record)
      return record[name]
    if (String(index) in record)
      return record[String(index)]
  }
  return undefined
}

function clock(seconds: bigint): string {
  const date = new Date(Number(seconds) * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function describe(name: string, epoch: bigint, row: unknown, closedAt: bigint | null): Matter {
  const open = asBool(field(row, 4, 'open'))
  const deadline = asBigint(field(row, 1, 'deadline'))
  const yes = asBigint(field(row, 2, 'yesVotes'))
  const no = asBigint(field(row, 3, 'noVotes'))
  const now = BigInt(Math.floor(Date.now() / 1000))
  if (epoch === 0n && !open) {
    return { key: name, name, status: '还没有发起', meta: '这一类目前没有特殊投票。', live: false }
  }
  if (open && now < deadline) {
    return {
      key: name,
      name,
      status: '投票中',
      meta: `截至 ${clock(deadline)} · 赞成 ${yes} / 反对 ${no}`,
      live: true,
    }
  }
  if (open) {
    return {
      key: name,
      name,
      status: '等待结算',
      meta: `已过截至 ${clock(deadline)} · 赞成 ${yes} / 反对 ${no}`,
      live: true,
    }
  }
  if (closedAt != null && closedAt > 0n && now < closedAt + BigInt(LOCK_SECONDS)) {
    return {
      key: name,
      name,
      status: '锁定中',
      meta: `上一场已结束。${clock(closedAt + BigInt(LOCK_SECONDS))} 之后才能再发起这一类。`,
      live: false,
    }
  }
  return {
    key: name,
    name,
    status: '已结束',
    meta: closedAt == null
      ? '上一场已经结束。当前合约还没有锁定时间，7 天锁定要等重新部署后才会拦住再次发起。'
      : '锁定已经过去。再次发起仍要满足这一类自己的条件。',
    live: false,
  }
}

async function optionalClosedAt(
  contract: { bankruptcyClosedAt?: () => { call: () => Promise<unknown> }, ventureClosedAt?: () => { call: () => Promise<unknown> } },
  kind: 'bankruptcyClosedAt' | 'ventureClosedAt',
): Promise<bigint | null> {
  try {
    const fn = contract[kind]
    if (!fn)
      return null
    return asBigint(await fn().call())
  }
  catch {
    return null
  }
}

const { activeNetwork } = useTronNode()

async function load(): Promise<void> {
  const network = activeNetwork.value
  if (!network?.exchange) {
    error.value = '当前环境没有兑换合约'
    return
  }
  try {
    const { contract } = await loadContractOnReadNode(GCC_EXCHANGE_READ_ABI, network.exchange)
    const reader = contract as {
      bankruptcyEpoch: () => { call: () => Promise<unknown> }
      ventureEpoch: () => { call: () => Promise<unknown> }
      bankruptcyVote: () => { call: () => Promise<unknown> }
      ventureVote: () => { call: () => Promise<unknown> }
      bankruptcyClosedAt?: () => { call: () => Promise<unknown> }
      ventureClosedAt?: () => { call: () => Promise<unknown> }
    }
    const [bankEpoch, ventureEpoch, bankVote, ventureVote, bankClosed, ventureClosed] = await Promise.all([
      reader.bankruptcyEpoch().call(),
      reader.ventureEpoch().call(),
      reader.bankruptcyVote().call(),
      reader.ventureVote().call(),
      optionalClosedAt(reader, 'bankruptcyClosedAt'),
      optionalClosedAt(reader, 'ventureClosedAt'),
    ])
    items.value = [
      describe('破产清算', asBigint(bankEpoch), bankVote, bankClosed),
      describe('创业成功', asBigint(ventureEpoch), ventureVote, ventureClosed),
    ]
    error.value = ''
  }
  catch (reason) {
    error.value = reason instanceof Error ? reason.message : '特殊投票没有读出来'
  }
}

watch(() => activeNetwork.value?.id, () => {
  void load()
})

onMounted(() => {
  void load()
})

onShow(() => {
  void load()
})
</script>

<style lang="scss" scoped>
.matters-rule,
.matters-err,
.matter-meta {
  display: block;
  font-size: 13px;
  line-height: 1.55;
  color: #7a9bb5;
}

.matters-err {
  margin-top: 10px;
  color: #f87171;
}

.matter {
  margin-top: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.14);
  background: rgba(0, 0, 0, 0.2);
}

.matter-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.matter-name {
  font-size: 15px;
  font-weight: 650;
  color: #e8f4ff;
}

.matter-status {
  flex-shrink: 0;
  font-size: 12px;
  color: #7a9bb5;
}

.matter-status--on {
  color: #2ee6c5;
}

.matter-meta {
  margin-top: 8px;
}
</style>
