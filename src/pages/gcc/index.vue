<template>
  <PitchShell layout="scroll" wide hide-user-bar>
    <template #nav>
      <GccMainNav v-model="panel" />
    </template>

    <view class="panel-body">
      <view v-if="panel === 'projects'">
        <GccChainPanel embedded />
        <PitchCommunityProjects embedded />
      </view>
      <GccWorkbenchPanel v-else-if="panel === 'proxy' && canSeeProxyPanel" />
      <GccGuarantorWorkbenchPanel v-else-if="panel === 'guarantor' && canSeeGuarantorPanel" />
      <GccMinePanel v-else-if="panel === 'mine'" />
      <view v-else-if="panel === 'matters'">
        <view class="panel-head">
          <view class="panel-head-main">
            <text class="panel-eyebrow">{{ t('matters.kicker') }}</text>
            <text class="panel-title">{{ t('matters.title') }}</text>
            <text class="panel-desc">{{ t('matters.desc') }}</text>
          </view>
        </view>
        <view class="seg">
          <view
            class="seg-item"
            :class="{ 'seg-item--active': mattersSection === 'special' }"
            hover-class="sub-tab-hover"
            @click="mattersSection = 'special'"
          >
            <text class="seg-txt">{{ t('matters.special') }}</text>
          </view>
          <view
            class="seg-item"
            :class="{ 'seg-item--active': mattersSection === 'feed' }"
            hover-class="sub-tab-hover"
            @click="mattersSection = 'feed'"
          >
            <text class="seg-txt">{{ t('matters.feed') }}</text>
          </view>
        </view>
        <GccSpecialMatters v-if="mattersSection === 'special'" />
        <GccFeedPanel
          v-else
          v-model:channel="feedChannel"
          :items="feedItems"
        />
      </view>
    </view>
  </PitchShell>
</template>

<script lang="ts" setup>
import type { CommunityPanelKey, FeedChannelKey, MattersSectionKey } from './constants/hub'
import type { MessageKey } from './i18n/messages'
import PitchCommunityProjects from '@/pages/pitch/components/PitchCommunityProjects.vue'
import PitchShell from '@/pages/pitch/components/PitchShell.vue'
import { useTokenStore } from '@/pages/pitch/user/store/token'
import GccChainPanel from './components/GccChainPanel.vue'
import GccFeedPanel from './components/GccFeedPanel.vue'
import GccGuarantorWorkbenchPanel from './components/GccGuarantorWorkbenchPanel.vue'
import GccMainNav from './components/GccMainNav.vue'
import GccMinePanel from './components/GccMinePanel.vue'
import GccSpecialMatters from './components/GccSpecialMatters.vue'
import GccWorkbenchPanel from './components/GccWorkbenchPanel.vue'
import { useGccCompanyRole } from './composables/useGccCompanyRole'
import { tronWalletAddress, useTronWallet } from './composables/useTronWallet'
import { GCC_DEMO_FEED_ITEMS } from './constants/demoFeed'
import { canSeeCommunityPanel } from './constants/hub'
import { useLocale } from './i18n/useLocale'

definePage({
  excludeLoginPath: true,
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '项目',
    navigationBarBackgroundColor: '#05070b',
    backgroundColor: '#05070b',
  },
})

const { locale, t } = useLocale()
const panel = ref<CommunityPanelKey>('projects')
const mattersSection = ref<MattersSectionKey>('special')
const feedChannel = ref<FeedChannelKey>('company')

const feedItems = ref([...GCC_DEMO_FEED_ITEMS])

/** 顶栏「服务」「担保」看钱包身份：登录后把钱包地址轮询起来，未登录的访客不去打扰 TronLink */
const tokenStore = useTokenStore()
const { role, refresh: refreshCompanyRole } = useGccCompanyRole()
if (tokenStore.updateNowTime().hasLogin)
  useTronWallet()

