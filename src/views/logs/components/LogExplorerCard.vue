<template>
  <section class="explorer-card" aria-label="日志资源管理器">
    <header class="explorer-head">
      <span class="explorer-title">
        <span class="explorer-icon" aria-hidden="true"><MdIcon name="folder" /></span>
        <h3>logs/</h3>
      </span>
      <div class="explorer-head-actions">
        <span class="explorer-count mono">{{ runs.length }}</span>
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
    </header>

    <div class="explorer-tree" role="tree" aria-label="日志文件目录">
      <div v-if="folders.length === 0" class="explorer-empty">
        暂无本地日志文件
      </div>

      <div v-for="folder in folders" :key="folder.date" class="tree-folder" role="treeitem" :aria-expanded="isExpanded(folder.date)">
        <button
          type="button"
          class="folder-row"
          :class="{ current: folder.date === selectedDate }"
          @click="toggleFolder(folder.date)"
        >
          <motion.span
            class="tree-chevron-wrap"
            :animate="{ rotate: isExpanded(folder.date) ? 0 : -90 }"
            :transition="SPRING_FOLD"
          >
            <MdIcon name="expand_more" class="tree-chevron" />
          </motion.span>
          <MdIcon name="folder" class="folder-glyph" />
          <span class="folder-name mono">{{ folder.date }}</span>
          <span v-if="folder.date === todayDate" class="folder-tag">今日</span>
          <span class="folder-count mono">{{ folder.runs.length }}</span>
        </button>

        <AnimatePresence :initial="false">
          <motion.div
            v-if="isExpanded(folder.date)"
            :key="`${folder.date}-children`"
            class="tree-fold"
            :initial="{ height: 0, opacity: 0 }"
            :animate="{ height: 'auto', opacity: 1 }"
            :exit="{ height: 0, opacity: 0 }"
            :transition="SPRING_FOLD"
          >
            <div class="tree-children" role="group">
          <div
            v-for="run in folder.runs"
            :key="run.id"
            class="file-row-wrap"
            :class="{ active: !viewingWholeDay && selectedRunId === run.id }"
          >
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
        </AnimatePresence>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import type { LogRunInfo } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_FOLD } from '../../../features/motionPresets'

const props = defineProps<{
  runs: LogRunInfo[]
  selectedRunId: string
  selectedDate: string
  todayDate: string
  viewingWholeDay: boolean
}>()

const emit = defineEmits<{
  selectRun: [runId: string]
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
.explorer-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .explorer-card {
  border-color: transparent;
}

.explorer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  min-height: 44px;
  padding: var(--md-space-2) var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.explorer-title {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.explorer-icon {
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

.explorer-head h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
}

.explorer-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.explorer-count {
  min-width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding: 0 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.explorer-refresh {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--app-text-muted);
  font-size: 15px;
  cursor: pointer;
}

.explorer-refresh:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.explorer-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 360px;
  overflow-y: auto;
  padding: var(--md-space-2);
  scrollbar-width: thin;
}

.explorer-empty {
  padding: var(--md-space-4);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  text-align: center;
}

.tree-folder {
  display: flex;
  flex-direction: column;
}

.folder-row {
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  text-align: left;
  transition: background var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.folder-row:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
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
  padding: 0 5px;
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
  gap: 1px;
  margin-left: 13px;
  padding-left: 8px;
  border-left: 1px solid var(--app-card-outline);
}

.file-row-wrap {
  display: flex;
  align-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  transition: background var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.file-row-wrap:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
}

.file-row-wrap.active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.file-row {
  flex: 1;
  min-width: 0;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-body-small);
  font-size: 12px;
  text-align: left;
}

.file-row.active {
  background: var(--md-sys-color-secondary-container);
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
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  margin-right: 2px;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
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

@media (max-width: 960px) {
  .explorer-card {
    display: none;
  }
}
</style>
