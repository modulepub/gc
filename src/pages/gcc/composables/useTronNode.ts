import { invalidateTronReadClient } from './tronReadClient'
import {
  buildTronNodePresets,
  defaultTronNetworkId,
  isLikelyValidFullHost,
  normalizeFullHost,
  TRON_NETWORK_STORAGE_KEY,
  type TronNodePreset,
} from '../constants/tronNodes'

const selectedNetworkId = ref('')
const customFullHost = ref('')

function loadStoredNetwork(): void {
  try {
    const stored = String(uni.getStorageSync(TRON_NETWORK_STORAGE_KEY) || '').trim()
    const presets = buildTronNodePresets()
    selectedNetworkId.value = presets.some(item => item.id === stored) ? stored : ''
  }
  catch {
    selectedNetworkId.value = ''
  }
}

loadStoredNetwork()

export function getActiveTronNetwork(): TronNodePreset | undefined {
  const presets = buildTronNodePresets()
  const id = selectedNetworkId.value || defaultTronNetworkId()
  return presets.find(item => item.id === id) || presets[0]
}

export function getEffectiveTronFullHost(): string {
  return getActiveTronNetwork()?.fullHost || ''
}

export function setTronNetwork(id: string): void {
  const preset = buildTronNodePresets().find(item => item.id === id)
  if (!preset) {
    uni.showToast({ title: '当前环境没有这个网络', icon: 'none' })
    return
  }
  selectedNetworkId.value = preset.id
  uni.setStorageSync(TRON_NETWORK_STORAGE_KEY, preset.id)
  invalidateTronReadClient()
}

export function setTronFullHost(fullHost: string): void {
  const h = normalizeFullHost(fullHost)
  const preset = buildTronNodePresets().find(item => item.fullHost === h)
  if (!preset || !isLikelyValidFullHost(h)) {
    uni.showToast({ title: '请从当前环境配置的网络里选择', icon: 'none' })
    return
  }
  setTronNetwork(preset.id)
}

export function clearTronFullHostOverride(): void {
  selectedNetworkId.value = ''
  try {
    uni.removeStorageSync(TRON_NETWORK_STORAGE_KEY)
  }
  catch { /* ignore */ }
  invalidateTronReadClient()
}

export function useTronNode() {
  const presets = computed<TronNodePreset[]>(() => buildTronNodePresets())
  const activeNetwork = computed(() => getActiveTronNetwork())
  const effectiveHost = computed(() => activeNetwork.value?.fullHost || '')
  const usingOverride = computed(() => Boolean(selectedNetworkId.value))

  function applyPreset(preset: TronNodePreset): void {
    setTronNetwork(preset.id)
  }

  function applyCustomInput(): void {
    const h = normalizeFullHost(customFullHost.value)
    if (!h) {
      uni.showToast({ title: '请输入节点地址', icon: 'none' })
      return
    }
    setTronFullHost(h)
    customFullHost.value = h
    uni.showToast({ title: '已使用自定义节点', icon: 'none' })
  }

  function resetToProjectDefault(): void {
    clearTronFullHostOverride()
    uni.showToast({ title: '已恢复项目默认节点', icon: 'none' })
  }

  return {
    presets,
    activeNetwork,
    effectiveHost,
    usingOverride,
    customFullHost,
    applyPreset,
    applyCustomInput,
    resetToProjectDefault,
  }
}
