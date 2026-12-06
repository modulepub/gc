<script lang="ts" setup>
import { useTokenStore } from '@/pages/pitch/user/store/token'
import { logoutToHome } from '@/utils/logoutToHome'
import { toLoginPage } from '@/utils/toLoginPage'
import { openDappAccessModal } from '@/utils/moduleAuth'
import { usePitchVoteBadge } from '../composables/usePitchVoteBadge'
import { useTronWallet } from '@/pages/gcc/composables/useTronWallet'
import { useLocale } from '@/pages/gcc/i18n/useLocale'

defineOptions({ name: 'PitchUserBar' })

withDefaults(defineProps<{
  align?: 'left' | 'right'
}>(), {
  align: 'right',
})

const emit = defineEmits<{
  navigate: []
}>()

const defaultAvatar = '/static/avatar-default.svg'
const tokenStore = useTokenStore()

const menuOpen = ref(false)
const logoutSubmitting = ref(false)
const { voteBadge } = usePitchVoteBadge()
const { address: walletAddress, ready: walletReady, connecting: walletConnecting, connectTronWallet, shortAddress } = useTronWallet()
const { t } = useLocale()

const hasLogin = computed(() => tokenStore.updateNowTime().hasLogin)

/** 身份完全来自钱包：不再请求 tg-boot 拿昵称/头像/账户编码 */
const displayName = computed(() => {
  if (!hasLogin.value)
    return t('user.guest')
  if (walletAddress.value)
    return `${t('user.wallet')}${shortAddress(walletAddress.value)}`
  return t('user.wallet')
})

function closeMenu(): void {
  menuOpen.value = false
}

function onGuestClick(): void {
  toLoginPage()
  emit('navigate')
}

function onDappAccessClick(): void {
  openDappAccessModal('access')
  emit('navigate')
}

function onUserClick(): void {
  menuOpen.value = !menuOpen.value
}

async function onConnectWallet(): Promise<void> {
  await connectTronWallet()
}

async function handleLogout(): Promise<void> {
  if (!hasLogin.value || logoutSubmitting.value)
    return

  closeMenu()
  await nextTick()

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

  logoutSubmitting.value = true
  uni.showLoading({ title: t('user.loggingOut'), mask: true })
  try {
    // 纯本地退出：不请求 tg-boot
    await logoutToHome(false)
    uni.showToast({ title: t('user.loggedOut'), icon: 'none' })
    emit('navigate')
  }
  finally {
    logoutSubmitting.value = false
    uni.hideLoading()
  }
}

watch(hasLogin, () => {
  if (!hasLogin.value)
    closeMenu()
})
</script>

<template>
  <view class="pitch-user-bar" :class="{ 'pitch-user-bar--right': align === 'right' }">
    <view class="dapp-access-entry" hover-class="dapp-access-entry-hover" @click.stop="onDappAccessClick">
      <view class="dapp-access-entry-icon i-carbon-qr-code" />
      <text class="dapp-access-entry-txt">{{ t('user.dapp') }}</text>
    </view>
    <!-- i-carbon-checkbox-checked i-carbon-user-profile i-carbon-logout i-carbon-user -->
    <!-- 未登录 -->
    <view
      v-if="!hasLogin"
      class="user-guest"
      hover-class="user-guest-hover"
      @click="onGuestClick"
    >
      <view class="user-avatar user-avatar--guest">
        <view class="user-avatar-icon i-carbon-user" />
      </view>
      <view class="user-meta user-meta--guest">
        <text class="user-name">{{ t('user.login') }}</text>
      </view>
    </view>

    <!-- 已登录 -->
    <view
      v-else
      class="user-authed"
      :class="{ 'is-open': menuOpen }"
      hover-class="user-guest-hover"
      @click="onUserClick"
    >
      <view class="user-avatar-wrap">
        <image class="user-avatar" :src="defaultAvatar" mode="aspectFill" />
        <view v-if="voteBadge > 0" class="user-avatar-badge">
          <text class="user-avatar-badge-txt">{{ voteBadge > 99 ? '99+' : voteBadge }}</text>
        </view>
      </view>
      <view class="user-meta">
        <text class="user-name">{{ displayName }}</text>
      </view>
      <view
        class="user-caret"
        :class="menuOpen ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
      />
    </view>

    <view v-if="hasLogin && menuOpen" class="user-menu-mask" @click.stop="closeMenu" />
    <view
      v-if="hasLogin && menuOpen"
      class="user-menu"
      @click.stop
    >
      <view class="user-menu-item" hover-class="user-menu-item-hover" @click="onConnectWallet">
        <view class="user-menu-icon i-carbon-wallet" />
        <view class="user-menu-wallet">
          <text class="user-menu-label">{{ walletReady ? t('user.tronReady') : t('user.tronConnect') }}</text>
          <text v-if="walletReady" class="user-menu-wallet-addr">{{ shortAddress(walletAddress) }}</text>
          <text v-else class="user-menu-wallet-hint">{{ walletConnecting ? t('user.tronBusy') : t('user.tronHint') }}</text>
        </view>
      </view>
      <view class="user-menu-divider" />
      <view
        class="user-menu-item user-menu-item--danger"
        :class="{ 'is-busy': logoutSubmitting }"
        hover-class="user-menu-item-hover"
        @click="handleLogout"
      >
        <view class="user-menu-icon i-carbon-logout" />
        <text class="user-menu-label">
          {{ logoutSubmitting ? t('user.loggingOut') : t('user.logout') }}
        </text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-user-bar {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.dapp-access-entry {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(120, 180, 220, 0.16);
  flex-shrink: 0;
}

.dapp-access-entry-hover {
  opacity: 0.9;
}

.dapp-access-entry-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-cyan;
}

