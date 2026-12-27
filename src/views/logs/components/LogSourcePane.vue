<template>
  <div class="source-pane" role="navigation" aria-label="日志来源筛选">
    <template v-for="group in displayGroups" :key="group.kind">
      <p v-if="group.label" class="source-group">{{ group.label }}</p>
      <button
        v-for="source in group.items"
        :key="source.key"
        type="button"
        class="source-item"
        :class="{ selected: modelValue === source.key }"
        :title="source.description ? `${source.label} · ${source.description}` : source.label"
        :aria-current="modelValue === source.key ? 'true' : undefined"
        @click="emit('update:modelValue', source.key)"
      >
        <motion.span
          class="source-active-bg"
          :variants="PILL_FADE_VARIANTS"
          :initial="false"
          :animate="modelValue === source.key ? 'selected' : 'idle'"
          aria-hidden="true"
        />
        <span class="source-inner">
          <MdIcon :name="iconForGroup(group.kind)" class="source-icon" />
          <span class="source-label">{{ source.label }}</span>
          <span class="source-meta">
            <span
              v-if="source.errors"
              class="status-dot error"
              :title="`${source.errors} 条未查看的错误`"
              aria-hidden="true"
            />
            <span class="source-count mono">{{ source.count }}</span>
          </span>
        </span>
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import { PILL_FADE_VARIANTS } from '../../../features/motionPresets'
import type { LogRailGroup, LogRailSource } from './LogSourceRail.vue'

const props = defineProps<{
  allSources: LogRailSource
  groups: LogRailGroup[]
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const displayGroups = computed(() => [
  { kind: 'all', label: '', items: [props.allSources] },
  ...props.groups
])

function iconForGroup(kind: string) {
  if (kind === 'all') return 'description'
  if (kind === 'login') return 'shield'
  if (kind === 'adapter') return 'deployed_code'
  if (kind === 'plugin') return 'extension'
  return 'terminal'
}
</script>

<style scoped>
.source-pane {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--md-space-2) var(--md-space-3) var(--md-space-3);
}

.source-group {
  margin: 10px var(--md-space-3) 2px;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
}

.source-item {
  position: relative;
  isolation: isolate;
  width: 100%;
  height: 32px;
  display: flex;
  align-items: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  text-align: left;
  transition:
    color var(--md-sys-motion-duration-short3) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

/* M3 hover state layer at 0.5 * 8% = 4% so paper-ink hover never mimics selected pill */
.source-item::before {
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

.source-item:active {
  transform: scale(0.985);
}

.source-item:active::before {
  opacity: 1;
}

.source-item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

@media (hover: hover) and (pointer: fine) {
  .source-item:hover::before {
    opacity: 0.5;
  }

  .source-item:not(.selected):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.source-item.selected {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.source-active-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  transform-origin: center;
  pointer-events: none;
}

.source-inner {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.source-icon {
  flex: 0 0 auto;
  font-size: 17px;
  opacity: 0.82;
}

.source-item.selected .source-icon {
  opacity: 1;
}

.source-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font: var(--md-sys-typescale-label-large);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-meta {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.source-count {
  color: inherit;
  opacity: 0.72;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .source-item:active {
    transform: none;
  }
}
</style>
