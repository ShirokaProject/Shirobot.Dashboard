<template>
  <AnimatePresence>
    <motion.aside
      v-if="error"
      key="overview-error-popover"
      class="error-popover"
      role="alert"
      aria-live="polite"
      :initial="{ opacity: 0, y: 12, scale: 0.96 }"
      :animate="{ opacity: 1, y: 0, scale: 1 }"
      :exit="{ opacity: 0, y: 8, scale: 0.97 }"
      :transition="SPRING_POPOVER"
    >
      <div class="error-popover-head">
        <span class="error-popover-badge" aria-hidden="true">
          <MdIcon name="error" />
        </span>
        <div class="error-popover-title">
          <strong>最近报错 · {{ error.source || '未知来源' }}</strong>
          <span class="mono">{{ error.time }}</span>
        </div>
        <button
          type="button"
          class="callout-close"
          aria-label="关闭报错提示"
          title="关闭提示"
          @click="emit('dismiss')"
        >
          <MdIcon name="close" />
        </button>
      </div>
      <p class="error-popover-message">{{ error.message }}</p>
      <div class="error-popover-actions">
        <router-link class="md-button text compact" to="/logs">查看日志</router-link>
      </div>
    </motion.aside>
  </AnimatePresence>
</template>

<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import type { OverviewLatestError } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_POPOVER } from '../motionPresets'

defineProps<{
  error: OverviewLatestError | null
}>()

const emit = defineEmits<{
  dismiss: []
}>()
</script>

<style scoped>
.error-popover {
  position: fixed;
  right: var(--md-space-4);
  bottom: var(--md-space-4);
  z-index: 60;
  width: min(328px, calc(100vw - 2 * var(--md-space-4)));
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--md-sys-color-surface-container-high);
  box-shadow: var(--md-sys-elevation-popover);
  color: var(--md-sys-color-on-surface);
}

.error-popover-head {
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.error-popover-badge {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 16px;
}

.error-popover-title {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.error-popover-title strong {
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-large);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.error-popover-title .mono {
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.error-popover-message {
  margin: 0;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-body-small);
  line-height: 1.45;
}

.error-popover-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: -2px;
}

.callout-close {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font-size: 16px;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .callout-close:hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.callout-close:active {
  transform: scale(0.94);
}

@media (max-width: 599px) {
  .error-popover {
    right: var(--md-space-3);
    bottom: calc(88px + env(safe-area-inset-bottom, 0px));
    left: var(--md-space-3);
    width: auto;
  }
}
</style>
