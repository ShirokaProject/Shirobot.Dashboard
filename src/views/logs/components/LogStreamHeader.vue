<template>
  <div class="stream-top">
    <header class="stream-head">
      <div class="stream-title">
        <button
          v-if="showSidebarToggle"
          type="button"
          class="arc-btn ghost icon-only sidebar-toggle active"
          title="展开日志导航 (Ctrl+B)"
          aria-label="展开日志导航"
          @click="emit('toggleSidebar')"
        >
          <MdIcon name="arrow_back" class="sidebar-toggle-icon flipped" />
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

        <!-- Guardrail badge when an explicit time-range filter is active -->
        <motion.span
          v-if="hasTimeFilter"
          class="stream-filter-guard mono"
          :variants="READOUT_VARIANTS"
          initial="hidden"
          animate="visible"
          role="status"
          title="当前已启用时间范围筛选（点击 × 清除）"
        >
          <MdIcon name="schedule" class="guard-icon" />
          <span>已筛选 {{ timeStart || '00:00' }}–{{ timeEnd || '23:59' }}</span>
          <button
            type="button"
            class="guard-clear-btn"
            aria-label="清除时间范围筛选"
            title="清除时间筛选"
            @click="emit('clearTimeRange')"
          >
            <MdIcon name="close" />
          </button>
        </motion.span>

        <!-- Visible viewport time-range readout while scrolling through logs -->
        <motion.span
          v-if="visibleRange"
          class="stream-range-pill mono"
          :variants="READOUT_VARIANTS"
          initial="hidden"
          animate="visible"
          aria-live="polite"
          title="当前屏幕可见日志的时间范围"
        >
          <MdIcon name="schedule" class="stream-range-icon" />
          <span>{{ visibleRange }}</span>
        </motion.span>
      </div>

      <div class="stream-actions">
        <button
          v-if="!isToday"
          type="button"
          class="arc-btn secondary"
          @click="emit('selectToday')"
        >
          回到今日
        </button>

        <div class="header-time-control" role="group" aria-label="时间范围筛选（24 小时制）"
          @mousedown.capture="guardTimePicker" @click.capture="guardTimePicker"
          @touchstart.capture.passive="guardTimePicker" @keydown.capture="onTimeKey">
          <span class="header-time-badge mono" title="24 小时制 (00:00 – 23:59)">24h</span>
          <el-time-picker
            v-model="rangeModel"
            :automatic-dropdown="false"
            is-range
            class="header-time-range"
            :class="{ 'is-invalid': isRangeInvalid, 'has-value': hasTimeFilter }"
            popper-class="log-time-popper"
            format="HH:mm"
            value-format="HH:mm"
            range-separator="–"
            start-placeholder="00:00"
            end-placeholder="23:59"
            :clearable="false"
            aria-label="时间范围（24 小时制 HH:mm）"
          />
        </div>

        <span class="toolbar-sep" aria-hidden="true" />

        <div class="arc-toolbar">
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
      <MdIcon name="error" />{{ loadError }}，请尝试刷新重连。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { READOUT_VARIANTS } from '../../../features/motionPresets'
import { streamStateLabels, type StreamState } from '../Logs'

const props = defineProps<{
  title: string
  streamState: StreamState
  loadError: string
  selectedDate: string
  isToday: boolean
  isCurrentRun: boolean
  activeRunLabel: string
  historyLoading: boolean
  filteredCount: number
  totalCount: number
  showSidebarToggle: boolean
  timeStart: string
  timeEnd: string
  visibleRange?: string
}>()

const emit = defineEmits<{
  toggleSidebar: []
  selectToday: []
  refresh: []
  export: []
  'update:timeStart': [value: string]
  'update:timeEnd': [value: string]
  clearTimeRange: []
}>()

const showStateChip = computed(() => !props.isToday || props.streamState !== 'live')
const hasTimeFilter = computed(() => Boolean(props.timeStart || props.timeEnd))
const isRangeInvalid = computed(() => Boolean(props.timeStart && props.timeEnd && props.timeStart > props.timeEnd))

// Element Plus opens on pointer events independently of automatic-dropdown.
function guardTimePicker(event: Event) {
  if (event.target instanceof Element && !event.target.closest('.el-range__icon')) {
    event.stopPropagation()
  }
}

function onTimeKey(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLInputElement)) return
  if (event.key === 'ArrowDown' || event.key === 'Enter') {
    event.stopPropagation()
    if (event.key === 'Enter') {
      event.preventDefault()
      event.target.blur()
    }
  }
}

