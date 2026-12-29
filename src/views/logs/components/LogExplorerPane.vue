<template>
  <div class="explorer-pane" role="tree" aria-label="日志文件目录">
    <div class="explorer-toolbar">
      <span class="explorer-path mono">历史运行记录 (logs/) · {{ runs.length }}</span>
      <button
        type="button"
        class="explorer-refresh"
        title="刷新日志列表"
        aria-label="刷新日志列表"
        @click="emit('refresh')"
      >
        <MdIcon name="refresh" />
      </button>
    </div>

    <label class="history-date">
      <span>按日期查看</span>
      <input type="date" :max="todayDate" :value="selectedDate" aria-label="查看全天日志"
        @change="emit('selectWholeDay', ($event.target as HTMLInputElement).value)" />
    </label>

    <div v-if="folders.length === 0" class="explorer-empty">
      暂无本地日志文件
    </div>

    <div
      v-for="folder in folders"
      :key="folder.date"
      class="tree-folder"
      role="treeitem"
      :aria-expanded="isExpanded(folder.date)"
    >
      <button
        type="button"
        class="folder-row"
        :class="{ current: folder.date === selectedDate }"
        @click="toggleFolder(folder.date)"
      >
        <motion.span
          class="tree-chevron-wrap"
          :initial="false"
          :animate="{ rotate: isExpanded(folder.date) ? 0 : -90 }"
          :transition="FOLD_CHEVRON_TRANSITION"
        >
          <MdIcon name="expand_more" class="tree-chevron" />
        </motion.span>
        <MdIcon name="folder" class="folder-glyph" />
        <span class="folder-name mono">{{ folder.date }}</span>
        <span v-if="folder.date === todayDate" class="folder-tag">今日</span>
        <span class="folder-count mono">{{ folder.runs.length }}</span>
      </button>

      <!-- Always-mounted asymmetric fold prevents AnimatePresence stale-exit race -->
      <motion.div
        class="tree-fold"
        :inert="!isExpanded(folder.date) || undefined"
        :aria-hidden="!isExpanded(folder.date) || undefined"
        :initial="false"
        :variants="FOLD_VARIANTS"
        :animate="isExpanded(folder.date) ? 'open' : 'collapsed'"
      >
        <div class="tree-children" role="group">
          <div
            v-for="run in folder.runs"
            :key="run.id"
            class="file-row-wrap"
            :class="{ active: !viewingWholeDay && selectedRunId === run.id }"
          >
            <motion.span
              class="file-active-bg"
              :variants="PILL_FADE_VARIANTS"
              :initial="false"
              :animate="!viewingWholeDay && selectedRunId === run.id ? 'selected' : 'idle'"
              aria-hidden="true"
            />
            <button
              type="button"
              class="file-row"
              :class="{ active: !viewingWholeDay && selectedRunId === run.id }"
              role="treeitem"
              :title="`${run.id}.jsonl · ${formatTooltip(run)}`"
              @click="emit('selectRun', run.id)"
            >
              <span class="file-main">
                <span v-if="run.active" class="live-dot" aria-hidden="true" />
                <MdIcon v-else name="code" class="file-icon" />
                <span class="file-name mono">{{ run.id }}.jsonl</span>
              </span>
              <span v-if="run.active" class="live-badge">latest</span>
              <span v-else class="file-meta mono">{{ formatRowMeta(run) }}</span>
            </button>

            <button
              v-if="!run.active"
              type="button"
              class="file-delete"
              :title="`删除 ${run.id}.jsonl`"
              :aria-label="`删除 ${run.id}.jsonl`"
              @click.stop="emit('deleteRun', run)"
            >
              <MdIcon name="delete" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { motion } from 'motion-v'
import type { LogRunInfo } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { FOLD_CHEVRON_TRANSITION, FOLD_VARIANTS, PILL_FADE_VARIANTS } from '../../../features/motionPresets'

const props = defineProps<{
  runs: LogRunInfo[]
  selectedRunId: string
  selectedDate: string
  todayDate: string
  viewingWholeDay: boolean
}>()

const emit = defineEmits<{
  selectRun: [runId: string]
  selectWholeDay: [date: string]
  deleteRun: [run: LogRunInfo]
  refresh: []
}>()

