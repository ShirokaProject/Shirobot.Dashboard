<template>
  <section v-if="facts.length || memory" class="surface-card runtime-card" :class="{ 'is-compact': compact }" aria-label="运行环境">
    <div v-if="compact" class="runtime-head-compact">
      <span class="section-icon" aria-hidden="true"><MdIcon name="computer" /></span>
      <h3>运行环境</h3>
    </div>

    <div class="runtime-body">
      <dl class="runtime-facts">
        <div
          v-for="fact in facts"
          :key="fact.key"
          class="runtime-item"
          :class="{ 'is-wide': fact.key === 'os' }"
          :title="`${fact.label}：${fact.value}`"
        >
          <dt>
            <MdIcon :name="fact.icon" class="runtime-icon" />
            <span>{{ fact.label }}</span>
          </dt>
          <dd :class="{ mono: fact.mono }">{{ fact.value }}</dd>
        </div>
      </dl>

      <div v-if="memory" class="runtime-memory">
        <div class="memory-progress-head">
          <span class="memory-label">
            <MdIcon name="memory" class="runtime-icon" />
            <span>内存占用</span>
          </span>
          <strong class="memory-value mono">{{ memory.total }}</strong>
          <span v-if="memory.heap" class="memory-sub mono">GC {{ memory.heap }}</span>
        </div>
        <div
          v-if="memory.heap"
          class="memory-meter"
          role="progressbar"
          :aria-valuenow="Math.round(memory.heapRatio * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`GC 堆 ${memory.heap}，占总内存 ${Math.round(memory.heapRatio * 100)}%`"
        >
          <span :style="{ transform: `translateX(${(memory.heapRatio - 1) * 100}%)` }"></span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { HostUpdateCheck } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import type { RuntimeIcon } from '../Overview'

export interface RuntimeFactItem {
  key: string
  icon: RuntimeIcon
  label: string
  value: string
  mono?: boolean
}

export interface MemorySummary {
  total: string
  heap: string | null
  heapRatio: number
}

defineProps<{
  facts: RuntimeFactItem[]
  memory: MemorySummary | null
  hostUpdate?: HostUpdateCheck | null
  checkingUpdate?: boolean
  compact?: boolean
}>()

defineEmits<{
  'check-update': []
}>()
</script>

<style scoped>
.runtime-card {
  display: flex;
  flex-direction: column;
}

.runtime-head-compact {
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  padding: var(--md-space-3) var(--md-space-4);
  min-height: 48px;
  border-bottom: 1px solid var(--app-card-outline);
}

.runtime-head-compact h3 {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 15px;
  font-weight: 600;
}

.runtime-body {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 196px;
  align-items: center;
  gap: var(--md-space-4);
  padding: var(--md-space-3) var(--md-space-6);
}

.runtime-card.is-compact .runtime-body {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--md-space-4);
  padding: var(--md-space-4);
}

.runtime-facts {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  gap: var(--md-space-2) var(--md-space-3);
  margin: 0;
}

.runtime-card.is-compact .runtime-facts {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-flow: dense;
  gap: var(--md-space-3) var(--md-space-4);
}

.runtime-card.is-compact .runtime-item.is-wide {
  grid-column: 1 / -1;
}

.runtime-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.runtime-item dt {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  white-space: nowrap;
}

.runtime-icon {
  font-size: 14px;
  opacity: 0.78;
}

.runtime-item dd {
  margin: 0;
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-body-small);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.runtime-item dd.mono {
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.runtime-memory {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
  padding-left: var(--md-space-4);
  border-left: 1px solid var(--app-card-outline);
}

.runtime-card.is-compact .runtime-memory {
  padding: var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
}

.memory-progress-head {
  display: flex;
  align-items: baseline;
  gap: var(--md-space-2);
}

.memory-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
}

.memory-value {
  margin-left: auto;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-large);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.memory-sub {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.memory-meter {
  height: 6px;
  overflow: hidden;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-highest);
}

.memory-meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--app-accent);
  transition: transform var(--app-motion-travel) var(--app-ease-out);
}

@media (max-width: 959px) {
  .runtime-body {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--md-space-3);
  }

  .runtime-memory {
    padding-left: 0;
    border-left: 0;
    padding-top: var(--md-space-2);
    border-top: 1px solid var(--app-card-outline);
  }
}

@media (prefers-reduced-motion: reduce) {
  .memory-meter span {
    transition: none;
  }
}
</style>
