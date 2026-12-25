<template>
  <LayoutGroup id="overview-source-rail">
    <nav v-if="adapters.length" class="source-rail" aria-label="按适配器或群组筛选">
      <button
        type="button"
        class="source-btn source-all-btn"
        :class="{ selected: activeSource === 'all' }"
        @click="emit('select-all')"
      >
        <motion.span
          v-if="activeSource === 'all'"
          layout-id="source-active-pill"
          class="source-active-bg"
          :transition="SPRING_PILL"
          aria-hidden="true"
        />
        <span class="source-btn-inner">
          <MdIcon name="deployed_code" class="source-icon" />
          <span class="source-label">全部实例</span>
          <span class="source-count mono">{{ allRangeTotal }}</span>
        </span>
      </button>

      <div class="rail-divider" aria-hidden="true"></div>

      <div class="source-tree">
        <div v-for="adapter in adapters" :key="adapter.id" class="source-group">
          <div class="source-row" :class="{ offline: !adapter.loaded }">
            <button
              v-if="hasChildren(adapter.id)"
              type="button"
              class="source-chevron-btn"
              :aria-expanded="isExpanded(adapter.id)"
              :aria-label="`${isExpanded(adapter.id) ? '收起' : '展开'} ${adapter.name} 群组`"
              @click.stop="emit('toggle-expand', adapter.id)"
            >
              <motion.span
                class="source-chevron-wrap"
                :animate="{ rotate: isExpanded(adapter.id) ? 0 : -90 }"
                :transition="SPRING_FOLD"
              >
                <MdIcon name="expand_more" class="source-chevron" />
              </motion.span>
            </button>
            <span v-else class="source-chevron-spacer" aria-hidden="true"></span>

            <button
              type="button"
              class="source-btn"
              :class="{ selected: activeSource === adapter.id && !activeGroupId }"
              @click="emit('select-adapter', adapter.id)"
            >
              <motion.span
                v-if="activeSource === adapter.id && !activeGroupId"
                layout-id="source-active-pill"
                class="source-active-bg"
                :transition="SPRING_PILL"
                aria-hidden="true"
              />
              <span class="source-btn-inner">
                <MdIcon :name="platformIcon(adapter.platform)" class="source-icon" />
                <span class="source-label">{{ adapter.name }}</span>
                <span v-if="showCounts" class="source-count mono">{{ adapterTotals[adapter.id] ?? 0 }}</span>
                <span v-else class="status-dot" :class="adapterTone(adapter)" :title="adapterStatusLabel(adapter)" aria-hidden="true"></span>
              </span>
            </button>

            <button
              type="button"
              class="rail-toggle-btn"
              :class="adapter.loaded ? 'danger' : 'accent'"
              :disabled="busyId === adapter.id"
              :aria-busy="busyId === adapter.id"
              :title="adapter.loaded ? `停止 ${adapter.name}` : `启动 ${adapter.name}`"
              @click.stop="emit('toggle-adapter', adapter)"
            >
              {{ adapter.loaded ? '停止' : '启动' }}
            </button>
          </div>

          <AnimatePresence :initial="false">
            <motion.div
              v-if="hasChildren(adapter.id) && isExpanded(adapter.id)"
              :key="`branch-${adapter.id}`"
              class="branch-collapse"
              :initial="{ height: 0, opacity: 0 }"
              :animate="{ height: 'auto', opacity: 1 }"
              :exit="{ height: 0, opacity: 0 }"
              :transition="SPRING_FOLD"
            >
              <div class="group-branch">
                <div class="rail-instance" :class="{ offline: !adapter.loaded }">
                  <img
                    v-if="showImage(accountFor(adapter.id)?.avatar)"
                    :src="accountFor(adapter.id)!.avatar!"
                    :alt="accountFor(adapter.id)?.name || adapter.name"
                    class="instance-avatar"
                    @error="markFailed(accountFor(adapter.id)!.avatar!)"
                  />
                  <span
                    v-else-if="accountFor(adapter.id)"
                    class="instance-avatar instance-avatar-fallback"
                    aria-hidden="true"
                  >
                    {{ initialOf(accountFor(adapter.id)?.name || adapter.name) }}
                  </span>
                  <span v-else class="status-dot" :class="adapterTone(adapter)" aria-hidden="true"></span>
                  <div class="rail-instance-text">
                    <strong>{{ accountFor(adapter.id)?.name || adapter.name }}</strong>
                    <span>{{ accountFor(adapter.id)?.tag || adapterStatusLabel(adapter) }}</span>
                  </div>
                  <span class="instance-state" :class="adapterTone(adapter)">
                    <span class="status-dot" :class="adapterTone(adapter)" aria-hidden="true"></span>
                    <span>{{ adapterStatusLabel(adapter) }}</span>
                  </span>
                </div>

                <div v-if="groupsFor(adapter.id).length" class="group-list">
                  <button
                    v-for="group in groupsFor(adapter.id)"
                    :key="group.id"
                    type="button"
                    class="group-btn"
                    :class="{ selected: activeSource === adapter.id && activeGroupId === group.id, offline: !adapter.loaded }"
                    @click="emit('select-group', adapter.id, group.id)"
                  >
                    <motion.span
                      v-if="activeSource === adapter.id && activeGroupId === group.id"
                      layout-id="source-active-pill"
                      class="source-active-bg"
                      :transition="SPRING_PILL"
                      aria-hidden="true"
                    />
                    <span class="source-btn-inner">
                      <img
                        v-if="showImage(group.avatar)"
                        :src="group.avatar!"
                        :alt="group.name"
                        class="group-avatar"
                        @error="markFailed(group.avatar!)"
                      />
                      <span v-else class="group-avatar group-avatar-fallback" aria-hidden="true">
                        <MdIcon v-if="group.type === 'direct'" name="person" class="group-avatar-icon" />
                        <template v-else>{{ initialOf(group.name) }}</template>
                      </span>
                      <span class="source-label">{{ group.name }}</span>
                      <span class="source-count mono">{{ groupTotalFor(adapter.id, group) }}</span>
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </nav>
  </LayoutGroup>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { AnimatePresence, LayoutGroup, motion } from 'motion-v'
