<template>
  <div class="logs-page" :class="{ immersive: sidebarCollapsed }">
    <LogCompactRail
      v-if="sidebarCollapsed"
      :all-sources="allSources"
      :groups="sourceGroups"
      :active-source="activeSource"
      :run-count="runs.length"
      :show-log-ids="dashboardPrefs.showLogIds"
      :terminal-theme="dashboardPrefs.logTerminalTheme"
      @select-source="activeSource = $event"
      @expand="sidebarCollapsed = false"
      @toggle-ids="setShowLogIds(!dashboardPrefs.showLogIds)"
      @toggle-theme="setLogTerminalTheme(dashboardPrefs.logTerminalTheme === 'dark' ? 'light' : 'dark')"
    />

    <div v-else class="logs-side-stack">
      <LogSourceRail
        v-model="activeSource"
        :all-sources="allSources"
        :groups="sourceGroups"
      />

      <LogExplorerCard
        :runs="runs"
        :selected-run-id="selectedRunId"
        :selected-date="selectedDate"
        :today-date="todayDate"
        :viewing-whole-day="viewingWholeDay"
        @select-run="selectRun"
        @delete-run="deleteRun"
        @refresh="refreshRuns"
      />

      <LogSummaryCard
        :selected-date="selectedDate"
        :active-level="activeLevel"
        :level-counts="levelCounts"
        :time-start="timeStart"
        :time-end="timeEnd"
        :show-log-ids="dashboardPrefs.showLogIds"
        :terminal-theme="dashboardPrefs.logTerminalTheme"
        @update:active-level="activeLevel = $event"
        @update:time-start="timeStart = $event"
        @update:time-end="timeEnd = $event"
        @update:show-log-ids="setShowLogIds"
        @update:terminal-theme="setLogTerminalTheme"
        @clear-time-range="clearTimeRange"
      />
    </div>

    <section class="stream panel">
      <LogStreamHeader
        :title="activeSource === 'ALL' ? '全部日志' : activeSourceLabel"
        :stream-state="streamState"
        :auto-refresh="autoRefresh"
        :load-error="loadError"
        :selected-date="selectedDate"
        :today-date="todayDate"
        :is-today="isLiveMode"
        :is-current-run="isCurrentRun"
        :active-run-label="activeRunLabel"
        :history-loading="historyLoading"
        :filtered-count="filteredLogs.length"
        :total-count="runtimeLogs.length"
        :sidebar-collapsed="sidebarCollapsed"
        :terminal-theme="dashboardPrefs.logTerminalTheme"
        @update:selected-date="selectedDate = $event"
        @toggle-sidebar="sidebarCollapsed = !sidebarCollapsed"
        @select-today="selectToday"
        @toggle-auto-refresh="autoRefresh = !autoRefresh"
        @toggle-terminal-theme="setLogTerminalTheme(dashboardPrefs.logTerminalTheme === 'dark' ? 'light' : 'dark')"
        @refresh="refreshLogs"
        @export="exportLogs(dashboardPrefs.showLogIds)"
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
        :reset-key="`${selectedRunId}:${viewingWholeDay}:${selectedDate}:${activeSource}:${activeLevel}:${normalizedKeyword}:${timeStart}:${timeEnd}`"
        :terminal-theme="dashboardPrefs.logTerminalTheme"
        :show-log-ids="dashboardPrefs.showLogIds"
        @select-source="activeSource = $event"
        @select-today="selectToday"
        @clear="clearLogs"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import LogCompactRail from './components/LogCompactRail.vue'
import LogSourceRail from './components/LogSourceRail.vue'
import LogExplorerCard from './components/LogExplorerCard.vue'
import LogSummaryCard from './components/LogSummaryCard.vue'
import LogStreamHeader from './components/LogStreamHeader.vue'
import LogStreamViewport from './components/LogStreamViewport.vue'
import { dashboardPrefs, setLogTerminalTheme, setShowLogIds } from '../../features/dashboardPrefs'
import { useLogsPage } from './Logs'

const {
  normalizedKeyword,
  activeLevel,
  activeSource,
  timeStart,
  timeEnd,
  activeSourceLabel,
  sourceLabel,
  sourceGroups,
  allSources,
  autoRefresh,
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
  selectToday,
  deleteRun,
  clearTimeRange,
  refreshRuns,
  refreshLogs,
  clearLogs,
  exportLogs
} = useLogsPage()

const sidebarCollapsed = ref(true)

function onToggleSidebarShortcut(event: KeyboardEvent) {
  if (!((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b')) return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  event.preventDefault()
  sidebarCollapsed.value = !sidebarCollapsed.value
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
