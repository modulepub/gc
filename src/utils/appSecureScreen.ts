/**
 * App 端禁止系统截屏 / 录屏（Android FLAG_SECURE；iOS 需 ext 插件时可走 uni.setUserCaptureScreen）。
 * H5 / 小程序无效。
 */
export function shouldDisableScreenCapture(): boolean {
  const flag = String(import.meta.env.VITE_APP_DISABLE_SCREEN_CAPTURE || '').trim().toLowerCase()
  if (flag === '1' || flag === 'true' || flag === 'yes')
    return true
  const home = String(import.meta.env.VITE_APP_HOME_PATH || '').trim().replace(/^\/+/, '')
  return home.startsWith('pages/saipiao/')
}

/** 开启防截屏录屏；重复调用安全（onShow 时建议再次调用） */
export function applyAppSecureScreenBlock() {
  // #ifdef APP-PLUS
  if (!shouldDisableScreenCapture())
    return

  try {
    const uniAny = uni as UniNamespace.Uni & {
      setUserCaptureScreen?: (opts: {
        enable: boolean
        success?: () => void
        fail?: (err: unknown) => void
      }) => void
    }
    if (typeof uniAny.setUserCaptureScreen === 'function') {
      uniAny.setUserCaptureScreen({
        enable: false,
        fail: (err) => {
          console.warn('[secure-screen] setUserCaptureScreen failed', err)
          applyAndroidFlagSecure()
        },
      })
      return
    }
    applyAndroidFlagSecure()
  }
  catch (error) {
    console.warn('[secure-screen] apply failed', error)
  }
  // #endif
}

function applyAndroidFlagSecure() {
  // #ifdef APP-PLUS
  if (plus.os.name !== 'Android')
    return
  const activity = plus.android.runtimeMainActivity()
  const LayoutParams = plus.android.importClass('android.view.WindowManager$LayoutParams') as {
    FLAG_SECURE: number
  }
  const window = activity.getWindow()
  window.addFlags(LayoutParams.FLAG_SECURE)
  // #endif
}