import type { AdapterStatus } from '../../../../api'
import MdIcon from '../../../../components/MdIcon.vue'
import { adapterStatusLabel, adapterTone } from '../../Overview'
import { SPRING_FOLD, SPRING_PILL } from '../../motionPresets'

export interface RailAccountItem {
  name: string
  tag: string
  avatar?: string | null
}

export interface RailGroupItem {
  id: string
  name: string
  type?: string
  avatar?: string | null
  total?: number
}

const props = defineProps<{
  adapters: AdapterStatus[]
  activeSource: 'all' | string
  activeGroupId: string | null
  expandedAdapters: string[]
  allRangeTotal: number
  adapterTotals: Record<string, number>
  groupTotals: Record<string, number>
  accountsByAdapter: Record<string, RailAccountItem | null>
  groupsByAdapter: Record<string, RailGroupItem[]>
  showCounts: boolean
  busyId?: string
}>()

const emit = defineEmits<{
  'select-all': []
  'select-adapter': [adapterId: string]
  'select-group': [adapterId: string, groupId: string]
  'toggle-expand': [adapterId: string]
  'toggle-adapter': [adapter: AdapterStatus]
}>()

const failedImages = reactive(new Set<string>())

function accountFor(adapterId: string) {
  return props.accountsByAdapter[adapterId] ?? null
}

function groupsFor(adapterId: string) {
  return props.groupsByAdapter[adapterId] ?? []
}

function groupTotalFor(adapterId: string, group: RailGroupItem) {
  return props.groupTotals[`${adapterId}\0${group.id}`] ?? group.total ?? 0
}

function hasChildren(adapterId: string) {
  return Boolean(accountFor(adapterId) || groupsFor(adapterId).length)
}

function isExpanded(adapterId: string) {
  return props.expandedAdapters.includes(adapterId)
}

function showImage(url?: string | null) {
  return Boolean(url && !failedImages.has(url))
}

function markFailed(url: string) {
  failedImages.add(url)
}

function initialOf(name: string) {
  const trimmed = name.trim()
  return trimmed ? trimmed.slice(0, 1).toUpperCase() : '?'
}

