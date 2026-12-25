<template>
  <aside class="compact-rail" aria-label="日志快捷导航">
    <button
      type="button"
      class="compact-btn expand"
      title="展开侧栏 (Ctrl+B)"
      aria-label="展开侧栏"
      @click="emit('expand')"
    >
      <MdIcon name="arrow_back" class="expand-icon" />
    </button>

    <span class="compact-sep" aria-hidden="true" />

    <LayoutGroup id="logs-compact-sources">
      <div class="compact-group" role="list" aria-label="日志来源">
        <button
          v-for="item in flatSources"
          :key="item.key"
          type="button"
          class="compact-btn"
          :class="{ active: activeSource === item.key }"
          :title="`${item.label} (${item.count})`"
          :aria-label="`${item.label} (${item.count})`"
          :aria-current="activeSource === item.key ? 'true' : undefined"
          @click="emit('selectSource', item.key)"
        >
          <motion.span
            v-if="activeSource === item.key"
            layout-id="logs-compact-source-thumb"
            class="compact-thumb"
            :transition="SPRING_PILL"
            aria-hidden="true"
          />
          <span class="compact-icon-inner">
            <MdIcon :name="item.icon" />
          </span>
          <span v-if="item.errors" class="compact-dot error" aria-hidden="true" />
        </button>
      </div>
    </LayoutGroup>

    <span class="compact-sep" aria-hidden="true" />

    <button
      type="button"
      class="compact-btn"
      :title="`日志浏览器 logs/ (${runCount} 个文件)`"
      aria-label="展开日志浏览器"
      @click="emit('expand')"
    >
      <MdIcon name="folder" />
    </button>

    <button
      type="button"
      class="compact-btn"
      title="级别筛选与时间范围"
      aria-label="展开级别与时间"
      @click="emit('expand')"
    >
      <MdIcon name="calendar_today" />
    </button>

    <span class="compact-sep" aria-hidden="true" />

    <button
      type="button"
      class="compact-btn"
      :class="{ active: showLogIds }"
      :aria-pressed="showLogIds"
      :title="showLogIds ? '隐藏群与用户 ID' : '显示群与用户 ID'"
      aria-label="切换显示 ID"
      @click="emit('toggleIds')"
    >
      <span class="compact-id mono">ID</span>
    </button>

    <button
      type="button"
      class="compact-btn"
      :title="terminalTheme === 'dark' ? '切换为亮色终端' : '切换为深黑终端'"
      aria-label="切换终端配色"
      @click="emit('toggleTheme')"
    >
      <span class="compact-id">{{ terminalTheme === 'dark' ? '深' : '亮' }}</span>
    </button>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { LayoutGroup, motion } from 'motion-v'
import MdIcon from '../../../components/MdIcon.vue'
import type { LogTerminalTheme } from '../../../features/dashboardPrefs'
import { SPRING_PILL } from '../../../features/motionPresets'
import type { LogRailGroup, LogRailSource } from './LogSourceRail.vue'

const props = defineProps<{
  allSources: LogRailSource
  groups: LogRailGroup[]
  activeSource: string
  runCount: number
  showLogIds: boolean
  terminalTheme: LogTerminalTheme
}>()

const emit = defineEmits<{
  selectSource: [key: string]
  expand: []
  toggleIds: []
  toggleTheme: []
}>()

function iconForKind(kind: string) {
  if (kind === 'all') return 'description'
  if (kind === 'login') return 'shield'
  if (kind === 'adapter') return 'deployed_code'
  if (kind === 'plugin') return 'extension'
  return 'computer'
}

const flatSources = computed(() => [
  { ...props.allSources, icon: iconForKind('all') },
  ...props.groups.flatMap(group =>
    group.items.map(item => ({ ...item, icon: iconForKind(group.kind) }))
  )
])
</script>

<style scoped>
.compact-rail {
  width: 52px;
  min-height: 0;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: var(--md-space-2) 6px;
  overflow-y: auto;
  scrollbar-width: none;
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-large-increased);
  background: var(--app-card);
  box-shadow: var(--app-card-shadow);
  align-self: start;
}

.compact-rail::-webkit-scrollbar {
  display: none;
}

:global(:root[data-color='chrome']:not([data-mode='dark'])) .compact-rail {
  border-color: transparent;
}

.compact-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.compact-sep {
  width: 22px;
  height: 1px;
  flex: 0 0 auto;
  margin: 4px 0;
  background: var(--app-card-outline);
}

.compact-btn {
  position: relative;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 18px;
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short2) var(--app-ease-out),
    color var(--md-sys-motion-duration-short2) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

.compact-btn:active {
  transform: scale(0.94);
}

.compact-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

@media (hover: hover) and (pointer: fine) {
  .compact-btn:not(.active):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.compact-btn.active {
  color: var(--md-sys-color-on-secondary-container);
}

.compact-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.compact-icon-inner {
  position: relative;
  z-index: 1;
  display: inline-flex;
}

.expand-icon {
  transform: rotate(180deg);
}

.compact-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-error);
}

.compact-id {
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

@media (max-width: 960px) {
  .compact-rail {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .compact-btn:active {
    transform: none;
  }
}
</style>
