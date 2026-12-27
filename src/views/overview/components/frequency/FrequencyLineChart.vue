<template>
  <div
    ref="chartWrapRef"
    class="line-chart-wrap"
    @pointermove="handlePointerMove"
    @pointerleave="clearHover"
  >
    <div class="chart-readout-bar" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.div
          v-if="activeHover"
          key="chart-readout"
          class="line-readout"
          :variants="READOUT_VARIANTS"
          initial="hidden"
          animate="visible"
          exit="hidden"
          role="status"
        >
          <span class="readout-item primary">
            <MdIcon name="trending_up" class="readout-icon" />
            <strong class="mono">{{ activeHover.ratePerMin }} 条/分钟</strong>
          </span>
          <span class="readout-sep" aria-hidden="true">·</span>
          <span class="readout-item">
            <MdIcon name="schedule" class="readout-icon" />
            <span class="mono">{{ activeHover.timeLabel }}</span>
          </span>
          <span class="readout-sep" aria-hidden="true">·</span>
          <span class="readout-item">
            <MdIcon name="chat_bubble" class="readout-icon" />
            <span class="mono">时段 {{ activeHover.bucketCount }} 条</span>
          </span>
        </motion.div>
      </AnimatePresence>
    </div>

    <svg
      class="line-chart"
      :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
      preserveAspectRatio="none"
      role="img"
      :aria-label="`${rangeLabel}消息频率折线图，共 ${rangeTotal} 条`"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--app-chart-accent)" stop-opacity="0.22" />
          <stop offset="100%" stop-color="var(--app-chart-accent)" stop-opacity="0.01" />
        </linearGradient>
      </defs>

      <line
        v-for="ratio in [0, 0.5, 1]"
        :key="ratio"
        :x1="PAD_X"
        :x2="VIEW_W - PAD_X"
        :y1="PAD_TOP + (1 - ratio) * PLOT_H"
        :y2="PAD_TOP + (1 - ratio) * PLOT_H"
        class="grid-line"
      />

      <motion.g
        :key="animKey"
        :initial="{ opacity: 0 }"
        :animate="{ opacity: 1 }"
        :transition="EASE_REVEAL"
      >
        <path
          v-for="(seg, sIdx) in activeSegments"
          :key="`area-${sIdx}`"
          :d="seg.area"
          :fill="`url(#${gradientId})`"
        />
        <path
          v-for="(seg, sIdx) in quietSegments"
          :key="`quiet-${sIdx}`"
          :d="seg.line"
          class="quiet-line"
          fill="none"
        />
        <path
          v-for="(seg, sIdx) in activeSegments"
          :key="`line-${sIdx}`"
          :d="seg.line"
          class="trend-line"
          fill="none"
        />
      </motion.g>

      <template v-if="activeHover">
        <line
          :x1="activeHover.x"
          :x2="activeHover.x"
          :y1="PAD_TOP"
          :y2="PAD_TOP + PLOT_H"
          class="hover-guide"
        />
        <circle
          :cx="activeHover.x"
          :cy="activeHover.y"
          r="5.5"
          class="node-dot hover-ring"
        />
      </template>

      <circle
        v-for="(pt, idx) in points"
        :key="`${animKey}-${pt.bar.time}-${idx}`"
        :cx="pt.x"
        :cy="pt.y"
        :r="hoveredIndex === idx ? 5.2 : pt.bar.peak ? 4.4 : 3.4"
        :class="['node-dot', { peak: pt.bar.peak, active: hoveredIndex === idx, quiet: pt.bar.count === 0 }]"
        tabindex="0"
        :aria-label="`${pt.bar.range}，${pt.bar.count} 条消息`"
        @pointerenter="hoveredIndex = idx"
        @focus="hoveredIndex = idx"
        @blur="clearHover"
      />
    </svg>

    <div class="x-axis" aria-hidden="true">
      <span
        v-for="tick in xTicks"
        :key="tick.label"
        class="x-label mono"
        :style="{ left: `${(tick.x / VIEW_W) * 100}%` }"
      >
        {{ tick.label }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import MdIcon from '../../../../components/MdIcon.vue'
import type { FrequencyBar } from '../OverviewFrequencyChart.vue'
import { EASE_REVEAL, READOUT_VARIANTS } from '../../motionPresets'

const props = defineProps<{
  bars: FrequencyBar[]
  rangeLabel: string
  rangeTotal: number
  animKey: string
}>()

const emit = defineEmits<{
  'hover-time': [time: string | null]
}>()

const VIEW_W = 800
const VIEW_H = 190
const PAD_X = 24
const PAD_TOP = 18
const PAD_BOTTOM = 12
const PLOT_H = VIEW_H - PAD_TOP - PAD_BOTTOM
const gradientId = 'overview-freq-area'

const hoveredIndex = ref<number | null>(null)
const hoverSvgX = ref<number | null>(null)
const chartWrapRef = ref<HTMLElement | null>(null)

function clearHover() {
  hoveredIndex.value = null
  hoverSvgX.value = null
}

function handlePointerMove(event: PointerEvent) {
  const el = chartWrapRef.value
  if (!el || !points.value.length) return
  const rect = el.getBoundingClientRect()
  if (!rect.width) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  const svgX = Math.min(VIEW_W - PAD_X, Math.max(PAD_X, ratio * VIEW_W))
  hoverSvgX.value = svgX
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < points.value.length; i++) {
    const d = Math.abs(points.value[i].x - svgX)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  hoveredIndex.value = best
}

const points = computed(() => {
  const list = props.bars
  const max = Math.max(...list.map(b => b.count), 1)
  const spanW = VIEW_W - PAD_X * 2
  return list.map((bar, idx) => {
    const x = list.length === 1 ? VIEW_W / 2 : PAD_X + (idx / (list.length - 1)) * spanW
    const y = PAD_TOP + (1 - bar.count / max) * PLOT_H
    return { x, y, bar }
  })
})

function parseMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(n => Number.parseInt(n, 10))
  if (Number.isNaN(h)) return 0
  return h * 60 + (Number.isNaN(m) ? 0 : m)
}

