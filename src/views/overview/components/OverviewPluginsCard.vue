<template>
  <section class="section">
    <div class="section-head">
      <div class="section-title">
        <span class="section-icon" aria-hidden="true"><MdIcon name="extension" /></span>
        <h3>插件</h3>
        <span class="section-meta">{{ summary.total ? `共 ${summary.total} 个` : '已安装插件' }}</span>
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
        <router-link class="md-button text compact" to="/plugins">
          管理<el-icon><ArrowRight /></el-icon>
        </router-link>
      </div>
    </div>

    <div class="surface-card table-card">
      <PanelEmpty v-if="error" :icon="Box" title="插件状态不可用" :detail="error" retry @retry="emit('retry')" />
      <template v-else-if="summary.total">
        <div class="plugin-summary-bar">
          <div class="plugin-meter" role="img" :aria-label="displaySegments.map(s => `${s.label} ${s.count}`).join('，')">
            <span
              v-for="segment in displaySegments.filter(s => s.count)"
              :key="segment.key"
              :class="['meter-segment', segment.tone]"
              :style="{ flexGrow: segment.count }"
            ></span>
          </div>
          <ul class="plugin-legend">
            <li v-for="segment in displaySegments" :key="segment.key">
              <span class="status-dot" :class="segment.tone" aria-hidden="true"></span>
              <span>{{ segment.label }}</span>
              <strong>{{ segment.count }}</strong>
            </li>
          </ul>
        </div>

        <ul class="attention-list">
          <li v-for="plugin in displayErrors" :key="`error-${plugin.id}`" class="attention-row">
            <span class="row-avatar error" aria-hidden="true"><MdIcon name="error" /></span>
            <div class="row-main">
              <strong>{{ plugin.name }}</strong>
              <span class="row-sub">{{ plugin.errorMessage || '加载失败' }}</span>
            </div>
            <router-link class="md-button outlined compact row-action is-error-action" :to="{ path: '/plugins', query: { config: plugin.id } }">处理</router-link>
          </li>
          <li v-if="displayUpdates.length" class="attention-row">
            <span class="row-avatar primary" aria-hidden="true"><MdIcon name="arrow_upward" /></span>
            <div class="row-main">
              <strong>{{ displayUpdates.length }} 个插件可更新</strong>
              <span class="row-sub">{{ displayUpdates.map(plugin => `${plugin.name} ${plugin.latestVersion}`).join(' · ') }}</span>
            </div>
            <router-link class="md-button tonal compact row-action" to="/plugins">查看</router-link>
          </li>
          <li v-if="!displayErrors.length && !displayUpdates.length" class="attention-row calm">
            <span class="row-avatar success" aria-hidden="true"><MdIcon name="check_circle" /></span>
            <div class="row-main">
              <strong>一切正常</strong>
              <span class="row-sub">共 {{ summary.total }} 个插件</span>
            </div>
            <span class="status-pill success">正常</span>
          </li>
        </ul>
      </template>
      <PanelEmpty v-else :icon="Box" title="暂无插件" detail="可以在插件市场安装，或上传本地插件" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, Box } from '@element-plus/icons-vue'
import { isDemoMode } from '../../../auth/session'
import MdIcon from '../../../components/MdIcon.vue'
import type { Plugin } from '../../../features/plugins/types'
import type { StatusTone } from '../Overview'
import PanelEmpty from './PanelEmpty.vue'

export interface PluginSummaryData {
  total: number
  segments: Array<{ key: string; label: string; tone: StatusTone; count: number }>
  errors: Plugin[]
  updates: Plugin[]
}

const props = defineProps<{
  summary: PluginSummaryData
  error: string
}>()

const emit = defineEmits<{
  retry: []
}>()

const isDemo = isDemoMode()
const previewNormal = ref(false)

const displayErrors = computed(() => previewNormal.value ? [] : props.summary.errors)
const displayUpdates = computed(() => previewNormal.value ? [] : props.summary.updates)
const displaySegments = computed(() => {
  if (!previewNormal.value) return props.summary.segments
  return props.summary.segments.map(segment => ({
    ...segment,
    count: segment.key === 'enabled' ? props.summary.total : 0
  }))
})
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

.plugin-summary-bar {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
  margin: var(--md-space-3) var(--md-space-4);
  padding: var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
}

.plugin-meter {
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

.meter-segment.primary,
.meter-segment.success {
  background: var(--md-sys-color-success);
}

.meter-segment.error {
  background: var(--md-sys-color-error);
}

.plugin-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--md-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.plugin-legend li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.plugin-legend .status-dot.primary {
  background: var(--md-sys-color-success);
}

.plugin-legend strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.attention-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--app-card-outline);
}

.attention-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--md-space-3);
  min-height: 60px;
  padding: var(--md-space-3) var(--md-space-4);
  transition: background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .attention-row:not(.calm):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  }
}

.attention-row + .attention-row {
  border-top: 1px solid var(--app-card-outline);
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

.row-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.attention-row strong {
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

@media (prefers-reduced-motion: reduce) {
  .meter-segment,
  .preview-state-btn:active {
    transition: none;
    transform: none;
  }
}
</style>
