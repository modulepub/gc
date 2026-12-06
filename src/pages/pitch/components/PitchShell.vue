<script lang="ts" setup>
import PitchBackdrop from './PitchBackdrop.vue'
import PitchLegalFooter from './PitchLegalFooter.vue'
import PitchLocaleSwitch from './PitchLocaleSwitch.vue'
import PitchTopBrand from './PitchTopBrand.vue'
import PitchUserBar from './PitchUserBar.vue'

defineOptions({ name: 'PitchShell' })

withDefaults(defineProps<{
  /** scroll=可滚动列表页；fill=填满视口 */
  layout?: 'scroll' | 'fill'
  /** 加宽内容区（路演列表瀑布流） */
  wide?: boolean
  /** 隐藏右上角钱包/登录条（钱包入口收进「我的」面板时用） */
  hideUserBar?: boolean
}>(), {
  layout: 'scroll',
  wide: false,
  hideUserBar: false,
})

onMounted(() => {
  // #ifdef H5
  if (typeof document === 'undefined')
    return
  document.documentElement.style.removeProperty('--pitch-mobile-rail-width')
  const id = 'pitch-google-fonts'
  if (!document.getElementById(id)) {
    const link = document.createElement('link')
    link.id = id
    // 用 preload 异步换成样式表：fonts.googleapis.com 在部分网络下会长时间挂起，
    // 直接给 rel=stylesheet 会阻塞首屏渲染，这里避免把整个页面卡住。
    link.rel = 'preload'
    link.as = 'style'
    link.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Syne:wght@500;600;700;800&display=swap'
    link.onload = () => {
      link.rel = 'stylesheet'
    }
    document.head.appendChild(link)
  }
  // #endif
})
</script>

<template>
  <view class="pitch-shell" :class="{ 'is-fill': layout === 'fill' }">
    <PitchBackdrop />

    <view class="pitch-frame">
      <view class="pitch-topbar">
        <view class="pitch-topbar-stack" :class="{ 'pitch-topbar-stack--wide': wide }">
          <view class="pitch-topbar-row">
            <PitchTopBrand />
            <view v-if="$slots.nav" class="pitch-topbar-nav">
              <slot name="nav" />
            </view>
            <view class="pitch-topbar-spacer" />
            <PitchLocaleSwitch />
            <PitchUserBar v-if="!hideUserBar" align="right" />
          </view>
          <view v-if="$slots.subnav" class="pitch-subnav">
            <slot name="subnav" />
          </view>
        </view>
      </view>

      <scroll-view
        v-if="layout === 'scroll'"
        scroll-y
        class="pitch-main"
        :show-scrollbar="false"
        enable-flex
      >
        <view class="pitch-scroll-body">
          <view class="pitch-inner" :class="{ 'pitch-inner--wide': wide }">
            <slot />
          </view>
          <PitchLegalFooter />
        </view>
      </scroll-view>

      <view v-else class="pitch-main pitch-main--fill">
        <slot />
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-shell {
  @include pitch-body-font;
  position: relative;
  isolation: isolate;
  height: 100vh;
  height: 100dvh;
  box-sizing: border-box;
  color: $pitch-ink;
  background: $pitch-void;
}

.pitch-frame {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.pitch-topbar {
  flex-shrink: 0;
  z-index: 20;
  overflow: visible;
  border-bottom: 1px solid rgba(120, 180, 220, 0.1);
  background: rgba(6, 10, 14, 0.92);
}

.pitch-topbar-stack {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 8px 16px 0;
  padding-top: calc(8px + env(safe-area-inset-top));
  box-sizing: border-box;
  overflow: visible;
}

.pitch-topbar-stack--wide {
  max-width: 1280px;
}

.pitch-topbar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 6px;
}

.pitch-topbar-spacer {
  flex: 1;
  min-width: 8px;
}

.pitch-topbar-nav {
  display: flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.pitch-topbar-nav::-webkit-scrollbar {
  display: none;
}

.pitch-subnav {
  width: 100%;
}

.pitch-main {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  min-height: 0;
  background: transparent;
}

.pitch-scroll-body {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.pitch-main--fill {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pitch-inner {
  flex: 1;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 16px 16px 28px;
  box-sizing: border-box;
}

.pitch-inner--wide {
  max-width: 1280px;
}

@media (min-width: 768px) {
  .pitch-topbar-stack {
    padding: 10px 28px 0;
    padding-top: calc(10px + env(safe-area-inset-top));
  }

  .pitch-inner {
    padding: 22px 28px 36px;
  }
}

@media (max-width: 767px) {
  .pitch-topbar-row {
    gap: 6px;
  }

  .pitch-topbar-nav {
    flex: 1 1 auto;
    -webkit-overflow-scrolling: touch;
  }

  .pitch-topbar-spacer {
    flex: 0 1 0;
    min-width: 4px;
  }
}
</style>
