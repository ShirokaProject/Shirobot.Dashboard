<template>
  <section class="section">
    <div class="section-head">
      <div class="section-title">
        <span class="section-icon" aria-hidden="true"><MdIcon name="deployed_code" /></span>
        <h3>适配器更新</h3>
        <span class="section-meta">{{ adapters.length ? `${onlineCount} / ${adapters.length} 个在线` : '平台连接' }}</span>
      </div>
      <div class="section-actions">
        <button
          v-if="isDemo"
          type="button"
          class="preview-state-btn"
          :class="{ active: previewNormal }"
          @click="previewNormal = !previewNormal"
        >
          {{ previewNormal ? '正常态' : '预览' }}
        </button>
        <router-link class="md-button text compact" to="/adapters">
          管理<el-icon><ArrowRight /></el-icon>
        </router-link>
      </div>
    </div>

    <div class="surface-card table-card">
      <PanelEmpty v-if="error" :icon="Connection" title="适配器状态不可用" :detail="error" retry @retry="emit('retry')" />
      <template v-else-if="adapters.length">
        <div class="summary-bar">
          <div class="summary-meter" role="img" :aria-label="`在线 ${displayOnlineCount}，已停止 ${displayStoppedCount}，可更新 ${displayUpdates.length}`">
            <span v-if="displayOnlineCount" class="meter-segment success" :style="{ flexGrow: displayOnlineCount }"></span>
            <span v-if="displayStoppedCount" class="meter-segment neutral" :style="{ flexGrow: displayStoppedCount }"></span>
            <span v-if="displayErrorCount" class="meter-segment error" :style="{ flexGrow: displayErrorCount }"></span>
          </div>
          <ul class="summary-legend">
            <li><span class="status-dot success" aria-hidden="true"></span><span>运行中</span><strong>{{ displayOnlineCount }}</strong></li>
            <li><span class="status-dot" aria-hidden="true"></span><span>已停止</span><strong>{{ displayStoppedCount }}</strong></li>
            <li v-if="displayUpdates.length"><span class="status-dot primary" aria-hidden="true"></span><span>可更新</span><strong>{{ displayUpdates.length }}</strong></li>
            <li v-else><span class="status-dot error" aria-hidden="true"></span><span>异常</span><strong>{{ displayErrorCount }}</strong></li>
          </ul>
        </div>

        <ul class="update-list">
          <li v-for="adapter in displayErrorAdapters" :key="`err-${adapter.id}`" class="update-row">
            <span class="row-avatar error" aria-hidden="true"><MdIcon name="error" /></span>
            <div class="row-main">
              <strong>{{ adapter.name }}</strong>
              <span class="row-sub">{{ adapter.error }}</span>
            </div>
            <router-link class="md-button outlined compact row-action is-error-action" to="/adapters">处理</router-link>
          </li>

          <li v-for="item in displayUpdates" :key="`upd-${item.adapter.id}`" class="update-row">
            <span class="row-avatar primary" aria-hidden="true"><MdIcon name="arrow_upward" /></span>
            <div class="row-main">
              <strong>{{ item.adapter.name }}</strong>
              <span class="row-sub mono">v{{ item.adapter.version }} → v{{ item.latestVersion }}</span>
            </div>
            <router-link class="md-button tonal compact row-action" to="/adapters">更新</router-link>
          </li>

          <li v-if="!displayErrorAdapters.length && !displayUpdates.length" class="update-row calm">
            <span class="row-avatar success" aria-hidden="true"><MdIcon name="check_circle" /></span>
            <div class="row-main">
              <strong>一切正常</strong>
              <span class="row-sub">共 {{ adapters.length }} 个适配器 · 均为最新</span>
            </div>
            <span class="status-pill success">正常</span>
          </li>
        </ul>
      </template>
      <PanelEmpty v-else :icon="Connection" title="暂无适配器" detail="安装适配器后即可连接聊天平台" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, Connection } from '@element-plus/icons-vue'
