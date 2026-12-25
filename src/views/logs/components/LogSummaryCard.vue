<template>
  <section class="summary-card" aria-label="日志筛选与时间范围">
    <header class="summary-head">
      <span class="summary-title">
        <span class="summary-icon" aria-hidden="true"><MdIcon name="calendar_today" /></span>
        <h3>级别与时间</h3>
      </span>
      <span class="summary-date mono">{{ selectedDate }}</span>
    </header>

    <div class="summary-body">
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

      <div class="range-section" role="region" aria-label="时间范围筛选">
        <div class="section-head">
          <p class="section-label">时间范围</p>
          <button
            v-if="hasTimeRange"
            type="button"
            class="section-action"
            @click="emit('clearTimeRange')"
          >
            重置
          </button>
        </div>
        <div class="time-range-row">
          <input
            :value="timeStart"
            type="time"
            class="time-input mono"
            aria-label="开始时间"
            @input="emit('update:timeStart', ($event.target as HTMLInputElement).value)"
          />
          <span class="time-sep" aria-hidden="true">–</span>
          <input
            :value="timeEnd"
            type="time"
            class="time-input mono"
            aria-label="结束时间"
            @input="emit('update:timeEnd', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>

      <div class="display-section" role="region" aria-label="显示设置">
        <div class="section-head">
          <p class="section-label">显示选项</p>
        </div>
        <div class="display-controls">
          <button
            type="button"
            role="switch"
            class="pref-toggle"
            :class="{ active: showLogIds }"
            :aria-checked="showLogIds"
            title="显示或隐藏消息日志中的群 ID 与用户 ID（后端始终记录）"
            @click="emit('update:showLogIds', !showLogIds)"
          >
            <span class="pref-dot" aria-hidden="true" />
            <span>显示 ID</span>
          </button>

          <LayoutGroup id="logs-summary-theme">
            <div class="theme-seg" role="radiogroup" aria-label="控制台配色">
              <button
                v-for="mode in terminalThemes"
                :key="mode.value"
                type="button"
                role="radio"
                class="theme-pill"
                :class="{ active: terminalTheme === mode.value }"
                :aria-checked="terminalTheme === mode.value"
                @click="emit('update:terminalTheme', mode.value)"
              >
                <motion.span
                  v-if="terminalTheme === mode.value"
                  layout-id="logs-summary-theme-thumb"
                  class="theme-thumb"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="theme-pill-label">{{ mode.label }}</span>
              </button>
            </div>
          </LayoutGroup>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { LayoutGroup, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import type { LogTerminalTheme } from '../../../features/dashboardPrefs'
import { SPRING_PILL } from '../../../features/motionPresets'
import type { LevelFilter } from '../Logs'

const terminalThemes: Array<{ value: LogTerminalTheme; label: string }> = [
  { value: 'dark', label: '深黑' },
  { value: 'light', label: '亮色' }
]

const props = defineProps<{
  selectedDate: string
  activeLevel: LevelFilter
  levelCounts: Record<LevelFilter, number>
  timeStart: string
  timeEnd: string
  showLogIds: boolean
  terminalTheme: LogTerminalTheme
}>()

const emit = defineEmits<{
  'update:activeLevel': [level: LevelFilter]
  'update:timeStart': [value: string]
  'update:timeEnd': [value: string]
  'update:showLogIds': [value: boolean]
  'update:terminalTheme': [value: LogTerminalTheme]
  clearTimeRange: []
}>()

const tiles: Array<{ value: LevelFilter; label: string; tone?: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'INFO', label: 'INFO', tone: 'info' },
  { value: 'SUCCESS', label: 'SUCCESS', tone: 'success' },
  { value: 'LOG', label: 'LOG', tone: 'log' },
  { value: 'WARN_UP', label: '警告+', tone: 'warning' },
  { value: 'ERROR', label: 'ERROR', tone: 'error' }
]

const hasTimeRange = computed(() => Boolean(props.timeStart || props.timeEnd))
</script>

<style scoped>
.summary-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .summary-card {
  border-color: transparent;
}

.summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  min-height: 44px;
  padding: var(--md-space-2) var(--md-space-4);
  border-bottom: 1px solid var(--app-card-outline);
}

.summary-title {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.summary-icon {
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

.summary-head h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 13.5px;
  font-weight: 600;
}

.summary-date {
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.summary-body {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
  padding: var(--md-space-3);
}

.stat-tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--md-space-2);
}

.stat-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: var(--md-space-2) var(--md-space-3);
  border: 1px solid transparent;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    transform var(--app-motion-press) var(--app-ease-out);
}

.stat-tile:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .stat-tile:hover {
    border-color: var(--md-sys-color-outline-variant);
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), var(--app-inset));
  }
}

.stat-tile.active {
  border-color: var(--md-sys-color-outline-variant);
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
  font-size: 10.5px;
  white-space: nowrap;
}

.stat-tile.active .stat-label {
  color: inherit;
  opacity: 0.85;
}

.stat-value {
  font-size: 16px;
  line-height: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.range-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: var(--md-space-2);
  border-top: 1px solid var(--app-card-outline);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  margin: 0 2px;
}

.section-label {
  margin: 0;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 600;
}

.section-action {
  padding: 0 6px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--md-sys-color-primary);
  cursor: pointer;
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
}

.section-action:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary) var(--md-sys-state-hover-opacity), transparent);
}

.time-range-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 6px;
}

.time-input {
  width: 100%;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.time-input:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -1px;
}

.time-sep {
  color: var(--app-text-muted);
  font-size: 12px;
}

.display-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: var(--md-space-2);
  border-top: 1px solid var(--app-card-outline);
}

.display-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
}

.pref-toggle {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.pref-toggle.active {
  border-color: transparent;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.pref-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline);
}

.pref-toggle.active .pref-dot {
  background: var(--md-sys-color-primary);
}

.theme-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-high);
}

.theme-pill {
  position: relative;
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-medium);
  font-size: 12px;
  white-space: nowrap;
}

.theme-pill.active {
  color: var(--md-sys-color-on-surface);
  font-weight: 600;
}

.theme-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-bright);
  box-shadow: var(--md-sys-elevation-soft);
  pointer-events: none;
}

.theme-pill-label {
  position: relative;
  z-index: 1;
}

@media (max-width: 960px) {
  .summary-card {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stat-tile:active {
    transform: none;
  }
}
</style>