const rangeModel = computed<[string, string] | null>({
  get(): [string, string] | null {
    if (!props.timeStart && !props.timeEnd) return null
    return [props.timeStart || '00:00', props.timeEnd || '23:59']
  },
  set(value: [string, string] | null) {
    if (!value || !value.length) {
      emit('clearTimeRange')
      return
    }
    emit('update:timeStart', value[0] || '')
    emit('update:timeEnd', value[1] || '')
  }
})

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
  gap: var(--md-space-2) var(--md-space-3);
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

/* Prominent guardrail chip when an explicit time-range filter is active */
.stream-filter-guard {
  height: 24px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 4px 0 8px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-warning-container);
  color: var(--md-sys-color-on-warning-container);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.guard-icon {
  font-size: 13px;
}

.guard-clear-btn {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: inherit;
  font-size: 13px;
  cursor: pointer;
  opacity: 0.78;
  transition:
    opacity var(--md-sys-motion-duration-short2) var(--app-ease-out),
    background var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.guard-clear-btn:hover {
  opacity: 1;
  background: color-mix(in srgb, var(--md-sys-color-on-warning-container) var(--md-sys-state-hover-opacity), transparent);
}

/* Scroll-linked visible time-range readout pill */
.stream-range-pill {
  height: 22px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.stream-range-icon {
  font-size: 13px;
  opacity: 0.8;
}

.stream-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--md-space-2);
}

.header-time-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.header-time-badge {
  height: 20px;
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--app-text-muted);
  font-size: 10px;
  font-weight: 600;
}

:deep(.header-time-range.el-date-editor) {
  width: 158px;
  height: 28px;
  padding: 0 8px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  box-shadow: 0 0 0 1px var(--app-card-outline) inset;
  transition:
    box-shadow var(--md-sys-motion-duration-short2) var(--app-ease-out),
    background var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

:deep(.header-time-range.el-date-editor.has-value) {
  background: var(--md-sys-color-secondary-container);
  box-shadow: 0 0 0 1px var(--md-sys-color-outline-variant) inset;
}

:deep(.header-time-range.el-date-editor.is-active),
:deep(.header-time-range.el-date-editor:focus-within) {
  box-shadow: 0 0 0 1.5px var(--md-sys-color-primary) inset;
}

:deep(.header-time-range.el-date-editor.is-invalid) {
  box-shadow: 0 0 0 1.5px var(--md-sys-color-error) inset;
}

:deep(.header-time-range .el-range-input) {
  width: 44px;
  color: var(--md-sys-color-on-surface);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

:deep(.header-time-range .el-range-input::placeholder) {
  color: var(--app-text-muted);
}

:deep(.header-time-range .el-range-separator) {
  padding: 0 2px;
  color: var(--app-text-muted);
  font-size: 11.5px;
}

:deep(.header-time-range .el-range__icon) {
  cursor: pointer;
  margin-right: 4px;
  color: var(--app-text-muted);
  font-size: 14px;
}

.toolbar-sep {
  width: 1px;
  height: 18px;
  background: var(--app-card-outline);
}

.arc-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.arc-btn {
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.arc-btn.icon-only {
  width: 28px;
  padding: 0;
}

.arc-btn.ghost:hover:not(:disabled) {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.arc-btn.secondary {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 500;
}

.arc-btn:disabled {
  cursor: default;
  opacity: 0.42;
}

.arc-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.stream-error {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px var(--md-space-4);
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font: var(--md-sys-typescale-body-small);
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 680px) {
  .header-time-badge,
  .toolbar-sep {
    display: none;
  }
}
</style>

<style>
/* M3 themed popover for the 24-hour log time-range picker */
.log-time-popper.el-popper {
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--app-card);
  box-shadow: var(--md-sys-elevation-dialog);
}

.log-time-popper .el-time-range-picker__header {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
}

.log-time-popper .el-time-panel__content::after,
.log-time-popper .el-time-panel__content::before {
  border-color: var(--app-card-outline);
}

.log-time-popper .el-time-spinner__item {
  color: var(--md-sys-color-on-surface-variant);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.log-time-popper .el-time-spinner__item.is-active {
  color: var(--md-sys-color-on-surface);
  font-weight: 700;
}

.log-time-popper .el-time-panel__footer {
  border-top-color: var(--app-card-outline);
}

.log-time-popper .el-time-panel__btn.confirm {
  color: var(--md-sys-color-primary);
  font-weight: 600;
}

.log-time-popper .el-time-panel__btn.cancel {
  color: var(--app-text-muted);
}
</style>
