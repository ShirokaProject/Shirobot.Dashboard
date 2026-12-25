<template>
  <aside class="source-rail" aria-label="日志来源">
    <header
      class="rail-head"
      :class="{ collapsed }"
      role="button"
      tabindex="0"
      :aria-expanded="!collapsed"
      :title="collapsed ? '展开日志来源' : '收起日志来源'"
      @click="collapsed = !collapsed"
      @keydown.enter.prevent="collapsed = !collapsed"
      @keydown.space.prevent="collapsed = !collapsed"
    >
      <span class="rail-head-title">
        <span class="rail-head-icon" aria-hidden="true"><MdIcon name="description" /></span>
        <h3>日志来源</h3>
      </span>
      <span class="rail-head-meta">
        <span v-if="collapsed && modelValue !== 'ALL'" class="rail-active-pill">{{ activeLabel }}</span>
        <span class="rail-head-total mono">{{ allSources.count }}</span>
        <motion.span
          class="rail-chevron-wrap"
          :animate="{ rotate: collapsed ? -90 : 0 }"
          :transition="SPRING_FOLD"
        >
          <MdIcon name="expand_more" class="rail-chevron" />
        </motion.span>
      </span>
    </header>

    <AnimatePresence :initial="false">
      <motion.div
        v-if="!collapsed"
        key="source-rail-body"
        class="rail-fold"
        :initial="{ height: 0, opacity: 0 }"
        :animate="{ height: 'auto', opacity: 1 }"
        :exit="{ height: 0, opacity: 0 }"
        :transition="SPRING_FOLD"
      >
        <div class="rail-scroll">
      <LayoutGroup id="logs-source-rail">
        <template v-for="group in displayGroups" :key="group.kind">
          <p v-if="group.label" class="source-group">{{ group.label }}</p>
          <button
            v-for="source in group.items"
            :key="source.key"
            type="button"
            class="source-item"
            :class="{ selected: modelValue === source.key }"
            :title="source.description ? `${source.label} · ${source.description}` : source.label"
            :aria-current="modelValue === source.key ? 'true' : undefined"
            @click="emit('update:modelValue', source.key)"
          >
            <motion.span
              v-if="modelValue === source.key"
              layout-id="logs-source-indicator"
              class="source-indicator"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <span class="source-inner">
              <MdIcon :name="iconForGroup(group.kind)" class="source-icon" />
              <span class="source-label">{{ source.label }}</span>
              <span class="source-meta">
                <span
                  v-if="source.errors"
                  class="status-dot error"
                  :title="`${source.errors} 条未查看的错误`"
                  aria-hidden="true"
                />
                <span class="source-count mono">{{ source.count }}</span>
              </span>
            </span>
          </button>
        </template>
      </LayoutGroup>
        </div>
      </motion.div>
    </AnimatePresence>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { AnimatePresence, LayoutGroup, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_FOLD, SPRING_PILL } from '../../../features/motionPresets'

export interface LogRailSource {
  key: string
  label: string
  description: string
  count: number
  errors: number
}

export interface LogRailGroup {
  kind: string
  label: string
  items: LogRailSource[]
}

const props = defineProps<{
  allSources: LogRailSource
  groups: LogRailGroup[]
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const collapsed = ref(false)

const displayGroups = computed(() => [
  { kind: 'all', label: '', items: [props.allSources] },
  ...props.groups
])

const activeLabel = computed(() => {
  if (props.modelValue === 'ALL') return props.allSources.label
  for (const group of props.groups) {
    const found = group.items.find(item => item.key === props.modelValue)
    if (found) return found.label
  }
  return props.modelValue
})

function iconForGroup(kind: string) {
  if (kind === 'all') return 'description'
  if (kind === 'login') return 'shield'
  if (kind === 'adapter') return 'deployed_code'
  if (kind === 'plugin') return 'extension'
  return 'computer'
}
</script>

<style scoped>
.source-rail {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .source-rail {
  border-color: transparent;
}

.rail-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  min-height: 48px;
  padding: var(--md-space-2) var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
  cursor: pointer;
  user-select: none;
  transition: background var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.rail-head.collapsed {
  border-bottom-color: transparent;
}

.rail-head:hover {
  background: var(--app-inset);
}

.rail-head:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.rail-head-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.rail-active-pill {
  max-width: 90px;
  overflow: hidden;
  padding: 0 7px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-chevron-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rail-chevron {
  font-size: 18px;
  color: var(--app-text-muted);
}

.rail-fold {
  overflow: hidden;
}

.rail-head-title {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.rail-head-icon {
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 16px;
}

.rail-head h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 14px;
  font-weight: 600;
}

.rail-head-total {
  height: 20px;
  display: inline-flex;
  align-items: center;
  padding: 0 7px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.rail-scroll {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: min(56vh, 460px);
  overflow-y: auto;
  padding: var(--md-space-3);
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant) transparent;
}

.source-group {
  margin: var(--md-space-3) var(--md-space-3) var(--md-space-1);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
}

/* M3 Navigation Drawer full-pill destination row */
.source-item {
  position: relative;
  width: 100%;
  height: 38px;
  display: flex;
  align-items: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.source-item:active {
  transform: scale(0.98);
}

.source-item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

@media (hover: hover) and (pointer: fine) {
  .source-item:not(.selected):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.source-item.selected {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.source-indicator {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.source-inner {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.source-icon {
  flex: 0 0 auto;
  font-size: 17px;
  opacity: 0.82;
}

.source-item.selected .source-icon {
  opacity: 1;
}

.source-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font: var(--md-sys-typescale-label-large);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-meta {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.source-count {
  color: inherit;
  opacity: 0.72;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .rail-head {
    display: none;
  }

  .rail-scroll {
    max-height: none;
    flex-flow: row nowrap;
    overflow-x: auto;
    padding: var(--md-space-2);
  }

  .source-group {
    display: none;
  }

  .source-item {
    width: auto;
    height: 34px;
    flex: 0 0 auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .source-item:active {
    transform: none;
  }
}
</style>
