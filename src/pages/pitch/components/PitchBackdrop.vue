<script lang="ts" setup>
defineOptions({ name: 'PitchBackdrop' })
</script>

<template>
  <view class="pitch-backdrop" aria-hidden="true">
    <view class="beam beam--a" />
    <view class="beam beam--b" />
    <view class="orb orb--cyan" />
    <view class="orb orb--gold" />
    <view class="orb orb--deep" />
    <view class="grid-veil" />
    <view class="noise" />
    <view class="horizon" />
  </view>
</template>

<style lang="scss" scoped>
@import '../styles/pitch-theme.scss';

.pitch-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  background:
    radial-gradient(ellipse 80% 50% at 50% -10%, rgba(20, 40, 48, 0.9) 0%, transparent 55%),
    radial-gradient(ellipse 60% 40% at 100% 20%, rgba(14, 60, 55, 0.35) 0%, transparent 50%),
    linear-gradient(180deg, #070b10 0%, $pitch-void 42%, #030508 100%);
}

.beam {
  position: absolute;
  width: 55vw;
  max-width: 640px;
  height: 140vh;
  opacity: 0.45;
  filter: blur(40px);
  transform-origin: top center;
  animation: pitch-beam 14s ease-in-out infinite;
}

.beam--a {
  top: -20%;
  left: 8%;
  background: linear-gradient(180deg, rgba(46, 230, 197, 0.18) 0%, transparent 70%);
  transform: rotate(18deg);
}

.beam--b {
  top: -30%;
  right: 4%;
  background: linear-gradient(180deg, rgba(212, 181, 106, 0.1) 0%, transparent 65%);
  transform: rotate(-12deg);
  animation-delay: -5s;
  opacity: 0.35;
}

.orb {
  position: absolute;
  border-radius: 50%;
  animation: pitch-drift 20s ease-in-out infinite;
}

.orb--cyan {
  top: -12%;
  right: -8%;
  width: min(70vw, 520px);
  height: min(70vw, 520px);
  background: radial-gradient(circle, rgba(46, 230, 197, 0.2) 0%, transparent 68%);
}

.orb--gold {
  top: 38%;
  left: -20%;
  width: min(55vw, 400px);
  height: min(55vw, 400px);
  background: radial-gradient(circle, rgba(212, 181, 106, 0.12) 0%, transparent 70%);
  animation-delay: -7s;
}

.orb--deep {
  bottom: -8%;
  right: 18%;
  width: min(48vw, 360px);
  height: min(48vw, 360px);
  background: radial-gradient(circle, rgba(56, 120, 180, 0.12) 0%, transparent 70%);
  animation-delay: -12s;
}

.grid-veil {
  position: absolute;
  inset: 0;
  opacity: 0.4;
  background-image:
    linear-gradient(rgba(46, 230, 197, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(46, 230, 197, 0.04) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.7), transparent 72%);
}

.noise {
  position: absolute;
  inset: 0;
  opacity: 0.04;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}

.horizon {
  position: absolute;
  left: -20%;
  right: -20%;
  bottom: 18%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(46, 230, 197, 0.25), transparent);
  box-shadow: 0 0 40px 8px rgba(46, 230, 197, 0.08);
  animation: pitch-horizon 8s ease-in-out infinite;
}

@keyframes pitch-drift {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(16px, -22px, 0) scale(1.08);
  }
}

@keyframes pitch-beam {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 0.55;
  }
}

@keyframes pitch-horizon {
  0%,
  100% {
    opacity: 0.5;
    transform: scaleX(0.92);
  }
  50% {
    opacity: 1;
    transform: scaleX(1);
  }
}
</style>
