<template>
  <div class="logs-page" :class="`mode-${sidebarMode}`">
    <!-- Single explicit 3-state sidebar slot: expanded (296px) ↔ rail (52px) ↔ hidden (0px, pure preview) -->
    <aside
      class="logs-side-slot"
      :class="`mode-${sidebarMode}`"
      :inert="sidebarMode === 'hidden' || undefined"
      :aria-hidden="sidebarMode === 'hidden' || undefined"
    >
      <div
        class="side-layer side-layer-expanded"
        :class="{ active: sidebarMode === 'expanded' }"
        :inert="sidebarMode !== 'expanded' || undefined"
        :aria-hidden="sidebarMode !== 'expanded' || undefined"
      >
        <LogSidePanel
          v-model:active-tab="activeTab"
          :all-sources="allSources"
          :source-groups="sourceGroups"
          :active-source="activeSource"
          :runs="runs"
          :selected-run-id="selectedRunId"
          :selected-date="selectedDate"
          :today-date="todayDate"
          :viewing-whole-day="viewingWholeDay"
          :active-level="activeLevel"
          :level-counts="levelCounts"
          :preset-minutes="presetMinutes"
          :time-start="timeStart"
          :time-end="timeEnd"
          :show-log-ids="dashboardPrefs.showLogIds"
          :terminal-theme="dashboardPrefs.logTerminalTheme"
          @update:active-source="activeSource = $event"
          @select-run="selectRun"
          @select-whole-day="selectWholeDay"
          @delete-run="deleteRun"
          @refresh-runs="refreshRuns"
          @update:active-level="activeLevel = $event"
          @preset="applyPreset"
          @update:show-log-ids="setShowLogIds"
          @update:terminal-theme="setLogTerminalTheme"
          @collapse-to-rail="sidebarMode = 'rail'"
          @hide-panel="sidebarMode = 'hidden'"
        />
      </div>

      <div
        class="side-layer side-layer-rail"
        :class="{ active: sidebarMode === 'rail' }"
        :inert="sidebarMode !== 'rail' || undefined"
        :aria-hidden="sidebarMode !== 'rail' || undefined"
      >
        <LogCompactRail
          :all-sources="allSources"
          :groups="sourceGroups"
          :active-source="activeSource"
          :run-count="runs.length"
          :show-log-ids="dashboardPrefs.showLogIds"
          :terminal-theme="dashboardPrefs.logTerminalTheme"
          @select-source="activeSource = $event"
          @expand="sidebarMode = 'expanded'"
          @hide="sidebarMode = 'hidden'"
          @open-tab="openPanelTab"
          @toggle-ids="setShowLogIds(!dashboardPrefs.showLogIds)"
          @update:terminal-theme="setLogTerminalTheme"
        />
      </div>
    </aside>

    <section class="stream panel">
      <LogStreamHeader
        :title="activeSource === 'ALL' ? '全部日志' : activeSourceLabel"
        :stream-state="streamState"
        :load-error="loadError"
        :selected-date="selectedDate"
        :is-today="isLiveMode"
        :is-current-run="isCurrentRun"
        :active-run-label="activeRunLabel"
        :history-loading="historyLoading"
        :filtered-count="filteredLogs.length"
        :total-count="runtimeLogs.length"
        :show-sidebar-toggle="sidebarMode === 'hidden'"
        :time-start="timeStart"
        :time-end="timeEnd"
        :visible-range="visibleRange"
        @toggle-sidebar="cycleSidebarFromHeader"
        @select-today="selectToday"
        @refresh="refreshLogs"
        @export="exportLogs(dashboardPrefs.showLogIds)"
        @update:time-start="presetMinutes = null; timeStart = $event"
        @update:time-end="presetMinutes = null; timeEnd = $event"
        @clear-time-range="clearTimeRange"
      />

      <LogStreamViewport
        :logs="filteredLogs"
        :total-count="runtimeLogs.length"
        :show-source="activeSource === 'ALL'"
        :source-label="sourceLabel"
        :normalized-keyword="normalizedKeyword"
        :is-today="isLiveMode"
        :loading="historyLoading"
        :empty-icon="emptyIcon"
        :empty-title="emptyTitle"
        :empty-hint="emptyHint"
        :reset-key="`${selectedRunId}:${viewingWholeDay}:${selectedDate}:${activeSource}:${activeLevel}:${normalizedKeyword}:${presetMinutes ?? [timeStart, timeEnd].join('-')}`"
        :terminal-theme="dashboardPrefs.logTerminalTheme === 'auto' ? panelMode : dashboardPrefs.logTerminalTheme"
        :data-panel-mode="panelMode"
        :show-log-ids="dashboardPrefs.showLogIds"
        @select-source="activeSource = $event"
        @select-today="selectToday"
        @clear="clearLogs"
        @visible-range="visibleRange = $event"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import LogCompactRail from './components/LogCompactRail.vue'
