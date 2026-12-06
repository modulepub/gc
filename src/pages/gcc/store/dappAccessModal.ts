import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { IPendingJump } from '@/pages/pitch/user/store/loginModal'

export type DappAccessModalIntent = 'access' | 'scanLogin'

export const useDappAccessModalStore = defineStore('gcc-dappAccessModal', () => {
  const visible = ref(false)
  const intent = ref<DappAccessModalIntent>('access')
  /** 从「需登录跳转」进入时保留，供后续二维码带 redirect 等扩展 */
  const pendingJump = ref<IPendingJump | null>(null)

  function open(mode: DappAccessModalIntent = 'access', pending: IPendingJump | null = null) {
    intent.value = mode
    pendingJump.value = pending
    visible.value = true
  }

  function close() {
    visible.value = false
    pendingJump.value = null
  }

  return { visible, intent, pendingJump, open, close }
})
