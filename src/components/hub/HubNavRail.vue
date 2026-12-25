<template>
  <aside class="hub-rail panel">
    <div class="rail-section">
      <p class="rail-section-label">{{ sectionLabel }}</p>
      <LayoutGroup :id="`${groupId}-tabs`">
        <div class="rail-nav" role="tablist" :aria-label="sectionLabel" aria-orientation="vertical">
          <button
            v-for="item in items"
            :key="item.key"
            type="button"
            role="tab"
            class="rail-nav-item"
            :class="{ active: modelValue === item.key }"
            :aria-selected="modelValue === item.key"
            @click="emit('update:modelValue', item.key)"
          >
            <motion.span
              v-if="modelValue === item.key"
              :layout-id="`${groupId}-thumb`"
              class="rail-nav-indicator"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <span class="rail-nav-inner">
              <MdIcon :name="item.icon" class="rail-nav-icon" />
              <span class="rail-nav-label">{{ item.label }}</span>
              <span v-if="item.count !== undefined && item.count !== null" class="rail-nav-count mono">{{ item.count }}</span>
            </span>
          </button>
        </div>
      </LayoutGroup>
    </div>

    <div class="rail-divider" aria-hidden="true"></div>

    <div class="rail-tools">
      <label class="hub-search" :aria-label="searchAriaLabel">
        <MdIcon name="search" />
        <input
          :value="keyword"
          type="search"
          :placeholder="searchPlaceholder"
          @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="keyword"
          type="button"
          class="search-clear-btn"
          aria-label="清空搜索"
          @click.prevent="emit('update:keyword', '')"
        >
          <MdIcon name="close" />
        </button>
      </label>

      <button type="button" class="rail-fab" @click="emit('action')">
        <MdIcon :name="actionIcon" />
        <span>{{ actionLabel }}</span>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { LayoutGroup, motion } from 'motion-v'
import MdIcon from '../MdIcon.vue'
import { SPRING_PILL } from '../../features/motionPresets'

export interface HubNavItem {
  key: string
  label: string
  icon: string
  count?: number | null
}

defineProps<{
  groupId: string
  sectionLabel: string
  items: HubNavItem[]
  modelValue: string
  keyword: string
  searchPlaceholder: string
  searchAriaLabel: string
  actionLabel: string
  actionIcon: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'update:keyword': [value: string]
  action: []
}>()
</script>

<style scoped>
.hub-rail {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  padding: var(--md-space-3);
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .hub-rail {
  border-color: transparent;
}

.rail-section {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
}

.rail-section-label {
  margin: 0;
  padding: var(--md-space-1) var(--md-space-3);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
}

.rail-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rail-nav-item {
  position: relative;
  width: 100%;
  height: 40px;
  display: flex;
  align-items: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-large);
  font-size: 13.5px;
  text-align: left;
  transition:
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.rail-nav-item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.rail-nav-item:active {
  transform: scale(0.98);
}

@media (hover: hover) and (pointer: fine) {
  .rail-nav-item:not(.active):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.rail-nav-item.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.rail-nav-indicator {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.rail-nav-inner {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
}

.rail-nav-icon {
  font-size: 18px;
  flex: 0 0 auto;
  opacity: 0.88;
}

.rail-nav-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-nav-count {
  flex: 0 0 auto;
  min-width: 22px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: color-mix(in srgb, var(--md-sys-color-on-surface) 6%, transparent);
  font-size: 11px;
  font-weight: 500;
  opacity: 0.82;
  font-variant-numeric: tabular-nums;
}

.rail-nav-item.active .rail-nav-count {
  background: color-mix(in srgb, var(--md-sys-color-on-secondary-container) 10%, transparent);
  opacity: 1;
}

.rail-divider {
  height: 1px;
  margin-inline: var(--md-space-2);
  background: var(--app-card-outline);
}

.rail-tools {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
}

.hub-search {
  height: 36px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  padding: 0 var(--md-space-3);
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    box-shadow var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

.hub-search:hover {
  border-color: var(--md-sys-color-outline-variant);
  background: var(--md-sys-color-surface-container);
}

.hub-search:focus-within {
  border-color: var(--md-sys-color-primary);
  background: var(--app-card);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--md-sys-color-primary) 16%, transparent);
}

.hub-search > .md-icon {
  font-size: 16px;
}

.hub-search input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-body-medium);
  font-size: 13px;
}

.hub-search input::-webkit-search-cancel-button {
  display: none;
}

.hub-search input::placeholder {
  color: var(--app-text-muted);
}

.search-clear-btn {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--app-text-muted);
  font-size: 15px;
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.search-clear-btn:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.rail-fab {
  width: 100%;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 var(--md-space-4);
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-card);
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.rail-fab .md-icon {
  font-size: 16px;
}

.rail-fab:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .rail-fab:hover {
    border-color: var(--md-sys-color-outline);
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), var(--app-card));
  }
}

.rail-fab:active {
  transform: scale(0.97);
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-pressed-opacity), var(--app-card));
}

@media (max-width: 1023px) {
  .hub-rail {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--md-space-3);
    padding: var(--md-space-2) var(--md-space-3);
  }

  .rail-section {
    flex: 0 0 auto;
  }

  .rail-section-label,
  .rail-divider {
    display: none;
  }

  .rail-nav {
    flex-direction: row;
    gap: var(--md-space-1);
  }

  .rail-nav-item {
    width: auto;
    height: 36px;
    padding: 0 var(--md-space-3);
  }

  .rail-nav-inner {
    gap: var(--md-space-2);
  }

  .rail-nav-icon {
    font-size: 18px;
  }

  .rail-tools {
    min-width: 0;
    flex: 1 1 260px;
    flex-direction: row;
    align-items: center;
  }

  .hub-search {
    height: 36px;
    flex: 1;
  }

  .rail-fab {
    width: auto;
    height: 36px;
    border-radius: var(--md-sys-shape-corner-full);
  }
}

@media (max-width: 680px) {
  .rail-tools {
    flex-basis: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rail-nav-item:active,
  .rail-fab:active {
    transform: none;
  }
}
</style>
