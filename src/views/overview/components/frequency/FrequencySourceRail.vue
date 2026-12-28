<template>
  <nav v-if="adapters.length" class="source-rail" aria-label="按适配器或群组筛选">
    <button
      type="button"
      class="source-btn source-all-btn"
      :class="{ selected: activeSource === 'all' }"
      @click="emit('select-all')"
    >
      <motion.span
        class="source-active-bg"
        :variants="PILL_FADE_VARIANTS"
        :initial="false"
        :animate="activeSource === 'all' ? 'selected' : 'idle'"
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
          <div class="source-row" :class="{ offline: !adapter.loaded, 'no-trailing': hasChildren(adapter.id) }">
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
                :initial="false"
                :animate="{ rotate: isExpanded(adapter.id) ? 0 : -90 }"
                :transition="FOLD_CHEVRON_TRANSITION"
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
                class="source-active-bg"
                :variants="PILL_FADE_VARIANTS"
                :initial="false"
                :animate="activeSource === adapter.id && !activeGroupId ? 'selected' : 'idle'"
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
              v-if="!hasChildren(adapter.id)"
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

          <motion.div
            v-if="hasChildren(adapter.id)"
            class="branch-collapse"
            :inert="!isExpanded(adapter.id) || undefined"
            :aria-hidden="!isExpanded(adapter.id) || undefined"
            :initial="false"
            :variants="FOLD_VARIANTS"
            :animate="isExpanded(adapter.id) ? 'open' : 'collapsed'"
          >
            <div class="group-branch">
              <div class="rail-instance" :class="{ offline: !adapter.loaded }">
                <span class="instance-avatar-wrap" aria-hidden="true">
                  <img
                    v-if="accountAvatar(adapter.id)"
                    :src="accountAvatar(adapter.id)!"
                    :alt="accountFor(adapter.id)?.name || adapter.name"
                    referrerpolicy="no-referrer"
                    class="instance-avatar"
                    @error="markFailed(accountAvatar(adapter.id)!)"
                  />
                  <span
                    v-else-if="accountFor(adapter.id)"
                    class="instance-avatar instance-avatar-fallback"
                  >
                    {{ initialOf(accountFor(adapter.id)?.name || adapter.name) }}
                  </span>
                  <span
                    v-else
                    class="instance-avatar instance-avatar-icon"
                  >
                    <MdIcon :name="platformIcon(adapter.platform)" />
                  </span>
                  <span class="instance-status-dot" :class="adapterTone(adapter)"></span>
                </span>
                <div class="rail-instance-text">
                  <strong>{{ accountFor(adapter.id)?.name || adapter.name }}</strong>
                  <span>{{ adapterStatusLabel(adapter) }} · {{ accountFor(adapter.id)?.tag || adapter.platform || adapter.id }}</span>
                </div>
                <button
                  type="button"
                  class="rail-toggle-btn"
                  :class="adapter.loaded ? 'danger' : 'accent'"
                  :disabled="busyId === adapter.id"
                  :aria-busy="busyId === adapter.id"
                  :title="adapter.loaded ? `停止实例 ${accountFor(adapter.id)?.name || adapter.name}` : `启动实例 ${accountFor(adapter.id)?.name || adapter.name}`"
                  @click.stop="emit('toggle-adapter', adapter)"
                >
                  {{ adapter.loaded ? '停止' : '启动' }}
                </button>
              </div>

              <div v-if="groupsFor(adapter.id).length" class="group-list">
                <button
                  v-for="group in visibleGroups(adapter.id)"
                  :key="group.id"
                  type="button"
                  class="group-btn"
                  :class="{ selected: activeSource === adapter.id && activeGroupId === group.id, offline: !adapter.loaded }"
                  @click="emit('select-group', adapter.id, group.id)"
                >
                  <motion.span
                    class="source-active-bg"
                    :variants="PILL_FADE_VARIANTS"
                    :initial="false"
                    :animate="activeSource === adapter.id && activeGroupId === group.id ? 'selected' : 'idle'"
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
                <button
                  v-if="groupsFor(adapter.id).length > groupLimit"
                  type="button"
                  class="more-groups"
                  :aria-expanded="showAll.has(adapter.id)"
                  @click="toggleGroups(adapter.id)"
                >
                  {{ showAll.has(adapter.id) ? '收起' : '查看其余 ' + (groupsFor(adapter.id).length - groupLimit) + ' 个会话' }}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </nav>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import { motion } from 'motion-v'
import type { AdapterStatus } from '../../../../api'
import MdIcon from '../../../../components/MdIcon.vue'
import { adapterStatusLabel, adapterTone } from '../../Overview'
import { FOLD_CHEVRON_TRANSITION, FOLD_VARIANTS, PILL_FADE_VARIANTS } from '../../motionPresets'