const canSeeProxyPanel = computed(() => role.ready && canSeeCommunityPanel('proxy', role))
const canSeeGuarantorPanel = computed(() => role.ready && canSeeCommunityPanel('guarantor', role))

onMounted(() => {
  void refreshCompanyRole()
})

watch(tronWalletAddress, () => {
  void refreshCompanyRole()
})

/** 不是这家公司就退回项目页（手输 URL、旧链接都会走到这里） */
function fallbackToProjects(): void {
  panel.value = 'projects'
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    url.searchParams.delete('panel')
    window.history.replaceState({}, '', url.toString())
  }
}

watch(
  () => [role.attempted, canSeeProxyPanel.value, canSeeGuarantorPanel.value, panel.value] as const,
  () => {
    // 第一次读身份之前不判，免得把公司自己的 ?panel=proxy 链接踢掉
    if (!role.attempted)
      return
    if (panel.value === 'proxy' && !canSeeProxyPanel.value)
      fallbackToProjects()
    else if (panel.value === 'guarantor' && !canSeeGuarantorPanel.value)
      fallbackToProjects()
  },
)

function applyPanelQuery(query: Record<string, string | undefined>): void {
  const p = String(query?.panel || query?.segment || '').trim()
  const section = String(query?.section || '').trim()
  if (section === 'feed' || p === 'feed' || p === 'agent') {
    panel.value = 'matters'
    mattersSection.value = 'feed'
  }
  else if (section === 'proxy' || section === 'guarantor') {
    panel.value = section
  }
  else if (section === 'vote' || section === 'special') {
    panel.value = 'matters'
    mattersSection.value = 'special'
  }
  else if (section === 'chain' || p === 'chain') {
    // 转账面板已并入项目页顶部，旧链接一律回首页
    panel.value = 'projects'
  }
  else if (p === 'projects' || p === 'proxy' || p === 'guarantor' || p === 'matters' || p === 'mine') {
    panel.value = p
  }
  const f = String(query?.feed || '').trim()
  if (f === 'company' || f === 'user')
    feedChannel.value = f
}

onLoad((query) => {
  applyPanelQuery(query as Record<string, string | undefined>)
})

onShow(() => {
  const pages = getCurrentPages()
  const cur = pages[pages.length - 1] as { options?: Record<string, string> }
  if (cur?.options)
    applyPanelQuery(cur.options)
})

const navTitle: Record<CommunityPanelKey, MessageKey> = {
  projects: 'nav.projects',
  proxy: 'nav.proxy',
  guarantor: 'nav.guarantor',
  matters: 'nav.matters',
  mine: 'mine.title',
}

watch([panel, locale], () => {
  uni.setNavigationBarTitle({ title: t(navTitle[panel.value]) })
})
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.panel-body {
  min-height: 200px;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.panel-head-main {
  min-width: 0;
}

.panel-eyebrow {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $pitch-faint;
}

.panel-title {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: $pitch-ink;
}

.panel-desc {
  display: block;
  margin-top: 6px;
  max-width: 620px;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.sub-tab-hover {
  opacity: 0.9;
}

.seg {
  display: inline-flex;
  gap: 6px;
  padding: 5px;
  margin-bottom: 16px;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.12);
  background: rgba(10, 15, 22, 0.72);
}

.seg-item {
  min-width: 116px;
  padding: 8px 18px;
  border-radius: 9px;
  border: 1px solid transparent;
  text-align: center;
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.seg-item--active {
  border-color: rgba(46, 230, 197, 0.35);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.18), rgba(46, 230, 197, 0.04));
}

.seg-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-muted;
}

.seg-item--active .seg-txt {
  color: $pitch-ink;
}

@media (max-width: 560px) {
  .panel-head {
    flex-direction: column;
    align-items: stretch;
  }

  .seg {
    display: flex;
  }

  .seg-item {
    flex: 1;
    min-width: 0;
  }
}
</style>