const expandedMap = reactive<Record<string, boolean>>({})

const folders = computed(() => {
  const grouped = new Map<string, LogRunInfo[]>()
  for (const run of props.runs) {
    const key = run.active ? props.todayDate : run.date
    const list = grouped.get(key) ?? []
    list.push(run)
    grouped.set(key, list)
  }
  return [...grouped.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => ({ date, runs: list }))
})

function isExpanded(date: string) {
  if (expandedMap[date] !== undefined) return expandedMap[date]
  return date === props.todayDate || date === props.selectedDate || folders.value.length <= 2
}

function toggleFolder(date: string) {
  expandedMap[date] = !isExpanded(date)
}

watch(() => props.selectedDate, date => {
  if (date) expandedMap[date] = true
})

function formatSize(bytes: number) {
  if (bytes <= 0) return '内存'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}M`
  return `${Math.max(1, Math.round(bytes / 1024))}K`
}

function formatRowMeta(run: LogRunInfo) {
  if (run.active) return '实时'
  const start = run.started_at?.slice(11, 16) ?? ''
  return start ? `${start} · ${formatSize(run.bytes)}` : formatSize(run.bytes)
}

function formatTooltip(run: LogRunInfo) {
  const start = run.started_at?.slice(11, 19) ?? '—'
  const end = run.last_at?.slice(11, 19) ?? '—'
  return `${start} – ${end} · ${formatSize(run.bytes)}`
}
</script>

<style scoped>
.explorer-pane {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--md-space-2) var(--md-space-3) var(--md-space-3);
}

.explorer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  padding: 2px 4px 6px;
}

.explorer-path {
  color: var(--app-text-muted);
  font-size: 11px;
  font-weight: 500;
}

.history-date {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 12px 10px;
  color: var(--app-text-muted);
  font-size: 12px;
}

.history-date input {
  padding: 5px 9px;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
  font: 12px var(--font-mono);
}

.explorer-refresh {
  width: 26px;
  height: 26px;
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
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.explorer-refresh:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.explorer-empty {
  padding: var(--md-space-5) var(--md-space-3);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  text-align: center;
}

.tree-folder {
  display: flex;
  flex-direction: column;
}

.folder-row {
  position: relative;
  isolation: isolate;
  width: 100%;
  height: 32px;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  text-align: left;
}

.folder-row::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .folder-row:hover::before {
    opacity: 0.5;
  }
}

.folder-row.current .folder-name {
  font-weight: 700;
}

.tree-chevron-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tree-chevron {
  font-size: 16px;
  color: var(--app-text-muted);
}

.tree-fold {
  overflow: hidden;
}

.folder-glyph {
  font-size: 15px;
  color: var(--md-sys-color-primary);
  opacity: 0.85;
}

.folder-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.folder-tag {
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
}

.folder-count {
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.tree-children {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 2px 0 4px 15px;
  padding-left: 8px;
  border-left: 1px solid var(--app-card-outline);
}

.file-row-wrap {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  border-radius: var(--md-sys-shape-corner-full);
}

.file-row-wrap::before {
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

@media (hover: hover) and (pointer: fine) {
  .file-row-wrap:hover::before {
    opacity: 0.5;
  }
}

.file-active-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  background: var(--md-sys-color-secondary-container);
  transform-origin: center;
  pointer-events: none;
}

.file-row {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 10px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-body-small);
  font-size: 12px;
  text-align: left;
}

.file-row.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.file-main {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.file-icon {
  flex: 0 0 auto;
  font-size: 14px;
  color: var(--md-sys-color-primary);
  opacity: 0.72;
}

.live-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  margin-inline: 3.5px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-success);
}

.file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
}

.file-meta {
  flex: 0 0 auto;
  font-size: 10px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}

.live-badge {
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
}

.file-delete {
  position: relative;
  z-index: 2;
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  margin-right: 4px;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--app-text-muted);
  font-size: 14px;
  opacity: 0;
  cursor: pointer;
  transition:
    opacity var(--md-sys-motion-duration-short2) var(--app-ease-out),
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.file-row-wrap:hover .file-delete,
.file-row-wrap.active .file-delete,
.file-delete:focus-visible {
  opacity: 1;
}

.file-delete:hover {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}
</style>