import LogSidePanel, { type LogPanelTab } from './components/LogSidePanel.vue'
import LogStreamHeader from './components/LogStreamHeader.vue'
import LogStreamViewport from './components/LogStreamViewport.vue'
import { dashboardPrefs, setLogTerminalTheme, setShowLogIds } from '../../features/dashboardPrefs'
import { useLogsPage } from './Logs'
import { activeColorMode } from '../../theme'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const prefersDark = ref(systemDark.matches)
const syncScheme = () => { prefersDark.value = systemDark.matches }
onMounted(() => systemDark.addEventListener('change', syncScheme))
onBeforeUnmount(() => systemDark.removeEventListener('change', syncScheme))
const panelMode = computed(() => activeColorMode.value === 'system'
  ? (prefersDark.value ? 'dark' : 'light')
  : activeColorMode.value)

type LogsSidebarMode = 'expanded' | 'rail' | 'hidden'

const {
  normalizedKeyword,
  activeLevel,
  activeSource,
  presetMinutes,
  applyPreset,
  timeStart,
  timeEnd,
  activeSourceLabel,
  sourceLabel,
  sourceGroups,
  allSources,
  streamState,
  loadError,
  todayDate,
  selectedDate,
  runs,
  selectedRunId,
  viewingWholeDay,
  isLiveMode,
  isCurrentRun,
  activeRunLabel,
  historyLoading,
  historyUnavailable,
  runtimeLogs,
  filteredLogs,
  levelCounts,
  selectRun,
  selectWholeDay,
  selectToday,
  deleteRun,
  clearTimeRange,
  refreshRuns,
  refreshLogs,
  clearLogs,
  exportLogs
} = useLogsPage()

const sidebarMode = ref<LogsSidebarMode>('rail')
const activeTab = ref<LogPanelTab>('sources')
const visibleRange = ref('')

function openPanelTab(tab: LogPanelTab) {
  activeTab.value = tab
  sidebarMode.value = 'expanded'
}

function cycleSidebarFromHeader() {
  if (sidebarMode.value === 'expanded') sidebarMode.value = 'rail'
  else sidebarMode.value = 'expanded'
}

function onToggleSidebarShortcut(event: KeyboardEvent) {
  if (!((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b')) return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  event.preventDefault()
  // Cycle expanded -> rail -> hidden -> expanded for fast keyboard control
  if (sidebarMode.value === 'expanded') sidebarMode.value = 'rail'
  else if (sidebarMode.value === 'rail') sidebarMode.value = 'hidden'
  else sidebarMode.value = 'expanded'
}

onMounted(() => {
  window.addEventListener('keydown', onToggleSidebarShortcut)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onToggleSidebarShortcut)
})

const emptyIcon = computed(() => {
  if (!isLiveMode.value) return 'calendar_today'
  return runtimeLogs.value.length ? 'search' : 'code'
})

const emptyTitle = computed(() => {
  if (historyLoading.value) {
    return !isCurrentRun.value ? `正在加载 ${activeRunLabel.value} 的日志…` : `正在加载 ${selectedDate.value} 的日志…`
  }
  if (runtimeLogs.value.length) return '没有匹配的日志'
  if (!isCurrentRun.value) return `${activeRunLabel.value} 暂无日志记录`
  if (!isLiveMode.value) return `${selectedDate.value} 暂无日志记录`
  if (streamState.value === 'paused') return '日志已暂停'
  return streamState.value === 'live' ? '还没有日志' : '正在等待日志流'
})

const emptyHint = computed(() => {
  if (historyLoading.value) return '请稍候，正在拉取日志归档。'
  if (runtimeLogs.value.length) return '换个关键词，或放宽级别和来源筛选。'
  if (!isLiveMode.value) {
    return historyUnavailable.value
      ? '当前宿主后端尚未提供该历史日志查询接口，仅展示实时会话内的日志。'
      : '没有找到对应的运行日志，或归档已超出保留周期。'
  }
  if (streamState.value === 'paused') return '点击「继续」重新接收日志。'
  return '主程序产生的新日志会实时出现在这里。'
})
</script>

<style scoped src="./Logs.css"></style>
