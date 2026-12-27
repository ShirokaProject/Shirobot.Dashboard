<template>
  <div class="filter-pane">
    <button
      type="button"
      class="filter-head"
      :aria-expanded="!collapsed"
      :title="collapsed ? '展开级别与快捷时间' : '收起级别与快捷时间'"
      @click="collapsed = !collapsed"
    >
      <span class="filter-head-title">
        <MdIcon name="schedule" class="filter-head-icon" />
        <span>级别与快捷时间</span>
        <span v-if="activeFilterCount" class="filter-active-badge mono">{{ activeFilterCount }}</span>
      </span>
      <span class="filter-head-meta">
        <motion.span
          class="filter-chevron-wrap"
          :initial="false"
          :animate="{ rotate: collapsed ? -90 : 0 }"
          :transition="FOLD_CHEVRON_TRANSITION"
        >
          <MdIcon name="expand_more" class="filter-chevron" />
        </motion.span>
      </span>
    </button>

    <motion.div
      class="filter-fold"
      :inert="collapsed || undefined"
      :aria-hidden="collapsed || undefined"
      :initial="false"
      :variants="FOLD_VARIANTS"
      :animate="collapsed ? 'collapsed' : 'open'"
    >
      <div class="filter-body">
        <div class="stat-tiles" role="group" aria-label="按级别快速筛选">
          <button
            v-for="tile in tiles"
            :key="tile.value"
            type="button"
            class="stat-tile"
            :class="[tile.tone, { active: activeLevel === tile.value, empty: tile.value !== 'ALL' && levelCounts[tile.value] === 0 && activeLevel !== tile.value }]"
            @click="emit('update:activeLevel', tile.value === activeLevel && tile.value !== 'ALL' ? 'ALL' : tile.value)"
          >
            <span class="stat-label">{{ tile.label }}</span>
            <strong class="stat-value mono">{{ levelCounts[tile.value] }}</strong>
          </button>
        </div>

        <div class="time-section" role="group" aria-label="快捷时间范围（24 小时制）">
          <div class="section-head">
            <p class="section-label">
              <span>快捷时间</span>
              <span class="format-tag mono">24h</span>
            </p>
            <button
              v-if="hasTimeRange"
              type="button"
              class="section-action"
              @click="clearRange"
            >
              重置
            </button>
          </div>
          <div class="time-presets">
            <button
              v-for="preset in presets"
              :key="preset.key"
              type="button"
              class="preset-chip"
              :class="{ active: presetKey === preset.key }"
              @click="applyPreset(preset.minutes)"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { FOLD_CHEVRON_TRANSITION, FOLD_VARIANTS } from '../../../features/motionPresets'
import type { LevelFilter } from '../Logs'

const props = defineProps<{
  selectedDate: string
  activeLevel: LevelFilter
  levelCounts: Record<LevelFilter, number>
  timeStart: string
  timeEnd: string
}>()

const emit = defineEmits<{
  'update:activeLevel': [level: LevelFilter]
  'update:timeStart': [value: string]
  'update:timeEnd': [value: string]
  clearTimeRange: []
}>()

const collapsed = ref(false)
const presetKey = ref<'all' | '15m' | '1h' | '6h' | 'custom'>('all')

const tiles: Array<{ value: LevelFilter; label: string; tone?: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'INFO', label: 'INFO', tone: 'info' },
  { value: 'SUCCESS', label: 'SUCCESS', tone: 'success' },
  { value: 'LOG', label: 'LOG', tone: 'log' },
  { value: 'WARN_UP', label: '警告+', tone: 'warning' },
  { value: 'ERROR', label: 'ERROR', tone: 'error' }
]

const presets: Array<{ key: '15m' | '1h' | '6h' | 'all'; label: string; minutes: number }> = [
  { key: '15m', label: '近 15m', minutes: 15 },
  { key: '1h', label: '近 1h', minutes: 60 },
  { key: '6h', label: '近 6h', minutes: 360 },
  { key: 'all', label: '全天', minutes: 0 }
]

const hasTimeRange = computed(() => Boolean(props.timeStart || props.timeEnd))
const activeFilterCount = computed(() => Number(props.activeLevel !== 'ALL') + Number(hasTimeRange.value))

watch([() => props.timeStart, () => props.timeEnd], ([start, end]) => {
  if (!start && !end) presetKey.value = 'all'
})

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toHHmm(date: Date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function applyPreset(minutes: number) {
  if (minutes === 0) {
    clearRange()
    return
  }
  const end = new Date()
  const start = new Date(end.getTime() - minutes * 60_000)
  const clampedStart = start.getDate() !== end.getDate() ? '00:00' : toHHmm(start)
  presetKey.value = minutes === 15 ? '15m' : minutes === 60 ? '1h' : '6h'
  emit('update:timeStart', clampedStart)
  emit('update:timeEnd', toHHmm(end))
}

function clearRange() {
  presetKey.value = 'all'
  emit('clearTimeRange')
}
</script>

<style scoped>
.filter-pane {
  display: flex;
  flex-direction: column;
  padding: var(--md-space-2) var(--md-space-3) var(--md-space-3);
}

.filter-head {
  width: 100%;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  padding: 0 6px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.filter-head:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  color: var(--md-sys-color-on-surface);
}

.filter-head:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.filter-head-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  font-weight: 600;
}

.filter-head-icon {
  font-size: 14px;
  opacity: 0.85;
}

.filter-active-badge {
  min-width: 16px;
  height: 16px;
  display: grid;
  place-items: center;
  padding: 0 4px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 10px;
  font-weight: 700;
}

.filter-head-meta {
  display: inline-flex;
  align-items: center;
}

.filter-chevron-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.filter-chevron {
  font-size: 16px;
  color: var(--app-text-muted);
}

.filter-fold {
  overflow: hidden;
}

.filter-body {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  padding-top: var(--md-space-2);
}

.stat-tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.stat-tile {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding: 7px 10px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--app-ease-out),
    color var(--md-sys-motion-duration-short3) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

.stat-tile::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.stat-tile > * {
  position: relative;
  z-index: 1;
}

.stat-tile:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .stat-tile:not(.active):hover::before {
    opacity: 0.5;
  }
}

.stat-tile.active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.stat-tile.info .stat-value {
  color: var(--md-sys-color-primary);
}

.stat-tile.success .stat-value {
  color: var(--md-sys-color-success);
}

.stat-tile.warning .stat-value {
  color: var(--md-sys-color-warning);
}

.stat-tile.error .stat-value {
  color: var(--md-sys-color-error);
}

.stat-tile.empty {
  opacity: 0.52;
}

.stat-label {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 10px;
  white-space: nowrap;
}

.stat-tile.active .stat-label {
  color: inherit;
  opacity: 0.85;
}

.stat-value {
  font-size: 15px;
  line-height: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.time-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  padding-inline: 2px;
}

.section-label {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 600;
}

.format-tag {
  padding: 0 5px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
}

.section-action {
  padding: 2px 8px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-primary);
  cursor: pointer;
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
}

.section-action:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary) var(--md-sys-state-hover-opacity), transparent);
}

.time-presets {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}

.preset-chip {
  height: 26px;
  padding: 0 4px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.preset-chip:hover {
  background: var(--md-sys-color-surface-container-high);
  color: var(--md-sys-color-on-surface);
}

.preset-chip.active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.preset-chip:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 1px;
}

@media (prefers-reduced-motion: reduce) {
  .stat-tile:active {
    transform: none;
  }
}
</style>
