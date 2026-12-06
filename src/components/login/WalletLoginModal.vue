<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { useModuleLoginModalStore, useModuleTokenStore } from '@/utils/moduleAuth'
import { currRoute } from '@/utils'
import { jump } from '@/utils/jump'
import { openPrivacyPolicy, openUserAgreement } from '@/utils/legalPages'
import { reloadCurrentPage } from '@/utils/reloadCurrentPage'
import { isTronLinkInjected } from '@/pages/gcc/constants/tronLinkInstall'
import { isLocalDebugPage, LOCAL_TRON_FULL_HOST } from '@/pages/gcc/constants/tronNodes'
import { useDappAccessModalStore } from '@/pages/gcc/store/dappAccessModal'
import { connectTronWallet, tronWalletAddress, tronWalletReady, shortTronAddress } from '@/pages/gcc/composables/useTronWallet'

defineOptions({ name: 'WalletLoginModal' })

const loginModalStore = useModuleLoginModalStore()
const { visible, pendingJump } = storeToRefs(loginModalStore)
const tokenStore = useModuleTokenStore()
const dappAccessModalStore = useDappAccessModalStore()

const agreed = ref(false)
const submitting = ref(false)
const errorMsg = ref('')

const isH5 = ref(false)
const localDebug = ref(false)
// #ifdef H5
isH5.value = true
localDebug.value = isLocalDebugPage()
// #endif

const hasExtension = ref(isTronLinkInjected())

function syncExtension(): void {
  hasExtension.value = isTronLinkInjected()
}

onMounted(() => {
  errorMsg.value = ''
  agreed.value = false
  syncExtension()
  // #ifdef H5
  if (typeof window !== 'undefined')
    window.addEventListener('tronLink#initialized', syncExtension)
  // #endif
})

onUnmounted(() => {
  // #ifdef H5
  if (typeof window !== 'undefined')
    window.removeEventListener('tronLink#initialized', syncExtension)
  // #endif
})

function runAfterLoginSuccess() {
  const pending = pendingJump.value
  loginModalStore.close()
  const pendingPath = pending?.pathOrUrl?.trim()
  if (pendingPath) {
    const currentPathOnly = currRoute().path.split('?')[0]
    const pendingPathOnly = pendingPath.split('?')[0]
    if (pendingPathOnly !== currentPathOnly) {
      jump(pendingPath, pending.title, { ...pending.options, _skipLoginCheck: true })
      return
    }
  }
  reloadCurrentPage()
}

async function handleConnectOnly() {
  errorMsg.value = ''
  if (!isH5.value) {
    errorMsg.value = '请使用浏览器 H5 打开本站'
    return
  }
  if (!isTronLinkInjected()) {
    errorMsg.value = '未检测到 TronLink，请使用右上角 DApp 访问扫码登录'
    return
  }
  await connectTronWallet()
}

async function handleWalletLogin() {
  if (!agreed.value) {
    uni.showToast({ title: '请先阅读并同意协议', icon: 'none' })
    return
  }
  if (!isH5.value) {
    errorMsg.value = '区块链登录请在浏览器 H5 使用 TronLink'
    return
  }
  if (!isTronLinkInjected()) {
    errorMsg.value = '请使用右上角 DApp 访问，或在电脑安装 TronLink 扩展'
    return
  }
  submitting.value = true
  errorMsg.value = ''
  try {
    await tokenStore.walletLogin()
    runAfterLoginSuccess()
  }
  catch (e: any) {
    errorMsg.value = e?.message || '钱包登录失败'
  }
  finally {
    submitting.value = false
  }
}

function handleClose() {
  loginModalStore.close()
}

function openDappScanLogin() {
  loginModalStore.close()
  dappAccessModalStore.open('scanLogin', pendingJump.value)
}
</script>

