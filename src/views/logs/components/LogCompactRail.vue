<template>
  <aside class="compact-rail" aria-label="日志快捷导轨">
    <button
      type="button"
      class="compact-btn"
      title="展开完整导航面板 (Ctrl+B)"
      aria-label="展开完整导航面板"
      @click="emit('expand')"
    >
      <MdIcon name="arrow_back" class="expand-icon" />
    </button>

    <button
      type="button"
      class="compact-btn"
      title="纯净预览（完全隐藏左侧导轨）"
      aria-label="纯净预览"
      @click="emit('hide')"
    >
      <MdIcon name="close" />
    </button>

    <span class="compact-sep" aria-hidden="true" />

    <div class="compact-group" role="group" aria-label="快捷切换二级视图">
      <button
        type="button"
        class="compact-btn"
        title="展开到「来源与筛选」"
        aria-label="展开到来源与筛选"
        @click="emit('openTab', 'sources')"
      >
        <MdIcon name="description" />
      </button>
      <button
        type="button"
        class="compact-btn"
        :title="`展开到「历史日志」(${runCount} 份运行记录)`"
        aria-label="展开到历史日志"
        @click="emit('openTab', 'history')"
      >
        <MdIcon name="folder" />
      </button>
    </div>

    <span class="compact-sep" aria-hidden="true" />

    <div class="compact-group compact-sources" role="list" aria-label="日志来源">
      <button
        v-for="item in flatSources"
        :key="item.key"
        type="button"
        class="compact-btn"
        :class="{ active: activeSource === item.key }"
        :title="`${item.label} (${item.count})`"
        :aria-label="`${item.label} (${item.count})`"
        :aria-current="activeSource === item.key ? 'true' : undefined"
        @click="emit('selectSource', item.key)"
      >
        <motion.span
          class="compact-active-bg"
          :variants="PILL_FADE_VARIANTS"
          :initial="false"
          :animate="activeSource === item.key ? 'selected' : 'idle'"
          aria-hidden="true"
        />
        <span class="compact-icon-inner">
          <MdIcon :name="item.icon" />
        </span>
        <span v-if="item.errors" class="compact-dot error" aria-hidden="true" />
      </button>
    </div>

    <span class="compact-sep" aria-hidden="true" />

    <button
      type="button"
      class="compact-btn"
      :class="{ active: showLogIds }"
      :aria-pressed="showLogIds"
      :title="showLogIds ? '隐藏群与用户 ID' : '显示群与用户 ID'"
      aria-label="切换显示 ID"
      @click="emit('toggleIds')"
    >
      <span class="compact-id mono">ID</span>
    </button>

    <button
      type="button"
      class="compact-btn"
      :title="themeHint"
      :aria-label="themeHint"
      @click="emit('update:terminalTheme', nextTheme.value)"
    >
      <MdIcon :name="currentTheme.icon" />
    </button>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { terminalThemes, type LogTerminalTheme } from '../../../features/dashboardPrefs'
import { PILL_FADE_VARIANTS } from '../../../features/motionPresets'
import type { LogPanelTab } from './LogSidePanel.vue'
import type { LogRailGroup, LogRailSource } from './LogSourceRail.vue'

const props = defineProps<{
  allSources: LogRailSource
  groups: LogRailGroup[]
  activeSource: string
  runCount: number
  showLogIds: boolean
  terminalTheme: LogTerminalTheme
}>()

const themeIndex = computed(() => terminalThemes.findIndex(mode => mode.value === props.terminalTheme))
const currentTheme = computed(() => terminalThemes[themeIndex.value]!)
const nextTheme = computed(() => terminalThemes[(themeIndex.value + 1) % terminalThemes.length]!)
const themeHint = computed(() => `终端配色：${currentTheme.value.label}，点击切换为${nextTheme.value.label}`)

const emit = defineEmits<{
  selectSource: [key: string]
  expand: []
  hide: []
  openTab: [tab: LogPanelTab]
  toggleIds: []
  'update:terminalTheme': [value: LogTerminalTheme]
}>()

function iconForKind(kind: string) {
  if (kind === 'all') return 'description'
  if (kind === 'login') return 'shield'
  if (kind === 'adapter') return 'deployed_code'
  if (kind === 'plugin') return 'extension'
  return 'terminal'
}

const flatSources = computed(() => [
  { ...props.allSources, icon: iconForKind('all') },
  ...props.groups.flatMap(group =>
    group.items.map(item => ({ ...item, icon: iconForKind(group.kind) }))
  )
])
</script>

<style scoped>
.compact-rail {
  width: 52px;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: var(--md-space-2) 6px;
  overflow-y: auto;
  scrollbar-width: none;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

.compact-rail::-webkit-scrollbar {
  display: none;
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .compact-rail {
  border-color: transparent;
}

.compact-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.compact-sources {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.compact-sources::-webkit-scrollbar {
  display: none;
}

.compact-sep {
  width: 22px;
  height: 1px;
  flex: 0 0 auto;
  margin: 4px 0;
  background: var(--app-card-outline);
}

.compact-btn {
  position: relative;
  isolation: isolate;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 18px;
  cursor: pointer;
  transition:
    color var(--md-sys-motion-duration-short2) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

.compact-btn::before {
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

.compact-btn:active {
  transform: scale(0.94);
}

.compact-btn:active::before {
  opacity: 1;
}

.compact-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

@media (hover: hover) and (pointer: fine) {
  .compact-btn:hover::before {
    opacity: 0.5;
  }

  .compact-btn:not(.active):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.compact-btn.active {
  color: var(--md-sys-color-on-secondary-container);
}

.compact-active-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-secondary-container);
  transform-origin: center;
  pointer-events: none;
}

.compact-icon-inner {
  position: relative;
  z-index: 2;
  display: inline-flex;
}

.expand-icon {
  transform: rotate(180deg);
}

.compact-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 3;
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-error);
}

.compact-id {
  position: relative;
  z-index: 2;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

@media (max-width: 960px) {
  .compact-rail {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .compact-btn:active {
    transform: none;
  }
}
</style>
