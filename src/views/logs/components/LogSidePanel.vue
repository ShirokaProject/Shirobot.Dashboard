<template>
  <aside class="log-side-panel" aria-label="日志导航面板">
    <header class="side-panel-head">
      <div class="side-panel-title">
        <span class="side-panel-icon" aria-hidden="true"><MdIcon name="description" /></span>
        <h3>日志导航</h3>
      </div>
      <div class="side-panel-controls">
        <button
          type="button"
          class="panel-icon-btn"
          title="收起为快捷导轨"
          aria-label="收起为快捷导轨"
          @click="emit('collapseToRail')"
        >
          <MdIcon name="arrow_back" />
        </button>
        <button
          type="button"
          class="panel-icon-btn"
          title="纯净预览（完全隐藏左侧面板）"
          aria-label="纯净预览"
          @click="emit('hidePanel')"
        >
          <MdIcon name="close" />
        </button>
      </div>
    </header>

    <!-- Recessed M3 segmented secondary tab bar -->
    <div class="side-tab-wrap">
      <LayoutGroup id="logs-side-tabs">
        <div class="side-tab-bar" role="tablist" aria-label="日志面板切换">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="side-tab"
            :class="{ active: activeTab === tab.key }"
            :aria-selected="activeTab === tab.key"
            @click="emit('update:activeTab', tab.key)"
          >
            <motion.span
              v-if="activeTab === tab.key"
              layout-id="logs-side-tab-thumb"
              class="side-tab-thumb"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <span class="side-tab-inner">
              <MdIcon :name="tab.icon" class="side-tab-icon" />
              <span>{{ tab.label }}</span>
              <span v-if="tab.dot" class="side-tab-dot" :class="tab.dot" aria-hidden="true" />
              <span v-else-if="tab.badge" class="side-tab-badge mono">{{ tab.badge }}</span>
            </span>
          </button>
        </div>
      </LayoutGroup>
    </div>

    <!-- Single height-controlled scrollable viewport with GPU-only swap -->
    <div class="side-panel-body">
      <motion.div
        :key="activeTab"
        class="side-pane-stage"
        :initial="{ opacity: 0, y: 4 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="EASE_SWAP"
      >
        <template v-if="activeTab === 'sources'">
          <LogSourcePane
            :model-value="activeSource"
            :all-sources="allSources"
            :groups="sourceGroups"
            @update:model-value="emit('update:activeSource', $event)"
          />
          <div class="side-section-divider" aria-hidden="true" />
          <LogFilterPane
            :selected-date="selectedDate"
            :active-level="activeLevel"
            :level-counts="levelCounts"
            :time-start="timeStart"
            :time-end="timeEnd"
            @update:active-level="emit('update:activeLevel', $event)"
            @update:time-start="emit('update:timeStart', $event)"
            @update:time-end="emit('update:timeEnd', $event)"
            @clear-time-range="emit('clearTimeRange')"
          />
        </template>
        <LogExplorerPane
          v-else
          :runs="runs"
          :selected-run-id="selectedRunId"
          :selected-date="selectedDate"
          :today-date="todayDate"
          :viewing-whole-day="viewingWholeDay"
          @select-run="emit('selectRun', $event)"
          @delete-run="emit('deleteRun', $event)"
          @refresh="emit('refreshRuns')"
        />
      </motion.div>
    </div>

    <!-- Always-visible compact display options footer -->
    <footer class="side-panel-foot" aria-label="显示选项">
      <button
        type="button"
        role="switch"
        class="pref-toggle"
        :class="{ active: showLogIds }"
        :aria-checked="showLogIds"
        title="显示或隐藏消息日志中的群 ID 与用户 ID"
        @click="emit('update:showLogIds', !showLogIds)"
      >
        <span class="pref-dot" aria-hidden="true" />
        <span>显示 ID</span>
      </button>

      <LayoutGroup id="logs-side-theme">
        <div class="theme-seg" role="radiogroup" aria-label="日志终端配色">
          <button
            v-for="mode in terminalThemes"
            :key="mode.value"
            type="button"
            role="radio"
            class="theme-pill"
            :class="{ active: terminalTheme === mode.value }"
            :aria-checked="terminalTheme === mode.value"
            :aria-label="mode.label"
            :title="mode.label"
            @click="emit('update:terminalTheme', mode.value)"
          >
            <motion.span
              v-if="terminalTheme === mode.value"
              layout-id="logs-side-theme-thumb"
              class="theme-thumb"
              :transition="SPRING_PILL"
              aria-hidden="true"
            />
            <MdIcon :name="mode.icon" class="theme-pill-icon" />
          </button>
        </div>
      </LayoutGroup>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { LayoutGroup, motion } from 'motion-v'
