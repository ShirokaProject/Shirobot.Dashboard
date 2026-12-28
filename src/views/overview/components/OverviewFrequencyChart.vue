<template>
  <section class="section">
    <div class="surface-card chart-card">
      <div class="section-head chart-card-head">
        <div class="section-title">
          <span class="section-icon" aria-hidden="true"><MdIcon name="deployed_code" /></span>
          <h3>适配器与消息</h3>
          <span class="section-meta">
            {{ selectedDateLabel }} · {{ activeRangeLabel }}
            <template v-if="activeLabel"> · {{ activeLabel }}</template>
            <template v-if="visibleBars.length && !hasMissingBreakdown && !isUnavailableDate"> · 共 {{ rangeTotal }} 条</template>
            <template v-if="rangePeak && !hasMissingBreakdown && !isUnavailableDate"> · 高峰 {{ rangePeak.time }}（{{ rangePeak.count }} 条）</template>
          </span>
        </div>

        <div class="section-actions">
          <div class="date-picker-wrap">
            <el-date-picker
              v-model="selectedDate"
              type="date"
              class="date-picker-pill"
              popper-class="overview-calendar-popper"
              size="small"
              format="MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :disabled-date="disableUnavailableDate"
              placeholder="选择日期"
              aria-label="选择统计日期"
              style="--el-date-editor-width: 108px; width: 108px; height: 30px; --el-input-height: 30px;"
            />
          </div>

          <div class="segmented-control" role="radiogroup" aria-label="时间范围">
            <button
              v-for="range in rangeOptions"
              :key="range.key"
              type="button"
              role="radio"
              class="segmented-btn"
              :class="{ selected: activeRange === range.key }"
              :aria-checked="activeRange === range.key"
              @click="activeRange = range.key"
            >
              <motion.span
                v-if="activeRange === range.key"
                layout-id="overview-range-thumb"
                class="segmented-thumb"
                :transition="SPRING_PILL"
                aria-hidden="true"
              />
              <span class="segmented-label">{{ range.label }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="chart-layout" :class="{ 'no-sources': !adapters.length }">
        <FrequencySourceRail
          :adapters="adapters"
          :active-source="activeSource"
          :active-group-id="activeGroupId"
          :expanded-adapters="expandedAdapters"
          :all-range-total="allRangeTotal"
          :adapter-totals="adapterTotals"
          :group-totals="groupTotals"
          :accounts-by-adapter="accountsByAdapter"
          :groups-by-adapter="groupsByAdapter"
          :show-counts="showCounts"
          :busy-id="busyId"
          @select-all="selectAll"
          @select-adapter="selectAdapter"
          @select-group="selectGroup"
          @toggle-expand="toggleAdapterExpand"
          @toggle-adapter="adapter => emit('toggle', adapter)"
        />

        <div class="chart-pane" :class="{ 'is-offline': isSelectedOffline }">
          <div v-if="hasMissingBreakdown" class="source-empty">
            <MdIcon name="deployed_code" />
            <strong>{{ selectedAdapter?.name }}（{{ adapterStatusLabel(selectedAdapter!) }}）</strong>
            <span>当前后端接口仅提供全局消息频率，请升级宿主以启用按实例与群组分桶统计。</span>
          </div>

          <div v-else-if="isUnavailableDate" class="source-empty">
            <MdIcon name="calendar_today" />
            <strong>{{ selectedDate }}</strong>
            <span>当前后端接口仅提供近 24 小时统计，请升级宿主以查看历史日期数据。</span>
          </div>

          <template v-else-if="rangeTotal > 0 || previewMessages.length > 0">
            <FrequencyMessagePreview
              v-if="previewMessages.length"
              :messages="previewMessages"
              :scope-label="previewScopeLabel"
              :active-time="hoveredTime"
              :limit="messageLimit"
              :limit-options="msgCountOptions"
              @update:limit="messageLimit = $event"
            />
            <PanelEmpty v-else class="preview-unavailable" :icon="ChatDotRound" title="暂时无法获取到消息" />
            <FrequencyLineChart
              v-if="rangeTotal > 0"
              :bars="visibleBars"
              :range-label="activeRangeLabel"
              :range-total="rangeTotal"
              :anim-key="chartAnimKey"
              @hover-time="hoveredTime = $event"
            />
          </template>

          <PanelEmpty
            v-else
            :icon="ChatDotRound"
            title="暂未收到任何消息"
            :detail="isToday && activeRange === '24h' ? '收到消息后，这里会显示消息预览和统计图表' : '可以切换日期或时间范围查看消息'"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { motion } from 'motion-v'
import { ChatDotRound } from '@element-plus/icons-vue'
import {
  ApiError,
  getOverviewActivity,
  getOverviewActivityStreamUrl,
  type AdapterStatus,
  type OverviewActivityResponse
} from '../../../api'
import { isDemoMode } from '../../../auth/session'
import MdIcon from '../../../components/MdIcon.vue'
import { useBackgroundRefresh } from '../../../features/hostState/backgroundRefresh'
import { adapterStatusLabel } from '../Overview'
import { getAdapterAccountMeta, getAdapterGroups, getDemoMessages, scaleBucketCount } from '../adapterMeta'
import { SPRING_PILL } from '../motionPresets'
import PanelEmpty from './PanelEmpty.vue'
import FrequencySourceRail, { type RailAccountItem, type RailGroupItem } from './frequency/FrequencySourceRail.vue'
import FrequencyLineChart from './frequency/FrequencyLineChart.vue'
import FrequencyMessagePreview, { type PreviewMessageItem } from './frequency/FrequencyMessagePreview.vue'

export interface FrequencyBar {
  time: string
  range: string
  count: number
  height: number
  peak: boolean
}

type RangeKey = '24h' | '12h' | '6h'

const rangeOptions: Array<{ key: RangeKey; label: string; buckets: number }> = [
  { key: '24h', label: '24H', buckets: 12 },
  { key: '12h', label: '12H', buckets: 6 },
  { key: '6h', label: '6H', buckets: 3 }
]

const props = defineProps<{
  bars: FrequencyBar[]
  peakBar: FrequencyBar | null
  total: number
  adapters: AdapterStatus[]
  busyId?: string
}>()

const emit = defineEmits<{
  toggle: [adapter: AdapterStatus]
}>()

function formatDateKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const todayKey = formatDateKey(new Date())
const selectedDate = ref(todayKey)
const isToday = computed(() => selectedDate.value === todayKey)
const selectedDateLabel = computed(() => isToday.value ? '今天' : selectedDate.value)

const msgCountOptions = [10, 20, 30] as const
const messageLimit = ref<number>(10)
const hoveredTime = ref<string | null>(null)
const isDemo = isDemoMode()
const activeRange = ref<RangeKey>('24h')
const activeSource = ref<'all' | string>('all')
const activeGroupId = ref<string | null>(null)
const expandedAdapters = ref<string[]>(isDemo ? ['lagrange'] : [])
const initializedExpand = ref(isDemo)

const activity = ref<OverviewActivityResponse | null>(null)
const activityUnsupported = ref(false)
const hasLiveActivity = computed(() => !isDemo && !activityUnsupported.value && activity.value !== null)
const showCounts = computed(() => isDemo || hasLiveActivity.value)

let activeRequestToken = 0
let activitySource: EventSource | null = null
let streamRefreshTimer: number | undefined

function closeActivityStream() {
  if (streamRefreshTimer !== undefined) {
    window.clearTimeout(streamRefreshTimer)
    streamRefreshTimer = undefined
  }
  if (activitySource) {
    activitySource.onmessage = null
    activitySource.onerror = null
    activitySource.close()
    activitySource = null
  }
}

function scheduleStreamRefresh() {
  if (streamRefreshTimer !== undefined) return
  streamRefreshTimer = window.setTimeout(() => {
    streamRefreshTimer = undefined
    void loadActivity()
  }, 150)
}

function openActivityStream() {
  if (isDemo || activityUnsupported.value || typeof EventSource === 'undefined') return
  closeActivityStream()
  const source = new EventSource(getOverviewActivityStreamUrl())
  source.onmessage = event => {
    try {
      const payload = JSON.parse(event.data) as { type?: string; date?: string }
      if (payload.type === 'update' && (!payload.date || payload.date === selectedDate.value)) {
        scheduleStreamRefresh()
      }
    } catch {
      // Ignore malformed SSE payloads and keep the stream open.
    }
  }
  activitySource = source
}

async function loadActivity() {
  if (isDemo || activityUnsupported.value) return
  const token = ++activeRequestToken
  try {
    const response = await getOverviewActivity({
      date: selectedDate.value,
      adapter: activeSource.value,
      channel: activeGroupId.value ?? undefined,
      limit: messageLimit.value
    })
    if (token !== activeRequestToken) return
    activity.value = response
    if (!initializedExpand.value && response.adapters.length) {
      const withChildren = response.adapters
        .filter(item => item.user_id || item.name || item.channels.some(ch => ch.total > 0))
        .map(item => item.id)
      if (withChildren.length) {
        expandedAdapters.value = withChildren.slice(0, 2)
        initializedExpand.value = true
      }
    }
  } catch (error) {
    if (token !== activeRequestToken) return
    if (error instanceof ApiError && error.status === 404) {
      activityUnsupported.value = true
      closeActivityStream()
    }
  }
}

onMounted(() => {
  void loadActivity()
  openActivityStream()
})

onBeforeUnmount(() => {
  closeActivityStream()
})

watch([selectedDate, activeSource, activeGroupId, messageLimit], () => {
  void loadActivity()
})

useBackgroundRefresh(() => loadActivity(), 30_000)

const availableDateSet = computed(() => {
  const dates = new Set<string>([todayKey])
  if (hasLiveActivity.value && activity.value?.available_dates?.length) {
    for (const d of activity.value.available_dates) dates.add(d)
  }
  return dates
})

function disableUnavailableDate(date: Date) {
  return !availableDateSet.value.has(formatDateKey(date))
}

const isUnavailableDate = computed(() => !isToday.value && !hasLiveActivity.value)
const chartAnimKey = computed(() => `${activeRange.value}-${activeSource.value}-${activeGroupId.value ?? 'all'}-${selectedDate.value}`)

function toggleAdapterExpand(adapterId: string) {
  expandedAdapters.value = expandedAdapters.value.includes(adapterId)
    ? expandedAdapters.value.filter(id => id !== adapterId)
    : [...expandedAdapters.value, adapterId]
}

function selectAll() {
  activeSource.value = 'all'
  activeGroupId.value = null
}

function selectAdapter(adapterId: string) {
  activeSource.value = adapterId
  activeGroupId.value = null
}

function selectGroup(adapterId: string, groupId: string) {
  activeSource.value = adapterId
  activeGroupId.value = groupId
}

function qqAvatar(platform: string | null | undefined, id?: string | null, group = false) {
  const key = platform?.toLowerCase() ?? ''
  if (!id || !/^\d{5,12}$/.test(id) || key.includes('official')) return null
  if (key !== 'qq' && !key.includes('milky') && !key.includes('lagrange')) return null
  return group
    ? `https://p.qlogo.cn/gh/${id}/${id}/100`
    : `https://q1.qlogo.cn/g?b=qq&nk=${id}&s=100`
}

const liveAdapterMap = computed(() => {
  const map = new Map<string, OverviewActivityResponse['adapters'][number]>()
  if (activity.value) {
    for (const item of activity.value.adapters) {
      map.set(item.id, item)
    }
  }
  return map
})

const accountsByAdapter = computed<Record<string, RailAccountItem | null>>(() => {
  const result: Record<string, RailAccountItem | null> = {}
  for (const adapter of props.adapters) {
    if (isDemo) {
      const meta = getAdapterAccountMeta(adapter.id)
      result[adapter.id] = meta ? { name: meta.name, tag: meta.tag, avatar: meta.avatar } : null
      continue
    }
    const live = liveAdapterMap.value.get(adapter.id)
    if (live && (live.user_id || live.name || live.avatar)) {
      result[adapter.id] = {
        name: live.name || adapter.name,
        tag: live.user_id || adapterStatusLabel(adapter),
        avatar: live.avatar?.trim() || null,
        fallbackAvatar: qqAvatar(live.platform || adapter.platform, live.user_id)
      }
    } else {
      result[adapter.id] = null
    }
  }
  return result
})

const groupsByAdapter = computed<Record<string, RailGroupItem[]>>(() => {
  const result: Record<string, RailGroupItem[]> = {}
  for (const adapter of props.adapters) {
    if (isDemo) {
      result[adapter.id] = getAdapterGroups(adapter.id)
        .filter(g => (groupTotals.value[groupTotalKey(adapter.id, g.id)] ?? 0) > 0)
        .map(g => ({
          id: g.id,
          name: g.name,
          type: 'group',
          avatar: g.avatar
        }))
      continue
    }
    const live = liveAdapterMap.value.get(adapter.id)
    result[adapter.id] = live
      ? live.channels.filter(ch => ch.total > 0).map(ch => ({
        id: ch.id,
        name: ch.name,
        type: ch.type,
        total: ch.total,
        avatar: ch.type === 'group' ? qqAvatar(live.platform || adapter.platform, ch.id, true) : null
      }))
      : []
  }
  return result
})

const activeRangeMeta = computed(() => rangeOptions.find(opt => opt.key === activeRange.value) ?? rangeOptions[0])
const activeRangeLabel = computed(() => (
  activeRange.value === '24h' ? '近 24 小时' : activeRange.value === '12h' ? '近 12 小时' : '近 6 小时'
))
const selectedAdapter = computed(() => props.adapters.find(item => item.id === activeSource.value) ?? null)
watch(selectedAdapter, adapter => {
  if (!adapter && activeSource.value !== 'all') selectAll()
})
const isSelectedOffline = computed(() => Boolean(selectedAdapter.value && !selectedAdapter.value.loaded))
const selectedGroup = computed(() => {
  if (!activeGroupId.value) return null
  return (groupsByAdapter.value[activeSource.value] ?? []).find(g => g.id === activeGroupId.value) ?? null
})
const activeLabel = computed(() => selectedGroup.value?.name || selectedAdapter.value?.name || '')
const hasMissingBreakdown = computed(() => activeSource.value !== 'all' && !isDemo && !hasLiveActivity.value)

const baseSlicedBars = computed(() => props.bars.slice(-activeRangeMeta.value.buckets))

const liveBars = computed<FrequencyBar[]>(() => {
  const buckets = activity.value?.buckets ?? []
  const sliced = buckets.slice(-activeRangeMeta.value.buckets)
  const max = Math.max(...sliced.map(b => Number(b.count) || 0), 0)
  return sliced.map(bucket => {
    const count = Number(bucket.count) || 0
    return {
      time: bucket.start_time,
      range: bucket.end_time ? `${bucket.start_time}–${bucket.end_time}` : bucket.start_time,
      count,
      height: max > 0 ? Math.max(6, Math.round((count / max) * 100)) : 0,
      peak: max > 0 && count === max
    }
  })
})

function groupTotalKey(adapterId: string, groupId: string) {
  return `${adapterId}\0${groupId}`
}

const groupTotals = computed<Record<string, number>>(() => {
  const result: Record<string, number> = {}
  if (isDemo) {
    for (const adapter of props.adapters) {
      for (const group of getAdapterGroups(adapter.id)) {
        result[groupTotalKey(adapter.id, group.id)] = baseSlicedBars.value.reduce((sum, bar, idx) => sum + scaleBucketCount(bar.count, group.weights, idx), 0)
      }
    }
    return result
  }
  for (const adapter of props.adapters) {
    const live = liveAdapterMap.value.get(adapter.id)
    if (!live) continue
    for (const ch of live.channels) {
      result[groupTotalKey(adapter.id, ch.id)] = ch.total
    }
  }
  return result
})

// A date change can remove the selected group. Keep its instance selected.
watch([groupsByAdapter, activeGroupId], () => {
  if (activeGroupId.value && !selectedGroup.value) activeGroupId.value = null
})

const adapterTotals = computed<Record<string, number>>(() => {
  const result: Record<string, number> = {}
  if (isDemo) {
    for (const adapter of props.adapters) {
      const groups = getAdapterGroups(adapter.id)
      result[adapter.id] = groups.reduce((sum, g) => sum + (groupTotals.value[groupTotalKey(adapter.id, g.id)] ?? 0), 0)
    }
    return result
  }
  for (const adapter of props.adapters) {
    result[adapter.id] = liveAdapterMap.value.get(adapter.id)?.total ?? 0
  }
  return result
})

const allRangeTotal = computed(() => {
  if (hasLiveActivity.value && activity.value) {
    return activity.value.adapters.reduce((sum, item) => sum + item.total, 0)
  }
  return baseSlicedBars.value.reduce((sum, bar) => sum + bar.count, 0)
})

const visibleBars = computed<FrequencyBar[]>(() => {
  if (hasLiveActivity.value) return liveBars.value
  const mapped = baseSlicedBars.value.map((bar, idx) => {
    if (activeSource.value === 'all' || !isDemo) return bar
    if (selectedGroup.value) {
      const demoGroup = getAdapterGroups(activeSource.value).find(g => g.id === selectedGroup.value!.id)
      return demoGroup ? { ...bar, count: scaleBucketCount(bar.count, demoGroup.weights, idx) } : bar
    }
    const groups = getAdapterGroups(activeSource.value)
    const count = groups.reduce((acc, g) => acc + scaleBucketCount(bar.count, g.weights, idx), 0)
    return { ...bar, count }
  })
  const max = Math.max(...mapped.map(b => b.count), 0)
  return mapped.map(bar => ({
    ...bar,
    height: max > 0 ? Math.round((bar.count / max) * 100) : 0,
    peak: max > 0 && bar.count === max
  }))
})

const rangeTotal = computed(() => visibleBars.value.reduce((sum, bar) => sum + bar.count, 0))
const rangePeak = computed(() => visibleBars.value.find(bar => bar.peak) ?? null)

const previewMessages = computed<PreviewMessageItem[]>(() => {
  if (isDemo) {
    return [...getDemoMessages(activeSource.value, activeGroupId.value).slice(0, messageLimit.value)].reverse()
  }
  if (!hasLiveActivity.value || !activity.value) return []
  return activity.value.messages.slice(0, messageLimit.value).map(msg => ({
    id: msg.id,
    sender: msg.sender,
    senderId: msg.sender_id,
    avatar: msg.avatar ?? null,
    time: msg.time,
    content: msg.content,
    groupName: msg.channel_name,
    self: msg.self
  }))
})
const previewScopeLabel = computed(() => (
  selectedGroup.value?.name
    ?? selectedAdapter.value?.name
    ?? '全部实例'
))
</script>

<style scoped>
.chart-card {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.chart-card-head {
  flex-wrap: wrap;
  padding: var(--md-space-2) var(--md-space-4);
  min-height: 48px;
  border-bottom: 1px solid var(--app-card-outline);
}

.date-picker-wrap {
  display: inline-flex;
  align-items: center;
  height: 30px;
  --el-date-editor-width: 108px;
  --el-input-height: 30px;
}

.date-picker-wrap :deep(.el-date-editor.el-input) {
  width: 108px !important;
  height: 30px !important;
  line-height: 30px !important;
}

.date-picker-wrap :deep(.el-input__wrapper) {
  box-sizing: border-box;
  min-height: 30px !important;
  height: 30px !important;
  padding: 0 var(--md-space-3) !important;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-card) !important;
  box-shadow: none !important;
  font: var(--md-sys-typescale-label-small);
  font-family: var(--font-mono);
}

.date-picker-wrap :deep(.el-input__wrapper:hover) {
  border-color: var(--md-sys-color-outline);
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), var(--app-card)) !important;
}