function platformIcon(platform: string) {
  const key = platform.toLowerCase()
  if (key.includes('qq') || key.includes('milky')) return 'platform_qq'
  if (key.includes('telegram') || key.includes('tg')) return 'platform_telegram'
  if (key.includes('discord')) return 'platform_discord'
  return 'deployed_code'
}
</script>

<style scoped>
.source-rail {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  padding: var(--md-space-3);
  border-right: 1px solid var(--app-card-outline);
  background: var(--md-sys-color-surface-container-low);
}

.rail-divider {
  height: 1px;
  margin: var(--md-space-1) var(--md-space-2);
  background: var(--app-card-outline);
}

.source-tree {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
}

.source-group {
  display: flex;
  flex-direction: column;
}

.source-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--md-space-1);
}

.source-row.offline .source-btn,
.rail-instance.offline,
.group-btn.offline {
  opacity: 0.62;
}

.source-chevron-btn {
  width: 22px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--app-text-muted);
  cursor: pointer;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .source-chevron-btn:hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.source-chevron-wrap {
  display: grid;
  place-items: center;
}

.source-chevron {
  font-size: 16px;
}

.source-chevron-spacer {
  width: 22px;
}

.source-btn,
.group-btn {
  position: relative;
  min-width: 0;
  display: flex;
  align-items: center;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-body-small);
  text-align: left;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

.source-btn {
  height: 36px;
  padding: 0 var(--md-space-2);
}

.source-all-btn {
  padding: 0 var(--md-space-3);
}

.group-btn {
  height: 34px;
  padding: 0 var(--md-space-2);
}

@media (hover: hover) and (pointer: fine) {
  .source-btn:not(.selected):hover,
  .group-btn:not(.selected):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.source-btn.selected,
.group-btn.selected {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.source-active-bg {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.source-btn-inner {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.source-icon {
  font-size: 16px;
  opacity: 0.85;
}

.source-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-count {
  color: inherit;
  opacity: 0.72;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

/* Collapsible branch container animated by motion-v */
.branch-collapse {
  overflow: hidden;
}

.group-branch {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  margin: var(--md-space-1) 0 var(--md-space-2) 11px;
  padding-left: var(--md-space-3);
  border-left: 1px solid var(--app-card-outline);
}

.rail-instance {
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  padding: 6px var(--md-space-2);
  border: 1px solid var(--app-card-outline);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-card);
}

.instance-avatar {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  border-radius: var(--md-sys-shape-corner-full);
  object-fit: cover;
}

.instance-avatar-fallback {
  display: inline-grid;
  place-items: center;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font: var(--md-sys-typescale-label-small);
  font-weight: 600;
  user-select: none;
}

.rail-instance-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.rail-instance-text strong {
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-instance-text span {
  overflow: hidden;
  color: var(--app-text-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-state {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px var(--md-space-2);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-inset);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  white-space: nowrap;
}

.instance-state .status-dot {
  width: 6px;
  height: 6px;
}

.instance-state.success {
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
}

.instance-state.error {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}

.group-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

/* Arc UI quiet secondary action button for adapter start/stop */
.rail-toggle-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--app-card);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard),
    border-radius var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized),
    transform var(--app-motion-press) var(--app-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .rail-toggle-btn.danger:hover:not(:disabled) {
    border-color: var(--md-sys-color-error);
    background: var(--md-sys-color-error-container);
    color: var(--md-sys-color-on-error-container);
  }

  .rail-toggle-btn.accent:hover:not(:disabled) {
    border-color: var(--app-accent);
    background: var(--md-sys-color-tertiary-container);
    color: var(--md-sys-color-on-tertiary-container);
  }
}

.rail-toggle-btn:active:not(:disabled) {
  transform: scale(0.95);
  border-radius: var(--md-sys-shape-corner-small);
}

.rail-toggle-btn:disabled {
  opacity: 0.5;
  cursor: wait;
}

.group-avatar {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: var(--md-sys-shape-corner-full);
  object-fit: cover;
}

.group-avatar-fallback {
  display: inline-grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-highest);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 11px;
  font-weight: 600;
  user-select: none;
}

.group-avatar-icon {
  font-size: 13px;
}

@media (max-width: 760px) {
  .source-rail {
    border-right: 0;
    border-bottom: 1px solid var(--app-card-outline);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rail-toggle-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
