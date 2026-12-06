<template>
  <view class="mine-panel">
    <view class="mine-grid">
      <view class="mine-card">
        <text class="mine-kicker">IDENTITY</text>

        <view class="mine-avatar" :class="{ 'mine-avatar--on': hasLogin }">
          <view class="mine-avatar-icon i-carbon-user" />
        </view>

        <text class="mine-name">{{ hasLogin ? displayName : t('mine.guestTitle') }}</text>
        <text class="mine-hint">{{ hasLogin ? walletHint : t('mine.loginHint') }}</text>

        <view class="mine-actions">
          <view
            v-if="!hasLogin"
            class="mine-btn mine-btn--primary"
            hover-class="mine-btn-hover"
            @click="onLogin"
          >
            <view class="mine-btn-icon i-carbon-wallet" />
            <text class="mine-btn-txt">{{ t('user.login') }}</text>
          </view>
          <template v-else>
            <view class="mine-btn" hover-class="mine-btn-hover" @click="onConnectWallet">
              <view class="mine-btn-icon i-carbon-wallet" />
              <text class="mine-btn-txt">{{ walletReady ? t('user.tronReady') : t('user.tronConnect') }}</text>
            </view>
            <view class="mine-btn mine-btn--ghost" hover-class="mine-btn-hover" @click="onLogout">
              <view class="mine-btn-icon i-carbon-logout" />
              <text class="mine-btn-txt">{{ t('user.logout') }}</text>
            </view>
          </template>
        </view>

        <view class="mine-divider" />

        <view class="mine-row" hover-class="mine-row-hover" @click="createOpen = true">
          <view class="mine-row-icon i-carbon-add" />
          <view class="mine-row-main">
            <text class="mine-row-k">{{ t('project.create') }}</text>
            <text class="mine-row-v">{{ t('mine.createHint') }}</text>
          </view>
          <view class="mine-row-arrow i-carbon-arrow-right" />
        </view>

        <view class="mine-row" hover-class="mine-row-hover" @click="onDappAccess">
          <view class="mine-row-icon i-carbon-qr-code" />
          <view class="mine-row-main">
            <text class="mine-row-k">{{ t('user.dapp') }}</text>
            <text class="mine-row-v">{{ t('user.tronHint') }}</text>
          </view>
          <view class="mine-row-arrow i-carbon-arrow-right" />
        </view>

        <view v-if="!role.serviceCompany" class="mine-row" hover-class="mine-row-hover" @click="onApplyProxy">
          <view class="mine-row-icon i-carbon-tool-kit" />
          <view class="mine-row-main">
            <text class="mine-row-k">{{ t('mine.serviceCompany') }}</text>
            <text class="mine-row-v">{{ t('mine.serviceCompanyHint') }}</text>
          </view>
          <view class="mine-row-arrow i-carbon-arrow-right" />
        </view>

        <view v-if="!role.guarantor" class="mine-row" hover-class="mine-row-hover" @click="onApplyGuarantor">
          <view class="mine-row-icon i-carbon-user-certification" />
          <view class="mine-row-main">
            <text class="mine-row-k">{{ t('mine.guarantor') }}</text>
            <text class="mine-row-v">{{ t('mine.guarantorHint') }}</text>
          </view>
          <view class="mine-row-arrow i-carbon-arrow-right" />
        </view>

        <view class="mine-row" hover-class="mine-row-hover" @click="onOpenVote">
          <view class="mine-row-icon i-carbon-checkbox-checked" />
          <view class="mine-row-main">
            <text class="mine-row-k">{{ t('nav.matters') }}</text>
            <text class="mine-row-v">破产 / 创业成功 / 终止服务公司 / 股本借用</text>
          </view>
          <view class="mine-row-arrow i-carbon-arrow-right" />
        </view>
      </view>

      <GccHolderPanel :quote="stats.quote" :capacity="stats.stakeCapacity" @done="refresh" />
    </view>

    <GccGuarantorApplyModal v-model="guarantorApplyOpen" @applied="onCompanyRoleApplied" />
    <GccProjectCreateModal v-model="createOpen" @created="onProjectCreated" />
  </view>
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { useTokenStore } from '@/pages/pitch/user/store/token'
import { logoutToHome } from '@/utils/logoutToHome'
import { openDappAccessModal } from '@/utils/moduleAuth'
import { toLoginPage } from '@/utils/toLoginPage'
import { useGccChainStats } from '../composables/useGccChainStats'
import { useGccCompanyRole } from '../composables/useGccCompanyRole'
import { useTronWallet } from '../composables/useTronWallet'
import { useLocale } from '../i18n/useLocale'
import GccGuarantorApplyModal from './GccGuarantorApplyModal.vue'
import GccHolderPanel from './GccHolderPanel.vue'
import GccProjectCreateModal from './GccProjectCreateModal.vue'

defineOptions({ name: 'GccMinePanel' })