.date-picker-wrap :deep(.el-input__inner) {
  height: 28px !important;
  line-height: 28px !important;
  color: var(--md-sys-color-on-surface);
  font-size: 12px;
}

.date-picker-wrap :deep(.el-input__prefix) {
  color: var(--app-text-muted);
}

/* Arc UI gliding segmented control tray (shared layout-id spring thumb) */
.segmented-control {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-high);
}

.segmented-btn {
  position: relative;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-small);
  font-family: var(--font-mono);
  font-weight: 500;
  white-space: nowrap;
  transition: color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .segmented-btn:not(.selected):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.segmented-btn.selected {
  color: var(--md-sys-color-on-surface);
  font-weight: 600;
}

.segmented-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
}

.segmented-label {
  position: relative;
  z-index: 1;
}

.chart-layout {
  flex: 1;
  display: grid;
  grid-template-columns: 304px minmax(0, 1fr);
  align-items: stretch;
  min-height: 500px;
}

.chart-layout.no-sources {
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}

.chart-pane {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-4);
  padding: var(--md-space-4) var(--md-space-5);
  transition:
    opacity var(--md-sys-motion-duration-medium1) var(--app-ease-out),
    filter var(--md-sys-motion-duration-medium1) var(--app-ease-out);
}

.preview-unavailable {
  border-bottom: 1px solid var(--app-card-outline);
}

.chart-pane.is-offline {
  opacity: 0.48;
  filter: grayscale(0.7);
}

.source-empty {
  flex: 1;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--app-text-muted);
  text-align: center;
}

.source-empty .md-icon {
  font-size: 26px;
  opacity: 0.7;
}

.source-empty strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
}

.source-empty span {
  max-width: 360px;
  font: var(--md-sys-typescale-body-small);
}

@media (max-width: 760px) {
  .chart-layout {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .chart-pane {
    padding: var(--md-space-3);
  }
}
</style>

<style>
.overview-calendar-popper.el-popper {
  border-radius: var(--md-sys-shape-corner-large);
  border: 0;
  overflow: hidden;
  box-shadow: var(--md-sys-elevation-popover);
}

.overview-calendar-popper .el-date-picker {
  border-radius: var(--md-sys-shape-corner-large);
}

.overview-calendar-popper .el-date-table td .el-date-table-cell__text {
  border-radius: var(--md-sys-shape-corner-full);
}

.overview-calendar-popper .el-date-table td.disabled .el-date-table-cell {
  border-radius: var(--md-sys-shape-corner-full);
}
</style>