.dapp-access-entry-txt {
  font-size: 12px;
  font-weight: 600;
  color: $pitch-cyan;
  white-space: nowrap;
}

.pitch-user-bar--right .user-menu {
  left: auto;
  right: 0;
}

.user-guest,
.user-authed {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px 6px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid transparent;
  transition: border-color 0.2s ease, background 0.2s ease;
  max-width: 168px;
}

.user-authed.is-open {
  border-color: rgba(46, 230, 197, 0.28);
  background: rgba(46, 230, 197, 0.06);
}

.user-guest-hover {
  opacity: 0.9;
}

.user-avatar {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(46, 230, 197, 0.35);
  background: #121821;
}

.user-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.user-avatar-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: #e4574d;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-avatar-badge-txt {
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  line-height: 1;
}

.user-avatar--guest {
  display: flex;
  align-items: center;
  justify-content: center;
  border-color: rgba(120, 180, 220, 0.2);
}

.user-avatar-icon {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-faint;
}

.user-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-ink;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-caret {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  font-size: 14px;
  color: $pitch-faint;
}

.user-menu-mask {
  position: fixed;
  inset: 0;
  z-index: 30;
}

.user-menu {
  position: absolute;
  left: 0;
  top: calc(100% + 8px);
  z-index: 31;
  width: 196px;
  padding: 6px;
  border-radius: 12px;
  background: rgba(10, 16, 22, 0.98);
  border: 1px solid rgba(120, 180, 220, 0.16);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

.user-menu-code {
  padding: 8px 10px;
  margin-bottom: 4px;
  border-radius: 8px;
}

.user-menu-code-label {
  display: block;
  font-size: 10px;
  color: $pitch-faint;
  margin-bottom: 2px;
}

.user-menu-code-value {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: $pitch-cyan;
  word-break: break-all;
}

.user-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 10px;
  border-radius: 8px;
}

.user-menu-item-hover {
  background: rgba(46, 230, 197, 0.08);
}

.user-menu-item--danger .user-menu-label,
.user-menu-item--danger .user-menu-icon {
  color: #ffb0a0;
}

.user-menu-item.is-busy {
  opacity: 0.55;
}

.user-menu-icon {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-muted;
  flex-shrink: 0;
}

.user-menu-icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-menu-badge {
  position: absolute;
  top: -6px;
  right: -8px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: #e4574d;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-menu-badge-txt {
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  line-height: 1;
}

.user-menu-label {
  font-size: 13px;
  color: $pitch-ink;
  font-weight: 500;
}

.user-menu-divider {
  height: 1px;
  margin: 2px 6px;
  background: rgba(120, 180, 220, 0.1);
}

.user-meta--guest .user-name {
  color: $pitch-cyan;
}

.user-menu-wallet {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-menu-wallet-addr {
  font-size: 10px;
  font-family: ui-monospace, monospace;
  color: $pitch-cyan;
}

.user-menu-wallet-hint {
  font-size: 10px;
  color: $pitch-faint;
}

@media (max-width: 480px) {
  .user-authed .user-meta,
  .user-authed .user-caret {
    display: none;
  }

  .user-guest,
  .user-authed {
    padding: 4px 8px 4px 4px;
    max-width: none;
  }

  .user-guest .user-meta--guest {
    display: flex;
  }
}
</style>
