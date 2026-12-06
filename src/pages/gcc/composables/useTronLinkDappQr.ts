import { ref, watch, type Ref } from 'vue'
import QRCode from 'qrcode'
import {
  buildTronLinkOpenDappDeepLink,
  getCurrentH5PageUrl,
  isTronLinkInjected,
} from '@/pages/gcc/constants/tronLinkInstall'

const QR_WIDTH = 220

export function useTronLinkDappQr(active: Ref<boolean>) {
  const qrDataUrl = ref('')
  const loading = ref(false)

  async function refresh() {
    qrDataUrl.value = ''
    if (!active.value)
      return
    const pageUrl = getCurrentH5PageUrl()
    if (!pageUrl)
      return
    loading.value = true
    try {
      const deepLink = buildTronLinkOpenDappDeepLink(pageUrl)
      qrDataUrl.value = await QRCode.toDataURL(deepLink, { width: QR_WIDTH, margin: 1 })
    }
    catch {
      qrDataUrl.value = ''
    }
    finally {
      loading.value = false
    }
  }

  watch(
    active,
    (v) => {
      if (v)
        void refresh()
      else
        qrDataUrl.value = ''
    },
    { immediate: true },
  )

  return {
    qrDataUrl,
    loading,
    refresh,
    hasWalletInjection: () => isTronLinkInjected(),
  }
}