export interface RailAccountItem {
  name: string
  tag: string
  fallbackAvatar?: string | null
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

function accountAvatar(adapterId: string) {
  const account = accountFor(adapterId)
  return [account?.avatar, account?.fallbackAvatar].find(url => showImage(url))
}

const groupLimit = 5
const showAll = reactive(new Set<string>())
const rankedGroups = computed(() => Object.fromEntries(
  Object.entries(props.groupsByAdapter).map(([id, groups]) => [
    id, [...groups].sort((a, b) => groupTotalFor(id, b) - groupTotalFor(id, a))
  ])
))

function toggleGroups(id: string) {
  if (showAll.has(id)) showAll.delete(id)
  else showAll.add(id)
}

function visibleGroups(id: string) {
  const groups = groupsFor(id)
  return showAll.has(id) ? groups : groups.slice(0, groupLimit)
}

function groupsFor(adapterId: string): RailGroupItem[] {
  return rankedGroups.value[adapterId] ?? []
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

.more-groups {
  padding: 6px 10px;
  background: transparent;
  border: 0;
  border-radius: 16px;
  color: var(--md-sys-color-primary);
  font: var(--md-sys-typescale-label-medium);
  text-align: left;
  cursor: pointer;
}

.more-groups:hover {
  background: var(--md-sys-color-surface-container-highest);
}

/* The conversation list must not determine the height of the message chart. */
@media (min-width: 761px) {
  .source-tree {
    flex: 1 1 0;
    min-height: 0;
    contain: size;
    overflow-y: auto;
    scrollbar-width: thin;
  }
}

.source-group {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.source-row {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
}

.source-row.no-trailing {
  grid-template-columns: 24px minmax(0, 1fr);
}

.source-row.offline .source-btn,
.group-btn.offline {
  opacity: 0.62;
}

.rail-instance.offline .instance-avatar,
.rail-instance.offline .rail-instance-text {
  opacity: 0.72;
}

.source-chevron-btn {
  width: 24px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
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
  width: 24px;
}

.source-btn,
.group-btn {
  position: relative;
  isolation: isolate;
  min-width: 0;
  display: flex;
  align-items: center;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  cursor: pointer;
  font: var(--md-sys-typescale-label-large);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  transition:
    color var(--md-sys-motion-duration-short3) var(--app-ease-out),
    transform var(--app-motion-press) var(--app-ease-out);
}

/* M3 state layer kept lighter on hover (0.5 * 8% = 4%) so hovering never mimics the solid selected pill */
.source-btn::before,
.group-btn::before {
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

.source-btn {
  min-height: 40px;
  padding: 0 var(--md-space-3);
}

.source-all-btn {
  padding: 0 var(--md-space-3);
}

.group-btn {
  min-height: 36px;
  padding: 0 var(--md-space-2) 0 var(--md-space-2);
  font: var(--md-sys-typescale-body-small);
  font-weight: 500;
}

@media (hover: hover) and (pointer: fine) {
  .source-btn:hover::before,
  .group-btn:hover::before {
    opacity: 0.5;
  }

  .source-btn:not(.selected):hover,
  .group-btn:not(.selected):hover {
    color: var(--md-sys-color-on-surface);
  }
}

.source-btn:focus-visible,
.group-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: -2px;
}

.source-btn:focus-visible::before,
.group-btn:focus-visible::before {
  opacity: 0.7;
}

.source-btn:active,
.group-btn:active {
  transform: scale(0.985);
}

.source-btn:active::before,
.group-btn:active::before {
  opacity: 1;
}

.source-btn.selected,
.group-btn.selected {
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

.source-btn-inner {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
}

.source-icon {
  font-size: 18px;
  opacity: 0.88;
}

.source-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-count {
  flex: 0 0 auto;
  min-width: 22px;
  text-align: right;
  color: inherit;
  opacity: 0.72;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* Collapsible branch container animated by motion-v FOLD_VARIANTS */
.branch-collapse {
  overflow: hidden;
}

.group-branch {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-1);
  margin: var(--md-space-1) 0 var(--md-space-2) 12px;
  padding-left: var(--md-space-3);
  border-left: 1px solid var(--app-card-outline);
}

.rail-instance {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--app-card);
  box-shadow: none;
}

.instance-avatar-wrap {
  position: relative;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
}

.instance-avatar {
  width: 32px;
  height: 32px;
  display: block;
  border-radius: var(--md-sys-shape-corner-full);
  object-fit: cover;
}

.instance-status-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--app-card);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline);
}

.instance-status-dot.success {
  background: var(--md-sys-color-success);
}

.instance-status-dot.error {
  background: var(--md-sys-color-error);
}

.instance-avatar-fallback,
.instance-avatar-icon {
  display: inline-grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-highest);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
  user-select: none;
}

.instance-avatar-icon .md-icon {
  font-size: 17px;
}

.rail-instance-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  line-height: 1.3;
}

.rail-instance-text strong {
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-instance-text span {
  overflow: hidden;
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.instance-state {
  flex: 0 0 auto;
  height: 22px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-highest);
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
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
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

/* Material 3 flat outlined action button for adapter start/stop */
.rail-toggle-btn {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  box-shadow: none;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-small);
  font-size: 12px;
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
  width: 24px;
  height: 24px;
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
