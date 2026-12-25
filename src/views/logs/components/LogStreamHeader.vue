<template>
  <div class="stream-top">
    <header class="stream-head">
      <div class="stream-title">
        <button
          type="button"
          class="arc-btn ghost icon-only sidebar-toggle"
          :class="{ active: sidebarCollapsed }"
          :title="sidebarCollapsed ? '展开左侧边栏 (Ctrl+B)' : '收起左侧边栏，沉浸式浏览 (Ctrl+B)'"
          :aria-label="sidebarCollapsed ? '展开左侧边栏' : '收起左侧边栏'"
          :aria-pressed="sidebarCollapsed"
          @click="emit('toggleSidebar')"
        >
          <MdIcon name="arrow_back" class="sidebar-toggle-icon" :class="{ flipped: sidebarCollapsed }" />
        </button>
        <span class="stream-icon" aria-hidden="true"><MdIcon name="code" /></span>
        <h2>{{ title }}</h2>
        <span v-if="showStateChip" class="stream-state-chip" :class="statusChipClass">
          <span>{{ statusLabel }}</span>
        </span>
        <span class="stream-count mono">
          <template v-if="filteredCount !== totalCount">{{ filteredCount }} / {{ totalCount }} 条</template>
          <template v-else>{{ totalCount }} 条</template>
        </span>
      </div>

      <div class="stream-actions">
        <div class="date-controls">
          <div class="date-picker-wrap">
            <el-date-picker
              :model-value="selectedDate"
              type="date"
              size="small"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :disabled-date="disableFutureDate"
              placeholder="选择日期"
              aria-label="选择日志日期"
              @update:model-value="(value: string | null) => value && emit('update:selectedDate', String(value))"
            />
          </div>
          <button
            v-if="!isToday"
            type="button"
            class="arc-btn secondary"
            @click="emit('selectToday')"
          >
            {{ isCurrentRun ? '回到今日' : '回到当前运行' }}
          </button>
        </div>

        <div class="arc-toolbar">
          <button
            v-if="isToday"
            type="button"
            class="arc-btn"
            :class="autoRefresh ? 'secondary' : 'primary'"
            @click="emit('toggleAutoRefresh')"
          >
            <MdIcon :name="autoRefresh ? 'pause' : 'play_arrow'" />
            <span>{{ autoRefresh ? '暂停' : '继续' }}</span>
          </button>

          <span v-if="isToday" class="toolbar-sep" aria-hidden="true" />

          <button
            type="button"
            class="arc-btn ghost icon-only"
            :title="terminalTheme === 'dark' ? '切换为亮色终端' : '切换为深黑终端'"
            :aria-label="terminalTheme === 'dark' ? '切换为亮色终端' : '切换为深黑终端'"
            :aria-pressed="terminalTheme === 'dark'"
            @click="emit('toggleTerminalTheme')"
          >
            <el-icon><Sunny v-if="terminalTheme === 'dark'" /><Moon v-else /></el-icon>
          </button>
          <button
            type="button"
            class="arc-btn ghost icon-only"
            :title="isToday ? '重新连接' : '重新加载当天日志'"
            :aria-label="isToday ? '重新连接' : '重新加载当天日志'"
            @click="emit('refresh')"
          >
            <MdIcon name="refresh" :class="{ spinning: historyLoading }" />
          </button>
          <button
            type="button"
            class="arc-btn ghost icon-only"
            title="导出当前显示的日志"
            aria-label="导出"
            :disabled="!filteredCount"
            @click="emit('export')"
          >
            <MdIcon name="download" />
          </button>
        </div>
      </div>
    </header>

    <p v-if="isToday && loadError && streamState !== 'live'" class="stream-error" role="alert">
      <MdIcon name="error" />{{ loadError }}，{{ autoRefresh ? '正在自动重连' : '点击继续后重试' }}。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Moon, Sunny } from '@element-plus/icons-vue'
import MdIcon from '../../../components/MdIcon.vue'
import type { LogTerminalTheme } from '../../../features/dashboardPrefs'
import { streamStateLabels, type StreamState } from '../Logs'

const props = defineProps<{
  title: string
  streamState: StreamState
  autoRefresh: boolean
  loadError: string
  selectedDate: string
  todayDate: string
  isToday: boolean
  isCurrentRun: boolean
  activeRunLabel: string
  historyLoading: boolean
  filteredCount: number
  totalCount: number
  sidebarCollapsed: boolean
  terminalTheme: LogTerminalTheme
}>()

const emit = defineEmits<{
  'update:selectedDate': [value: string]
  toggleSidebar: []
  selectToday: []
  toggleAutoRefresh: []
  toggleTerminalTheme: []
  refresh: []
  export: []
}>()

const showStateChip = computed(() => !props.isToday || props.streamState !== 'live')