import type { AdapterMarketEntry, AdapterStatus } from '../../../api'
import { isDemoMode } from '../../../auth/session'
import { findAdapterMarketEntry } from '../../../features/adapters/market'
import MdIcon from '../../../components/MdIcon.vue'
import PanelEmpty from './PanelEmpty.vue'

const props = defineProps<{
  adapters: AdapterStatus[]
  onlineCount: number
  marketEntries?: AdapterMarketEntry[]
  error: string
}>()

const emit = defineEmits<{
  retry: []
}>()

function compareVersion(a: string, b: string) {
  const pa = a.replace(/^v/i, '').split('.').map(part => Number.parseInt(part, 10) || 0)
  const pb = b.replace(/^v/i, '').split('.').map(part => Number.parseInt(part, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const isDemo = isDemoMode()
const previewNormal = ref(false)

const errorAdapters = computed(() => props.adapters.filter(item => Boolean(item.error)))
const errorCount = computed(() => errorAdapters.value.length)
const stoppedCount = computed(() => Math.max(0, props.adapters.length - props.onlineCount - errorCount.value))

const updates = computed(() => {
  const entries = props.marketEntries ?? []
  if (!entries.length) return []
  return props.adapters
    .map(adapter => {
      const entry = findAdapterMarketEntry(adapter, entries)
      if (!entry?.version || !adapter.version) return null
      return compareVersion(entry.version, adapter.version) > 0
        ? { adapter, latestVersion: entry.version }
        : null
    })
    .filter((item): item is { adapter: AdapterStatus; latestVersion: string } => item !== null)
})

const displayErrorAdapters = computed(() => previewNormal.value ? [] : errorAdapters.value)
const displayErrorCount = computed(() => displayErrorAdapters.value.length)
const displayUpdates = computed(() => previewNormal.value ? [] : updates.value)
const displayOnlineCount = computed(() => previewNormal.value ? props.adapters.length : props.onlineCount)
const displayStoppedCount = computed(() => previewNormal.value ? 0 : stoppedCount.value)
</script>

<style scoped>
.preview-state-btn {
  height: 28px;
  padding: 0 var(--md-space-3);
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  box-shadow: none;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    border-color var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .preview-state-btn:hover {
    border-color: var(--md-sys-color-outline);
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.preview-state-btn:active {
  transform: scale(0.96);
}

.preview-state-btn.active {
  border-color: transparent;
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
}

.summary-bar {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
  margin: var(--md-space-3) var(--md-space-4);
  padding: var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
}

.summary-meter {
  height: 6px;
  display: flex;
  gap: 3px;
  overflow: hidden;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-highest);
}

.meter-segment {
  flex: 1 1 0;
  min-width: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline-variant);
  transition: flex-grow var(--app-motion-travel) var(--app-ease-out);
}

.meter-segment.success {
  background: var(--md-sys-color-success);
}

.meter-segment.error {
  background: var(--md-sys-color-error);
}

.summary-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--md-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.summary-legend li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.summary-legend strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.update-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--app-card-outline);
}

.update-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--md-space-3);
  min-height: 60px;
  padding: var(--md-space-3) var(--md-space-4);
  transition: background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .update-row:not(.calm):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  }
}

.update-row + .update-row {
  border-top: 1px solid var(--app-card-outline);
}

.row-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.row-main strong {
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-sub {
  overflow: hidden;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-action {
  min-width: 60px;
  height: 32px;
  justify-content: center;
  padding: 0 var(--md-space-4);
  box-shadow: none;
  font: var(--md-sys-typescale-label-medium);
}

.row-action.is-error-action:hover {
  border-color: var(--md-sys-color-error);
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}

@media (prefers-reduced-motion: reduce) {
  .meter-segment,
  .preview-state-btn:active {
    transition: none;
    transform: none;
  }
}
</style>