function formatMinutes(totalMin: number) {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMin)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const activeHover = computed(() => {
  const list = points.value
  if (!list.length) return null

  if (hoverSvgX.value !== null && list.length > 1) {
    const x = hoverSvgX.value
    const spanW = VIEW_W - PAD_X * 2
    const t = Math.min(1, Math.max(0, (x - PAD_X) / spanW))
    const f = t * (list.length - 1)
    const i0 = Math.floor(f)
    const i1 = Math.min(list.length - 1, i0 + 1)
    const localT = f - i0
    const p0 = list[i0]
    const p1 = list[i1]
    const y = p0.y + (p1.y - p0.y) * localT
    const count = p0.bar.count + (p1.bar.count - p0.bar.count) * localT
    const m0 = parseMinutes(p0.bar.time)
    const m1 = parseMinutes(p1.bar.time)
    const minute = m0 + (m1 - m0) * localT
    const bucketMin = Math.max(1, m1 - m0 || 120)
    return {
      x,
      y,
      timeLabel: formatMinutes(minute),
      bucketCount: Math.round(count),
      ratePerMin: (count / bucketMin).toFixed(2)
    }
  }

  if (hoveredIndex.value !== null && list[hoveredIndex.value]) {
    const pt = list[hoveredIndex.value]
    return {
      x: pt.x,
      y: pt.y,
      timeLabel: pt.bar.time,
      bucketCount: pt.bar.count,
      ratePerMin: (pt.bar.count / 120).toFixed(2)
    }
  }

  return null
})

watch(() => activeHover.value?.timeLabel ?? null, time => {
  emit('hover-time', time)
})

const xTicks = computed(() => points.value.map(pt => ({ x: pt.x, label: pt.bar.time })))

function buildSmoothPath(pts: Array<{ x: number; y: number }>) {
  if (!pts.length) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]
    const p1 = pts[i + 1]
    const cx = (p0.x + p1.x) / 2
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`
  }
  return d
}

const activeSegments = computed(() => {
  const pts = points.value
  const runs: Array<typeof pts> = []
  let current: typeof pts = []
  for (const pt of pts) {
    if (pt.bar.count > 0) {
      current.push(pt)
    } else if (current.length) {
      runs.push(current)
      current = []
    }
  }
  if (current.length) runs.push(current)
  const base = PAD_TOP + PLOT_H
  return runs.map(run => {
    const line = buildSmoothPath(run)
    const area = run.length > 1 ? `${line} L ${run.at(-1)!.x} ${base} L ${run[0].x} ${base} Z` : ''
    return { line, area }
  })
})

const quietSegments = computed(() => {
  const pts = points.value
  const segs: Array<{ line: string }> = []
  for (let i = 0; i < pts.length - 1; i++) {
    if (pts[i].bar.count === 0 || pts[i + 1].bar.count === 0) {
      segs.push({ line: buildSmoothPath([pts[i], pts[i + 1]]) })
    }
  }
  return segs
})
</script>

<style scoped>
.line-chart-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
}

.chart-readout-bar {
  min-height: 30px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding-left: var(--md-space-2);
}

.line-readout {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--md-space-2);
  padding: 4px var(--md-space-3);
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
  white-space: nowrap;
}

.readout-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.readout-item.primary {
  color: var(--md-sys-color-on-surface);
}

.readout-item.primary .readout-icon {
  color: var(--app-accent);
}

.readout-icon {
  font-size: 14px;
  opacity: 0.85;
}

.readout-sep {
  color: var(--app-text-muted);
  opacity: 0.6;
}

.line-chart {
  width: 100%;
  height: 190px;
  display: block;
  overflow: visible;
}

.grid-line {
  stroke: var(--app-card-outline);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  vector-effect: non-scaling-stroke;
}

.trend-line {
  stroke: var(--app-chart-accent);
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.quiet-line {
  stroke: var(--md-sys-color-outline-variant);
  stroke-width: 1.5;
  stroke-dasharray: 4 4;
  stroke-linecap: round;
  opacity: 0.72;
  vector-effect: non-scaling-stroke;
}

.hover-guide {
  stroke: var(--md-sys-color-outline-variant);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  vector-effect: non-scaling-stroke;
}

.node-dot {
  fill: var(--app-chart-accent);
  stroke: var(--app-card);
  stroke-width: 2;
  cursor: pointer;
  vector-effect: non-scaling-stroke;
  transition: r var(--md-sys-motion-duration-short2) var(--app-ease-out);
}

.node-dot.peak {
  fill: var(--app-accent);
}

.node-dot.quiet {
  fill: var(--md-sys-color-surface-container-highest);
  stroke: var(--md-sys-color-outline-variant);
}

.node-dot.hover-ring {
  fill: var(--app-accent);
  stroke: var(--app-card);
  stroke-width: 2.5;
  pointer-events: none;
}

.node-dot:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: 2px;
}

.x-axis {
  position: relative;
  height: 18px;
}

.x-label {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  color: var(--app-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