const statusLabel = computed(() => {
  if (!props.isCurrentRun) return props.historyLoading ? '加载中' : `历史运行 · ${props.activeRunLabel}`
  if (!props.isToday) return props.historyLoading ? '加载中' : `历史 · ${props.selectedDate}`
  return streamStateLabels[props.streamState]
})

const statusChipClass = computed(() => {
  if (!props.isToday) return 'history'
  if (props.streamState === 'live') return 'live'
  if (props.streamState === 'reconnecting') return 'error'
  return ''
})

function disableFutureDate(date: Date) {
  const end = new Date(`${props.todayDate}T23:59:59`)
  return date.getTime() > end.getTime()
}
</script>

<style scoped>
.stream-top {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
}

.stream-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-3);
  min-height: 44px;
  padding: 6px var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.stream-title {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--md-space-2);
}

.sidebar-toggle.active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.sidebar-toggle-icon {
  transition: transform var(--md-sys-motion-duration-short3) var(--app-ease-out);
}

.sidebar-toggle-icon.flipped {
  transform: rotate(180deg);
}

@media (max-width: 960px) {
  .sidebar-toggle {
    display: none;
  }
}

.stream-icon {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 15px;
}

.stream-title h2 {
  margin: 0;
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stream-state-chip {
  height: 20px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.stream-state-chip.live {
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
}

.stream-state-chip.history {
  background: var(--md-sys-color-tertiary-container);
  color: var(--md-sys-color-on-tertiary-container);
}

.stream-state-chip.error {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}

.stream-count {
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.stream-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--md-space-2);
}

.date-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.date-picker-wrap {
  display: inline-flex;
  align-items: center;
  height: 28px;
  --el-date-editor-width: 126px;
  --el-input-height: 28px;
}

.date-picker-wrap :deep(.el-date-editor.el-input) {
  width: 126px !important;
  height: 28px !important;
  line-height: 28px !important;
}

.date-picker-wrap :deep(.el-input__wrapper) {
  box-sizing: border-box;
  min-height: 28px !important;
  height: 28px !important;
  padding: 0 10px !important;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset) !important;
  box-shadow: none !important;
  font: var(--md-sys-typescale-label-small);
  font-family: var(--font-mono);
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

.date-picker-wrap :deep(.el-input__wrapper:hover) {
  border-color: var(--md-sys-color-outline-variant);
  background: var(--app-card) !important;
}

.date-picker-wrap :deep(.el-input__inner) {
  height: 26px !important;
  line-height: 26px !important;
  color: var(--md-sys-color-on-surface);
  font-size: 11.5px;
}

.date-picker-wrap :deep(.el-input__prefix) {
  color: var(--app-text-muted);
}

/* Arc UI quiet button system (uiarc.dev/components/button) */
.arc-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.toolbar-sep {
  width: 1px;
  height: 14px;
  margin-inline: 4px;
  background: var(--app-card-outline);
}

.arc-btn {
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    box-shadow var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.arc-btn .md-icon {
  font-size: 15px;
}

.arc-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.arc-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.arc-btn.icon-only {
  width: 28px;
  padding: 0;
}

.arc-btn.icon-only:active:not(:disabled) {
  transform: scale(0.94);
}

.arc-btn.primary {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  box-shadow: var(--md-sys-elevation-soft);
}

@media (hover: hover) and (pointer: fine) {
  .arc-btn.primary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-on-primary) var(--md-sys-state-hover-opacity), var(--md-sys-color-primary));
  }
}

.arc-btn.secondary {
  border-color: var(--app-card-outline);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
}

@media (hover: hover) and (pointer: fine) {
  .arc-btn.secondary:hover:not(:disabled) {
    border-color: var(--md-sys-color-outline-variant);
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), var(--app-inset));
  }
}

@media (hover: hover) and (pointer: fine) {
  .arc-btn.ghost:hover:not(:disabled) {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.arc-btn:disabled {
  cursor: default;
  opacity: 0.38;
  box-shadow: none;
}

.stream-error {
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  margin: 6px var(--md-space-4) 0;
  padding: 6px var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font: var(--md-sys-typescale-body-small);
}

.stream-error .md-icon {
  font-size: 16px;
}

@media (max-width: 720px) {
  .stream-head {
    padding: 10px 12px;
    gap: 8px;
  }

  .stream-title {
    width: 100%;
  }

  .stream-actions {
    width: 100%;
    justify-content: space-between;
  }

  .date-controls {
    flex: 1 1 auto;
    min-width: 0;
  }

  .date-picker-wrap {
    flex: 0 1 132px;
  }

  .date-picker-wrap :deep(.el-date-editor.el-input) {
    width: 100% !important;
    min-width: 118px;
  }

  .stream-error {
    margin: 6px 12px 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .arc-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
