<template>
  <GccCompanyBoard
    eyebrow="GUARANTOR"
    title="担保公司"
    desc="审批服务公司的股本借用。链上按质押地址一人一票，不按担保份额。"
  >
    <view class="g-grid">
      <view class="g-card">
        <GccCompanyHeadline
          :options="guarantorCompanies"
          :selected="selectedGuarantor"
          empty-label="还没有担保公司"
          :name="guarantorCompanyName"
          :metrics="guarantorMetrics"
          @select="selectedGuarantor = $event"
        />
      </view>

      <view class="g-card">
        <GccEquityBorrow mode="vote" />
      </view>
    </view>

    <view class="g-note">
      <text class="g-note-kicker">HOW IT WORKS</text>
      <text class="g-note-title">成为担保公司</text>
      <text class="g-note-text">连续质押满 1 年、锁入大于 0 的担保价即可申请，入口在「我的」面板。公司名称在部署合约时写死、不可修改。</text>
    </view>
  </GccCompanyBoard>
</template>

<script lang="ts" setup>
import type { ChainCompany } from '../composables/companyHeadlines'
import { loadGuarantorCompanies } from '../composables/companyHeadlines'
import { ensureCompanyNames, guarantorCompanyName } from '../composables/companyNames'
import GccCompanyBoard from './GccCompanyBoard.vue'
import GccCompanyHeadline from './GccCompanyHeadline.vue'
import GccEquityBorrow from './GccEquityBorrow.vue'

defineOptions({ name: 'GccGuarantorWorkbenchPanel' })

const guarantorCompanies = ref<ChainCompany[]>([])
const selectedGuarantor = ref('')
const guarantorMetrics = computed(() => {
  const current = guarantorCompanies.value.find(item => item.address === selectedGuarantor.value)
  return [{ label: '链上总担保金额', value: current?.guarantee || '—', unit: 'USDT' }]
})

async function loadGuarantorHeadline(): Promise<void> {
  try {
    guarantorCompanies.value = await loadGuarantorCompanies()
  }
  catch {
    guarantorCompanies.value = []
  }
  if (!guarantorCompanies.value.some(item => item.address === selectedGuarantor.value))
    selectedGuarantor.value = guarantorCompanies.value[0]?.address || ''
}

onMounted(() => {
  void loadGuarantorHeadline()
  void ensureCompanyNames()
})
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.g-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
  margin-top: 18px;
}

.g-card {
  @include pitch-card;
  padding: 18px;
}

.g-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.g-card-title {
  font-size: 15px;
  font-weight: 650;
  color: $pitch-ink;
}

.g-card-tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: $pitch-cyan;
  border: 1px solid rgba(46, 230, 197, 0.35);
  background: rgba(46, 230, 197, 0.1);
}

.g-card-desc {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.g-note {
  @include pitch-card;
  margin-top: 14px;
  padding: 18px;
}

.g-note-kicker {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: $pitch-faint;
}

.g-note-title {
  display: block;
  margin-top: 6px;
  font-size: 15px;
  font-weight: 650;
  color: $pitch-ink;
}

.g-note-text {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.65;
  color: $pitch-muted;
}

@media (min-width: 960px) {
  .g-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  }
}
</style>
