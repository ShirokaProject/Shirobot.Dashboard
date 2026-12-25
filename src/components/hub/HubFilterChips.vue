<template>
  <div class="panel-filter-row">
    <LayoutGroup :id="`${groupId}-filter`">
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
            v-if="modelValue === item.key"
            :layout-id="`${groupId}-filter-thumb`"
            class="filter-chip-bg"
            :transition="SPRING_PILL"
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
    </LayoutGroup>
    <span v-if="summary" class="panel-filter-summary mono">{{ summary }}</span>
  </div>
</template>

<script setup lang="ts">
import { LayoutGroup, motion } from 'motion-v'
import { SPRING_PILL } from '../../features/motionPresets'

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
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.filter-chip:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .filter-chip:not(.active):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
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
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.filter-chip-inner {
  position: relative;
  z-index: 1;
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
