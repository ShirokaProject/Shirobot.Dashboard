<template>
  <div class="mode-switch" role="radiogroup" aria-label="明暗模式">
    <span class="mode-thumb" :style="{ transform: `translateX(${activeIndex * 100}%)` }" aria-hidden="true"></span>
    <button
      v-for="mode in modes"
      :key="mode.key"
      type="button"
      role="radio"
      class="mode-option"
      :class="{ active: activeColorMode === mode.key }"
      :aria-checked="activeColorMode === mode.key"
      @click="commitColorMode(mode.key)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <template v-if="mode.key === 'light'"><path d="M12 4V2m0 20v-2M4 12H2m20 0h-2m-2.34-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41" /><circle cx="12" cy="12" r="4" /></template>
        <path v-else-if="mode.key === 'dark'" d="M21 14.2A7.8 7.8 0 0 1 9.8 3a9 9 0 1 0 11.2 11.2Z" />
        <template v-else><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8m-4-4v4" /></template>
      </svg>
      {{ mode.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { activeColorMode, colorModes, commitColorMode } from '../../theme'

const modes = [colorModes[1], colorModes[2], colorModes[0]]
const activeIndex = computed(() => modes.findIndex(mode => mode.key === activeColorMode.value))
</script>

<style scoped>
.mode-switch {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 4px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
}

/* One raised thumb travels to the chosen mode */
.mode-thumb {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc((100% - 8px) / 3);
  height: 36px;
  border-radius: var(--md-sys-shape-corner-full);
  /* Brighter than the pill in both modes; container-lowest would read as a hole in dark */
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
  pointer-events: none;
  transition:
    transform var(--app-motion-travel) var(--app-ease-in-out),
    opacity 140ms var(--app-ease-out);
}

@media (prefers-reduced-motion: reduce) {
  .mode-thumb {
    transition: opacity 140ms linear;
  }
}

.mode-option {
  position: relative;
  min-width: 0;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font: var(--md-sys-typescale-label-medium);
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease, transform var(--app-motion-press) var(--app-ease-out);
}

.mode-option:hover:not(.active) {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
}

.mode-option.active {
  color: var(--md-sys-color-on-surface);
}

.mode-option:active {
  transform: scale(0.94);
}

.mode-option:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

svg {
  width: 17px;
  height: 17px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
