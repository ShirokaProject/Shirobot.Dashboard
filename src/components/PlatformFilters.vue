<template>
  <Transition name="platform-filters" appear>
    <div v-if="filters.length" class="platform-filters">
      <section v-indicator aria-label="适用平台">
        <h3>适用平台</h3>
        <ul>
          <li v-for="filter in filters" :key="filter.id">
            <button
              type="button"
              :class="{ selected: modelValue === filter.id, platform: filter.icon.startsWith('platform_') }"
              :aria-pressed="modelValue === filter.id"
              :title="filter.description"
              @click="emit('update:modelValue', filter.id)"
            >
              <MdIcon :name="filter.icon" />
              <span>{{ filter.label }}</span>
              <small>{{ filter.count }}</small>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import MdIcon from './MdIcon.vue'
import { vIndicator } from '../features/motion'
import type { PlatformFilter } from '../features/platforms'

defineProps<{ filters: PlatformFilter[]; modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<style scoped>
.platform-filters {
  display: grid;
  grid-template-rows: 1fr;
}

section {
  min-height: 0;
  overflow: hidden;
}

.platform-filters-enter-active,
.platform-filters-leave-active {
  transition:
    grid-template-rows var(--app-motion-travel) var(--md-sys-motion-easing-standard),
    opacity var(--md-sys-motion-duration-short4) var(--app-ease-out);
}

.platform-filters-leave-active {
  pointer-events: none;
  transition-timing-function: var(--md-sys-motion-easing-standard), var(--md-sys-motion-easing-standard-accelerate);
}

/* Vue removes the moving indicator before the panel finishes folding. */
.platform-filters-leave-active button.selected {
  background: var(--md-sys-color-secondary-container) !important;
  transition: none;
}

.platform-filters-enter-from,
.platform-filters-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .platform-filters-enter-active,
  .platform-filters-leave-active {
    transition: none;
  }
}

h3 {
  margin: var(--md-space-6) var(--md-space-3) var(--md-space-2);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
}

ul {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

button {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
  padding: var(--md-space-2) var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-large);
  text-align: left;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard);
}

button:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
}

button.selected {
  color: var(--md-sys-color-on-secondary-container);
}

button:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.md-icon {
  font-size: 20px;
}

.platform:not(.selected) .md-icon {
  color: var(--md-sys-color-on-surface-variant);
}

/* Align the Latin capitals with the marks. Leave room for the Q and g descenders. */
.platform span {
  padding-bottom: 2px;
}

@supports (text-box: trim-both cap alphabetic) {
  .platform span {
    text-box: trim-both cap alphabetic;
    padding-block: var(--md-space-1);
  }
}

button span {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

small {
  font: var(--md-sys-typescale-label-medium);
  color: var(--md-sys-color-on-surface-variant);
  font-variant-numeric: tabular-nums;
}

@container source-rail (width > 216px) {
  h3 {
    margin-top: var(--md-space-2);
  }

  ul {
    flex-direction: row;
    flex-wrap: wrap;
  }

  button {
    width: auto;
    gap: var(--md-space-2);
  }
}
</style>
