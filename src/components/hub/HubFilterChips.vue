<template>
  <div class="panel-filter-row">
    <div class="chip-strip" role="radiogroup" :aria-label="label">
      <button
        v-for="item in items"
        :key="item.key"
        type="button"
        role="radio"
        class="filter-chip"
        :class="{ active: modelValue === item.key }"
        :aria-checked="modelValue === item.key"
        @click="emit('update:modelValue', item.key)"
      >
        <motion.span
          class="filter-chip-bg"
          :variants="PILL_FADE_VARIANTS"
          :initial="false"
          :animate="modelValue === item.key ? 'selected' : 'idle'"
          aria-hidden="true"
        />
        <span class="filter-chip-inner">
          <span
            v-if="item.dotTone"
            class="status-dot"
            :class="item.dotTone"
            aria-hidden="true"
          />
          <span>{{ item.label }}</span>
          <span class="chip-count mono">{{ item.count }}</span>
        </span>
      </button>
    </div>
    <span v-if="summary" class="panel-filter-summary mono">{{ summary }}</span>
  </div>
</template>

<script setup lang="ts">
import { motion } from 'motion-v'
import { PILL_FADE_VARIANTS } from '../../features/motionPresets'

export interface HubFilterChip {
  key: string
  label: string
  count: number
  dotTone?: '' | 'primary' | 'error' | 'warning' | 'success'
}

defineProps<{
  groupId: string
  label: string
  items: HubFilterChip[]
  modelValue: string
  summary?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<style scoped>
.panel-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-3);
  padding-bottom: var(--md-space-3);
  margin-bottom: var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.panel-filter-summary {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  font-variant-numeric: tabular-nums;
}

.chip-strip {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--md-space-1);
}

.filter-chip {
  position: relative;
  isolation: isolate;
  height: 32px;
  display: inline-flex;
  align-items: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 13px;
  transition:
    color var(--md-sys-motion-duration-short3) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

/* M3 state layer kept lighter on hover (0.5 * 8% = 4%) so hovering never mimics the active pill */
.filter-chip::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.filter-chip:active {
  transform: scale(0.97);
}

.filter-chip:active::before {
  opacity: 1;
}

.filter-chip:focus-visible::before {
  opacity: 0.7;
}

@media (hover: hover) and (pointer: fine) {
  .filter-chip:hover::before {
    opacity: 0.5;
  }

  .filter-chip:not(.active):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.filter-chip.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.filter-chip-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  transform-origin: center;
  pointer-events: none;
}

.filter-chip-inner {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.chip-count {
  font-size: 11px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .filter-chip:active {
    transform: none;
  }
}
</style>