<template>
  <view v-if="visible" class="wallet-login-root" @click="handleClose">
    <view class="wallet-sheet" @click.stop>
      <text class="wallet-kicker">TRON · TronLink 扩展</text>
      <text class="wallet-title">钱包登录</text>
      <text class="wallet-desc">本页登录需 TronLink 注入当前浏览器。无扩展时请用右上角「DApp访问」扫码，在手机上登录。</text>
      <text v-if="localDebug" class="wallet-local">本地调试连接 {{ LOCAL_TRON_FULL_HOST }}。请在 TronLink 顶部把网络改成自定义节点，填入这个地址。钱包停在 Nile 或主网时，授权会去请求远程节点。</text>

      <view v-if="!isH5" class="wallet-banner wallet-banner--warn">
        <text class="wallet-banner-txt">小程序/App 暂不支持；请复制链接到 Chrome 等浏览器打开。</text>
      </view>

      <view v-else-if="!hasExtension" class="wallet-fallback">
        <text class="wallet-fallback-txt">未检测到 TronLink 扩展，无法在本页授权。</text>
        <view class="wallet-fallback-btn" hover-class="wallet-fallback-btn-hover" @click="openDappScanLogin">
          <text class="wallet-fallback-btn-txt">改用扫码登录（DApp 访问）</text>
        </view>
      </view>

      <view v-else class="wallet-ready">
        <view class="wallet-status-row">
          <text class="wallet-status-label">钱包</text>
          <text v-if="tronWalletReady" class="wallet-status-ok">{{ shortTronAddress(tronWalletAddress) }}</text>
          <text v-else class="wallet-status-pending">未授权</text>
        </view>
        <view v-if="!tronWalletReady" class="wallet-link-btn" hover-class="wallet-link-btn-hover" @click="handleConnectOnly">
          <text class="wallet-link-btn-txt">在 TronLink 中授权</text>
        </view>
      </view>

      <view class="wallet-agree" @click="agreed = !agreed">
        <view class="wallet-check" :class="{ 'wallet-check--on': agreed }">
          <view v-if="agreed" class="wallet-check-icon i-carbon-checkmark" />
        </view>
        <text class="wallet-agree-txt">我已阅读并同意</text>
        <text class="wallet-link" @click.stop="openUserAgreement">《用户协议》</text>
        <text class="wallet-agree-txt">与</text>
        <text class="wallet-link" @click.stop="openPrivacyPolicy">《隐私政策》</text>
      </view>

      <view
        class="wallet-submit"
        :class="{ 'wallet-submit--disabled': submitting || !hasExtension || !isH5 }"
        hover-class="wallet-submit-hover"
        @click="handleWalletLogin"
      >
        <text class="wallet-submit-txt">{{ submitting ? '登录中…' : '确认登录' }}</text>
      </view>

      <text v-if="errorMsg" class="wallet-err">{{ errorMsg }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.wallet-login-root {
  position: fixed;
  inset: 0;
  z-index: 9998;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
}

.wallet-sheet {
  width: 100%;
  max-width: 420px;
  padding: 24px 22px;
  border-radius: 20px;
  @include pitch-card;
}

.wallet-kicker {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: $pitch-cyan;
}

.wallet-title {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  font-weight: 750;
  @include pitch-brand-font;
  color: $pitch-ink;
}

.wallet-desc {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  color: $pitch-muted;
  line-height: 1.5;
}

.wallet-local {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: $pitch-cyan;
  line-height: 1.5;
}

.wallet-banner {
  margin-top: 16px;
  padding: 12px;
  border-radius: 12px;
}

.wallet-banner--warn {
  background: rgba(228, 87, 77, 0.1);
  border: 1px solid rgba(228, 87, 77, 0.25);
}

.wallet-banner-txt {
  font-size: 12px;
  color: #ffb0a0;
  line-height: 1.45;
}

.wallet-fallback {
  margin-top: 18px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px dashed rgba(120, 180, 220, 0.2);
  text-align: center;
}

.wallet-fallback-txt {
  font-size: 12px;
  color: $pitch-muted;
  line-height: 1.5;
}

.wallet-fallback-btn {
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(46, 230, 197, 0.12);
  border: 1px solid rgba(46, 230, 197, 0.28);
}

.wallet-fallback-btn-txt {
  font-size: 13px;
  font-weight: 650;
  color: $pitch-cyan;
}

.wallet-fallback-btn-hover {
  opacity: 0.9;
}

.wallet-ready {
  margin-top: 18px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(120, 180, 220, 0.12);
}

.wallet-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.wallet-status-label {
  font-size: 13px;
  color: $pitch-muted;
}

.wallet-status-ok {
  font-size: 13px;
  font-family: ui-monospace, monospace;
  color: $pitch-cyan;
}

.wallet-status-pending {
  font-size: 13px;
  color: $pitch-faint;
}

.wallet-link-btn {
  margin-top: 12px;
  text-align: center;
  padding: 8px;
}

.wallet-link-btn-txt {
  font-size: 13px;
  color: $pitch-cyan;
  text-decoration: underline;
}

.wallet-agree {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 18px;
  font-size: 12px;
}

.wallet-check {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 5px;
  border: 1px solid rgba(120, 180, 220, 0.4);
  background: rgba(0, 0, 0, 0.28);
  transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.wallet-check--on {
  border-color: rgba(46, 230, 197, 0.85);
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.92), rgba(20, 184, 166, 0.85));
  box-shadow: 0 0 0 3px rgba(46, 230, 197, 0.12);
}

.wallet-check-icon {
  width: 12px;
  height: 12px;
  font-size: 12px;
  color: #04120f;
}

.wallet-agree-txt {
  color: $pitch-muted;
}

.wallet-link {
  color: $pitch-cyan;
}

.wallet-submit {
  margin-top: 16px;
  padding: 12px;
  text-align: center;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(46, 230, 197, 0.22) 0%, rgba(46, 230, 197, 0.08) 100%);
  border: 1px solid rgba(46, 230, 197, 0.35);
}

.wallet-submit--disabled {
  opacity: 0.45;
}

.wallet-submit-txt {
  font-size: 15px;
  font-weight: 650;
  color: $pitch-cyan;
}

.wallet-err {
  display: block;
  margin-top: 12px;
  font-size: 12px;
  color: #f87171;
  line-height: 1.45;
}
</style>
