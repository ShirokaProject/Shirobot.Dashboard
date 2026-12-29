<template>
  <div v-if="max > 0" class="log-timeline" :class="{ dragging }"
    role="slider" aria-label="按位置浏览日志" aria-orientation="vertical"
    :aria-valuenow="Math.round(progress * 100)" :aria-valuetext="label" tabindex="0"
    @pointerdown.prevent="start" @pointermove="move" @lostpointercapture="finish"
    @keydown="key" @wheel.prevent="wheel">
    <span class="timeline-thumb" :style="{ height: size + 'px', top: top + 'px' }" />
    <span v-if="dragging" class="timeline-tip" :style="{ top: (top + size / 2) + 'px' }">
      <strong>{{ label }}</strong>
      <span>{{ index + 1 }} / {{ logs.length }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RuntimeLog } from '../../../features/logs/types'

const props = defineProps<{
  logs: RuntimeLog[]
  height: number
  max: number
  offset: number
  index: number
}>()
const emit = defineEmits<{ seek: [ratio: number]; release: [ratio: number] }>()
const dragging = ref(false)
const ratio = ref(0)
const progress = computed(() => dragging.value ? ratio.value : Math.max(0, Math.min(1, props.offset / props.max)))
const size = computed(() => Math.min(props.height, Math.max(38, props.height ** 2 / (props.height + props.max))))
const travel = computed(() => props.height - size.value)
const top = computed(() => travel.value * progress.value)
const index = computed(() => progress.value === 1 ? props.logs.length - 1 : progress.value === 0 ? 0 : props.index)
const label = computed(() => props.logs[index.value]?.time ?? '')
let grip = 0
function start(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  const rail = event.currentTarget as HTMLElement
  const y = event.clientY - rail.getBoundingClientRect().top - top.value
  grip = y >= 0 && y <= size.value ? y : size.value / 2
  rail.setPointerCapture(event.pointerId)
  dragging.value = true
  move(event)
}
function move(event: PointerEvent) {
  if (!dragging.value || !event.isPrimary) return
  const y = event.clientY - (event.currentTarget as HTMLElement).getBoundingClientRect().top - grip
  ratio.value = Math.max(0, Math.min(1, y / Math.max(1, travel.value)))
  emit('seek', ratio.value)
}
function finish() {
  if (!dragging.value) return
  dragging.value = false
  // Keep the row shown in the preview when measured heights changed mid-drag.
  if (ratio.value === 0 || ratio.value === 1) emit('release', ratio.value)
}
function key(event: KeyboardEvent) {
  const delta: Record<string, number> = { ArrowUp: -32, ArrowDown: 32, PageUp: -props.height,
    PageDown: props.height, Home: -props.max, End: props.max }
  const step = delta[event.key]
  if (step === undefined) return
  event.preventDefault()
  emit('release', Math.max(0, Math.min(1, (props.offset + step) / props.max)))
}
function wheel(event: WheelEvent) {
  if (!dragging.value) emit('release', (props.offset + event.deltaY) / props.max)
}
</script>

<style scoped>
.log-timeline {
  position: absolute;
  inset: 0 0 auto auto;
  height: v-bind("height + 'px'");
  width: 14px;
  z-index: 2;
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.timeline-thumb {
  position: absolute;
  right: 2px;
  width: 6px;
  border-radius: 99px;
  background: var(--app-terminal-scrollbar);
  transition: width 120ms, background 120ms;
}

.log-timeline:is(:hover, .dragging, :focus-visible) .timeline-thumb {
  width: 9px;
  background: var(--app-terminal-muted);
}

.timeline-tip {
  position: absolute;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 11px;
  border-radius: 10px;
  transform: translateY(-50%);
  pointer-events: none;
  white-space: nowrap;
  background: var(--app-terminal-text);
  color: var(--app-terminal-bg);
  font: 12px/16px var(--font-mono);
  box-shadow: var(--md-sys-elevation-soft);
}

.timeline-tip span {
  font-size: 11px;
  opacity: 0.75;
}
</style>
