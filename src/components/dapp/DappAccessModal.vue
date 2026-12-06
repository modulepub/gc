<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { useDappAccessModalStore } from '@/pages/gcc/store/dappAccessModal'
import { useTronLinkDappQr } from '@/pages/gcc/composables/useTronLinkDappQr'
import {
  copyCurrentH5PageUrl,
  isMobileH5Browser,
  openCurrentSiteInTronLinkApp,
  openTronLinkChromeExtension,
  openTronLinkMobileDownload,
} from '@/pages/gcc/constants/tronLinkInstall'

defineOptions({ name: 'DappAccessModal' })

const modalStore = useDappAccessModalStore()
const { visible, intent } = storeToRefs(modalStore)

const isH5 = ref(false)
// #ifdef H5
isH5.value = true
// #endif

const isMobileH5 = ref(false)
const { qrDataUrl, loading, refresh: refreshQr } = useTronLinkDappQr(visible)

watch(visible, (v) => {
  if (v)
    isMobileH5.value = isMobileH5Browser()
})

const title = computed(() => (intent.value === 'scanLogin' ? '扫码登录' : 'DApp 访问'))

function handleClose() {
  modalStore.close()
}
</script>

<template>
  <view v-if="visible" class="dapp-access-root" @click="handleClose">
    <view class="dapp-access-sheet" @click.stop>
      <text class="dapp-access-kicker">TronLink · 手机 DApp 浏览器</text>
      <text class="dapp-access-title">{{ title }}</text>

      <view v-if="!isH5" class="dapp-access-banner">
        <text class="dapp-access-banner-txt">请在浏览器 H5 打开本站后使用 DApp 访问。</text>
      </view>

      <template v-else>
        <text v-if="intent === 'scanLogin'" class="dapp-access-desc">
          当前电脑未安装 TronLink 扩展，无法在本页弹出钱包授权。请用手机 TronLink「扫一扫」下方二维码，在 App 内置浏览器打开本站后，点右上角「钱包登录」完成登录。
        </text>
        <text v-else class="dapp-access-desc">
          用 TronLink App 扫二维码，会在内置 DApp 浏览器打开本站，无需手输网址。打开后可在手机端登录、浏览与操作。
        </text>

        <text class="dapp-access-note">
          说明：扫码登录只在手机里完成钱包授权，电脑浏览器不会执行链上签名。若要在电脑上进行链上交互，请安装 Chrome 扩展并连接 TronLink。
        </text>

        <view v-if="loading" class="dapp-qr-placeholder">
          <text class="dapp-qr-placeholder-txt">二维码生成中…</text>
        </view>
        <image
          v-else-if="qrDataUrl"
          class="dapp-qr-img"
          :src="qrDataUrl"
          mode="aspectFit"
        />
        <view v-else class="dapp-qr-placeholder">
          <text class="dapp-qr-placeholder-txt">二维码未生成</text>
          <view class="dapp-qr-retry" hover-class="dapp-btn-hover" @click="refreshQr">
            <text class="dapp-qr-retry-txt">点击重试</text>
          </view>
        </view>

        <text class="dapp-qr-hint">请使用 TronLink App 内的「扫一扫」，不要用微信扫。</text>

        <view
          v-if="isMobileH5"
          class="dapp-btn dapp-btn--primary"
          hover-class="dapp-btn-hover"
          @click="openCurrentSiteInTronLinkApp"
        >
          <text class="dapp-btn-txt">在 TronLink 中打开本站</text>
        </view>

        <view class="dapp-btn-row">
          <view class="dapp-btn dapp-btn--ghost" hover-class="dapp-btn-hover" @click="openTronLinkMobileDownload">
            <text class="dapp-btn-txt">下载 TronLink App</text>
          </view>
          <view class="dapp-btn dapp-btn--ghost" hover-class="dapp-btn-hover" @click="copyCurrentH5PageUrl">
            <text class="dapp-btn-txt">复制本站链接</text>
          </view>
        </view>

        <view class="dapp-chain-link" hover-class="dapp-btn-hover" @click="openTronLinkChromeExtension">
          <text class="dapp-chain-link-txt">电脑链上操作 · 安装 Chrome 扩展</text>
        </view>
      </template>

      <view class="dapp-close" hover-class="dapp-btn-hover" @click="handleClose">
        <text class="dapp-close-txt">关闭</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.dapp-access-root {
  position: fixed;
  inset: 0;
  z-index: 9997;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
}

.dapp-access-sheet {
  width: 100%;
  max-width: 400px;
  max-height: min(92vh, 720px);
  overflow-y: auto;
  padding: 22px 20px;
  border-radius: 20px;
  @include pitch-card;
}

.dapp-access-kicker {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: $pitch-cyan;
}

.dapp-access-title {
  display: block;
  margin-top: 6px;
  font-size: 20px;
  font-weight: 750;
  @include pitch-brand-font;
  color: $pitch-ink;
}

.dapp-access-desc,
.dapp-access-note {
  display: block;
  margin-top: 12px;
  font-size: 12px;
  line-height: 1.55;
  color: $pitch-muted;
  text-align: left;
}

.dapp-access-note {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(46, 230, 197, 0.06);
  border: 1px solid rgba(46, 230, 197, 0.14);
  color: rgba(200, 225, 240, 0.88);
}

.dapp-access-banner {
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(228, 87, 77, 0.1);
  border: 1px solid rgba(228, 87, 77, 0.25);
}

.dapp-access-banner-txt {
  font-size: 12px;
  color: #ffb0a0;
  line-height: 1.45;
}

.dapp-qr-placeholder {
  margin: 16px auto 0;
  width: 220px;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
}

.dapp-qr-retry {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(46, 230, 197, 0.28);
}

.dapp-qr-retry-txt {
  font-size: 12px;
  color: $pitch-cyan;
}

.dapp-qr-placeholder-txt {
  font-size: 12px;
  color: $pitch-faint;
}

.dapp-qr-img {
  display: block;
  margin: 16px auto 0;
  width: 220px;
  height: 220px;
  border-radius: 12px;
  background: #fff;
  padding: 8px;
  box-sizing: border-box;
}

.dapp-qr-hint {
  display: block;
  margin-top: 10px;
  font-size: 11px;
  color: $pitch-faint;
  text-align: center;
}

.dapp-btn {
  margin-top: 10px;
  padding: 11px 14px;
  border-radius: 12px;
  text-align: center;
}

.dapp-btn--primary {
  background: rgba(46, 230, 197, 0.14);
  border: 1px solid rgba(46, 230, 197, 0.32);
}

.dapp-btn--ghost {
  flex: 1;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(120, 180, 220, 0.18);
}

.dapp-btn-row {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.dapp-btn-txt {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-cyan;
}

.dapp-btn--ghost .dapp-btn-txt {
  color: $pitch-ink;
}

.dapp-chain-link {
  margin-top: 14px;
  padding: 8px;
  text-align: center;
}

.dapp-chain-link-txt {
  font-size: 12px;
  color: $pitch-muted;
  text-decoration: underline;
}

.dapp-close {
  margin-top: 16px;
  padding: 10px;
  text-align: center;
  border-radius: 12px;
  border: 1px solid rgba(120, 180, 220, 0.12);
}

.dapp-close-txt {
  font-size: 14px;
  color: $pitch-muted;
}

.dapp-btn-hover {
  opacity: 0.88;
}
</style>