import type { LogRunInfo } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import type { LogTerminalTheme } from '../../../features/dashboardPrefs'
import { EASE_SWAP, SPRING_PILL } from '../../../features/motionPresets'
import type { LevelFilter } from '../Logs'
import LogExplorerPane from './LogExplorerPane.vue'
import LogFilterPane from './LogFilterPane.vue'
import LogSourcePane from './LogSourcePane.vue'
import type { LogRailGroup, LogRailSource } from './LogSourceRail.vue'

export type LogPanelTab = 'sources' | 'history'

const terminalThemes: Array<{ value: LogTerminalTheme; label: string; icon: string }> = [
  { value: 'dark', label: '深黑终端', icon: 'dark_mode' },
  { value: 'light', label: '亮色终端', icon: 'light_mode' }
]

const props = defineProps<{
  activeTab: LogPanelTab
  allSources: LogRailSource
  sourceGroups: LogRailGroup[]
  activeSource: string
  runs: LogRunInfo[]
  selectedRunId: string
  selectedDate: string
  todayDate: string
  viewingWholeDay: boolean
  activeLevel: LevelFilter
  levelCounts: Record<LevelFilter, number>
  timeStart: string
  timeEnd: string
  showLogIds: boolean
  terminalTheme: LogTerminalTheme
}>()

const emit = defineEmits<{
  'update:activeTab': [tab: LogPanelTab]
  'update:activeSource': [source: string]
  selectRun: [runId: string]
  deleteRun: [run: LogRunInfo]
  refreshRuns: []
  'update:activeLevel': [level: LevelFilter]
  'update:timeStart': [value: string]
  'update:timeEnd': [value: string]
  clearTimeRange: []
  'update:showLogIds': [value: boolean]
  'update:terminalTheme': [value: LogTerminalTheme]
  collapseToRail: []
  hidePanel: []
}>()

const hasSourceErrors = computed(() => props.sourceGroups.some(group => group.items.some(item => item.errors > 0)))
const hasActiveFilter = computed(() => props.activeLevel !== 'ALL' || Boolean(props.timeStart || props.timeEnd))

const tabs = computed(() => [
  {
    key: 'sources' as const,
    label: '来源与筛选',
    icon: 'description',
    dot: hasSourceErrors.value ? 'error' : hasActiveFilter.value ? 'primary' : '',
    badge: ''
  },
  {
    key: 'history' as const,
    label: '历史日志',
    icon: 'folder',
    dot: '',
    badge: props.runs.length > 0 ? String(props.runs.length) : ''
  }
])
</script>

<style scoped>
.log-side-panel {
  width: 296px;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .log-side-panel {
  border-color: transparent;
}

.side-panel-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  padding: var(--md-space-3) var(--md-space-3) var(--md-space-2) var(--md-space-4);
}

.side-panel-title {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.side-panel-icon {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 16px;
}

.side-panel-head h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
}

.side-panel-controls {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.panel-icon-btn {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--app-text-muted);
  font-size: 17px;
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.panel-icon-btn:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.panel-icon-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.side-tab-wrap {
  flex: 0 0 auto;
  padding: 0 var(--md-space-3) var(--md-space-3);
  border-bottom: 1px solid var(--app-card-outline);
}

.side-tab-bar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  padding: 3px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
}

.side-tab {
  position: relative;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  transition: color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.side-tab:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.side-tab.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.side-tab-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.side-tab-inner {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.side-tab-icon {
  font-size: 14px;
  opacity: 0.85;
}

.side-tab-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
}

.side-tab-dot.error {
  background: var(--md-sys-color-error);
}

.side-tab-dot.primary {
  background: var(--md-sys-color-primary);
}

.side-tab-badge {
  font-size: 10px;
  opacity: 0.68;
}

.side-panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant) transparent;
}

.side-pane-stage {
  display: flex;
  flex-direction: column;
}

.side-section-divider {
  height: 1px;
  margin: 0 var(--md-space-3);
  background: var(--app-card-outline);
}

.side-panel-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  padding: var(--md-space-3);
  border-top: 1px solid var(--app-card-outline);
}

.pref-toggle {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    border-color var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.pref-toggle.active {
  border-color: transparent;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.pref-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline);
}

.pref-toggle.active .pref-dot {
  background: var(--md-sys-color-primary);
}

.theme-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
}

.theme-pill {
  position: relative;
  width: 30px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
}

.theme-pill.active {
  color: var(--md-sys-color-on-surface);
}

.theme-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
  pointer-events: none;
}

.theme-pill-icon {
  position: relative;
  z-index: 1;
  font-size: 16px;
}

@media (max-width: 960px) {
  .log-side-panel {
    width: 100%;
    height: auto;
    max-height: 360px;
  }
}
</style>