const { t } = useLocale()
const tokenStore = useTokenStore()
const { address: walletAddress, ready: walletReady, connectTronWallet, shortAddress } = useTronWallet()
const { stats, refresh } = useGccChainStats()
const { role, refresh: refreshCompanyRole } = useGccCompanyRole()

/** 「服务」「担保」两个面板按身份隐藏，申请入口收在这里 */
const guarantorApplyOpen = ref(false)
/** 发起项目也从「我的」进（原项目页顶部按钮已撤） */
const createOpen = ref(false)

const hasLogin = computed(() => tokenStore.updateNowTime().hasLogin)

const displayName = computed(() => {
  if (walletAddress.value)
    return shortAddress(walletAddress.value)
  return t('user.wallet')
})

const walletHint = computed(() => {
  if (walletAddress.value)
    return t('user.tronReady')
  return t('user.tronHint')
})

onMounted(() => {
  void refresh()
  void refreshCompanyRole()
})

function onLogin(): void {
  toLoginPage()
}

async function onConnectWallet(): Promise<void> {
  await connectTronWallet()
}

async function onLogout(): Promise<void> {
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: t('user.logoutTitle'),
      content: t('user.logoutBody'),
      confirmText: t('user.logoutOk'),
      cancelText: t('user.cancel'),
      success: r => resolve(Boolean(r.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed)
    return
  await logoutToHome(false)
  uni.showToast({ title: t('user.loggedOut'), icon: 'none' })
}

function onDappAccess(): void {
  openDappAccessModal('access')
}

/**
 * 服务公司地址在部署合约时写入，`setProxy` 调用会失败，没有链上申请入口。
 * 这里把规则和当前地址讲清楚，不再用一个点了必然失败的表单。
 */
function onApplyProxy(): void {
  const current = role.proxy ? `当前服务公司：${role.proxy}` : '链上还没有写入服务公司地址'
  uni.showModal({
    title: t('mine.serviceCompany'),
    content: `服务公司地址在部署合约时写入链上，setProxy 调用会失败，不能自助申请或更换。\n${current}\n创业成功后可发起「终止服务公司」投票，通过后地址清空，不写入新地址。`,
    showCancel: false,
    confirmText: '知道了',
  })
}

function onApplyGuarantor(): void {
  guarantorApplyOpen.value = true
}

function onCompanyRoleApplied(): void {
  void refreshCompanyRole()
}

/** 项目已写入链上目录：把公共统计里的库存/流通等跟着刷一遍 */
function onProjectCreated(): void {
  void refresh()
}

function onOpenVote(): void {
  uni.redirectTo({ url: '/pages/gcc/index?panel=matters' })
}
</script>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.mine-panel {
  min-height: 200px;
}

.mine-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

.mine-card {
  padding: 20px 18px;
  border-radius: 16px;
  border: 1px solid rgba(120, 180, 220, 0.14);
  background: rgba(10, 15, 22, 0.72);
  backdrop-filter: blur(14px);
}

.mine-kicker {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: $pitch-faint;
}

.mine-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 18px auto 12px;
  border-radius: 20px;
  border: 1px solid rgba(46, 230, 197, 0.28);
  background: linear-gradient(150deg, rgba(46, 230, 197, 0.16), rgba(46, 230, 197, 0.03));
}

.mine-avatar--on {
  box-shadow: 0 10px 30px rgba(46, 230, 197, 0.14);
}

.mine-avatar-icon {
  width: 30px;
  height: 30px;
  font-size: 30px;
  color: $pitch-cyan;
}

.mine-name {
  display: block;
  text-align: center;
  font-size: 17px;
  font-weight: 700;
  color: $pitch-ink;
}

.mine-hint {
  display: block;
  margin-top: 6px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: $pitch-muted;
}

.mine-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.mine-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 999px;
  border: 1px solid rgba(120, 180, 220, 0.18);
  background: rgba(255, 255, 255, 0.03);
  min-width: 0;
}

.mine-btn--primary {
  border-color: rgba(46, 230, 197, 0.45);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.24), rgba(46, 230, 197, 0.08));
}

.mine-btn--ghost {
  flex: 0 0 auto;
}

.mine-btn-hover {
  opacity: 0.88;
}

.mine-btn-icon {
  width: 15px;
  height: 15px;
  font-size: 15px;
  color: $pitch-cyan;
  flex-shrink: 0;
}

.mine-btn-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mine-divider {
  height: 1px;
  margin: 16px 0 6px;
  background: rgba(120, 180, 220, 0.1);
}

.mine-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  border-radius: 10px;
}

.mine-row-hover {
  background: rgba(46, 230, 197, 0.06);
}

.mine-row-icon {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-cyan;
  flex-shrink: 0;
}

.mine-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mine-row-k {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
}

.mine-row-v {
  font-size: 11px;
  color: $pitch-faint;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mine-row-arrow {
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-faint;
  flex-shrink: 0;
}

@media (min-width: 900px) {
  .mine-grid {
    grid-template-columns: 340px minmax(0, 1fr);
    align-items: start;
  }
}
</style>
