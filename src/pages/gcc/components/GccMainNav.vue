<script lang="ts" setup>
import type { CommunityPanelKey } from '../constants/hub'
import type { MessageKey } from '../i18n/messages'
import { useGccCompanyRole } from '../composables/useGccCompanyRole'
import { canSeeCommunityPanel, COMMUNITY_MAIN_NAV } from '../constants/hub'
import { useLocale } from '../i18n/useLocale'

defineOptions({ name: 'GccMainNav' })

const model = defineModel<CommunityPanelKey>({ required: true })
const { t } = useLocale()
const { role } = useGccCompanyRole()

/** 「服务」「担保」只给链上身份是该公司的人看，其余地址不进这两个面板 */
const navItems = computed(() => COMMUNITY_MAIN_NAV.filter(item => canSeeCommunityPanel(item.key, role)))

const navKey: Record<CommunityPanelKey, MessageKey> = {
  projects: 'nav.projects',
  proxy: 'nav.proxy',
  guarantor: 'nav.guarantor',
  matters: 'nav.matters',
  mine: 'nav.mine',
}

function pick(key: CommunityPanelKey): void {
  if (model.value === key)
    return
  model.value = key
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    if (key === 'projects')
      url.searchParams.delete('panel')
    else
      url.searchParams.set('panel', key)
    window.history.replaceState({}, '', url.toString())
  }
}
</script>

<template>
  <!-- i-carbon-tree i-carbon-tool-kit i-carbon-user-certification i-carbon-checkbox-checked i-carbon-user-avatar -->
  <view class="main-nav">
    <view
      v-for="item in navItems"
      :key="item.key"
      class="main-nav-item"
      :class="{ 'main-nav-item--active': model === item.key }"
      hover-class="main-nav-item-hover"
      @click="pick(item.key)"
    >
      <view class="main-nav-icon" :class="item.icon" />
      <text class="main-nav-label">{{ t(navKey[item.key]) }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/pages/pitch/styles/pitch-theme.scss';

.main-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  margin-left: 10px;
  padding: 3px;
  box-sizing: border-box;
}

.main-nav-item {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.main-nav-item--active {
  background: rgba(46, 230, 197, 0.12);
  border-color: rgba(46, 230, 197, 0.28);
}

.main-nav-item-hover {
  opacity: 0.9;
}

.main-nav-icon {
  width: 16px;
  height: 16px;
  font-size: 16px;
  color: $pitch-faint;
  flex-shrink: 0;
}

.main-nav-item--active .main-nav-icon {
  color: $pitch-cyan;
}

.main-nav-label {
  font-size: 13px;
  font-weight: 600;
  color: $pitch-faint;
  line-height: 1.2;
  white-space: nowrap;
}

.main-nav-item--active .main-nav-label {
  color: $pitch-ink;
}

@media (max-width: 720px) {
  .main-nav {
    margin-left: 4px;
    gap: 0;
  }

  .main-nav-item {
    padding: 7px 9px;
    gap: 4px;
  }

  .main-nav-icon {
    width: 15px;
    height: 15px;
    font-size: 15px;
  }

  .main-nav-label {
    font-size: 12px;
  }
}

@media (max-width: 480px) {
  .main-nav-label {
    display: none;
  }

  .main-nav-item {
    padding: 7px;
  }
}
</style>
