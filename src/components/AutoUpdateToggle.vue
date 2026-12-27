<template>
  <div v-if="autoUpdate.available || checkable" class="auto-update" :class="{ 'is-compact': compact }">
    <div v-if="autoUpdate.available" class="auto-update-row">
      <span class="auto-update-badge" aria-hidden="true">
        <MdIcon name="calendar_today" />
      </span>
      <span class="auto-update-text">
        <strong>每日自动更新</strong>
        <small>
          <template v-if="compact">每天 {{ autoUpdate.time }}<template v-if="excludedCount"> · 排除 {{ excludedCount }} 个</template></template>
          <template v-else>每天 {{ autoUpdate.time }} 更新已安装的{{ noun }}<template v-if="excludedCount">，{{ excludedCount }} 个除外</template></template> ·
          <router-link :to="{ path: '/config', query: { group: 'auto_update' } }">更多设置</router-link>
        </small>
      </span>
      <el-switch
        :model-value="autoUpdate.enabled[kind]"
        :loading="autoUpdate.saving"
        :aria-label="`每日自动更新${noun}`"
        @change="(value: string | number | boolean) => setAutoUpdateEnabled(kind, Boolean(value))"
      />
    </div>

    <!-- Manual check: the result of the last one, and a button for another -->
    <div v-if="checkable" class="auto-update-row check-row" aria-live="polite">
      <span class="auto-update-badge" :class="statusTone" aria-hidden="true">
        <MdIcon :name="statusIcon" :class="{ spinning: checking }" />
      </span>
      <span class="auto-update-text">
        <strong>{{ statusText }}</strong>
        <small v-if="checkedText">{{ checkedText }}</small>
      </span>
      <ul v-if="updateItems?.length && !checking" class="update-item-list" aria-label="可单独更新项">
        <li v-for="item in updateItems" :key="item.id" class="update-item-row">
          <span class="update-item-text">
            <strong>{{ item.name }}</strong>
            <small class="mono">
              <template v-if="item.version">v{{ item.version }} → </template>v{{ item.latestVersion }}
            </small>
          </span>
          <button
            type="button"
            class="md-button tonal compact update-item-btn"
            :disabled="item.disabled || updating"
            :aria-busy="item.busy"
            :aria-label="`更新 ${item.name} 到 v${item.latestVersion}`"
            @click="emit('updateItem', item.id)"
          >
            {{ item.busy ? '准备中' : '更新' }}
          </button>
        </li>
      </ul>
      <span class="check-actions">
        <button
          type="button"
          class="md-button outlined compact"
          :aria-busy="checking"
          :disabled="checking || updating"
          @click="emit('check')"
        >
          <MdIcon name="refresh" :class="{ spinning: checking }" />{{ checking ? '检查中' : '检查更新' }}
        </button>
        <button
          v-if="showUpdateAll"
          type="button"
          class="md-button filled compact"
          :aria-busy="updating"
          :disabled="updating"
          @click="emit('updateAll')"
        >
          <MdIcon :name="updating ? 'refresh' : 'download'" :class="{ spinning: updating }" />{{ updating ? '更新中' : '全部更新' }}
        </button>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MdIcon from './MdIcon.vue'
import { autoUpdate, loadAutoUpdate, setAutoUpdateEnabled, type AutoUpdateKind } from '../features/autoUpdate'

/**
 * Shortcut for one host auto-update switch on the plugins / adapters page. It edits the same core config key as the
 * 配置中心, so the two never disagree; the schedule, restart policy and major-version rule stay in the 配置中心.
 */
export interface AutoUpdateItem {
  id: string
  name: string
  version?: string
  latestVersion: string
  busy?: boolean
  disabled?: boolean
}

const props = defineProps<{
  kind: AutoUpdateKind
  noun: string
  /** Installed items with a newer version; the check row shows only when this is given */
  updateCount?: number
  /** Optional list of updatable items for updating a single item directly */
  updateItems?: AutoUpdateItem[]
  checking?: boolean
  /** 全部更新 is running */
  updating?: boolean
  /** Vertical compact mode for side-stack cards */
  compact?: boolean
}>()

const emit = defineEmits<{ check: []; updateAll: []; updateItem: [id: string] }>()

const showUpdateAll = computed(() => {
  if (!props.updateCount || props.checking) return false
  // When per-item update rows are shown for a single item, avoid duplicating the button as "全部更新".
  if (props.updateItems?.length === 1) return false
  return true
})

const checkable = computed(() => typeof props.updateCount === 'number')
const statusIcon = computed(() => props.checking ? 'refresh' : props.updateCount ? 'arrow_upward' : 'check_circle')
const statusTone = computed(() => props.checking ? 'muted' : props.updateCount ? 'accent' : 'ok')
const statusText = computed(() => {
  if (props.checking) return '正在检查更新…'
  if (props.updating) return `正在更新 ${props.updateCount} 个${props.noun}…`
  return props.updateCount ? `${props.updateCount} 个${props.noun}可更新` : `${props.noun}都是最新版本`
})

// When the list last finished loading or checking; relative text refreshes each half minute
const checkedAt = ref<number | null>(props.checking ? null : Date.now())
const now = ref(Date.now())
watch(() => props.checking, (checking, was) => {
  if (was && !checking) checkedAt.value = Date.now()
})
const checkedText = computed(() => {
  if (props.checking || checkedAt.value === null) return ''
  const minutes = Math.floor((now.value - checkedAt.value) / 60000)
  if (minutes < 1) return '刚刚检查过'
  if (minutes < 60) return `${minutes} 分钟前检查`
  return `${Math.floor(minutes / 60)} 小时前检查`
})
let timer: number | undefined
onMounted(() => { timer = window.setInterval(() => { now.value = Date.now() }, 30000) })
onBeforeUnmount(() => window.clearInterval(timer))

const excludedCount = computed(() => autoUpdate.enabled[props.kind] ? autoUpdate.excluded[props.kind].length : 0)

// Fresh on every visit: the 配置中心 may have changed the settings meanwhile
onMounted(() => loadAutoUpdate(true))
</script>

<style scoped>
.auto-update {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0 0 var(--md-space-4);
}

.auto-update-row {
  display: flex;
  align-items: center;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-4);
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--app-inset);
}

.auto-update-row:first-child {
  border-top-left-radius: var(--md-sys-shape-corner-large);
  border-top-right-radius: var(--md-sys-shape-corner-large);
}

.auto-update-row:last-child {
  border-bottom-left-radius: var(--md-sys-shape-corner-large);
  border-bottom-right-radius: var(--md-sys-shape-corner-large);
}

.auto-update-badge {
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container-high);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 17px;
}

.auto-update-badge.accent {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.auto-update-badge.ok {
  background: var(--md-sys-color-success-container);
  color: var(--md-sys-color-on-success-container);
}

.check-actions {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--md-space-2);
}

.check-actions .md-icon {
  font-size: 16px;
}

.auto-update-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.auto-update-text strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
}

.auto-update-text small {
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.auto-update-text a {
  color: var(--md-sys-color-on-surface-variant);
  text-decoration: underline;
  text-decoration-color: var(--md-sys-color-outline-variant);
  text-underline-offset: 2px;
}

.auto-update-text a:hover {
  color: var(--md-sys-color-on-surface);
  text-decoration-color: var(--md-sys-color-on-surface);
}

.update-item-list {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.update-item-row {
  display: flex;
  align-items: center;
  gap: var(--md-space-2);
  padding: 6px 6px 6px var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--app-inset);
}

.update-item-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.update-item-text strong {
  overflow: hidden;
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.update-item-text small {
  overflow: hidden;
  color: var(--app-text-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.update-item-btn {
  flex: 0 0 auto;
  height: 28px;
  padding: 0 var(--md-space-3);
  font: var(--md-sys-typescale-label-medium);
}

.check-actions > .md-button.outlined {
  background: transparent;
  box-shadow: none;
}

.check-actions > .md-button.filled {
  box-shadow: none;
}

.auto-update.is-compact {
  margin: calc(var(--md-space-3) * -1) calc(var(--md-space-4) * -1);
  gap: 0;
}

.auto-update.is-compact .auto-update-row {
  padding: var(--md-space-3) var(--md-space-4);
  border-radius: 0;
  background: transparent;
}

.auto-update.is-compact .auto-update-row + .auto-update-row {
  border-top: 1px solid var(--app-card-outline);
}

.auto-update.is-compact .auto-update-badge {
  width: 28px;
  height: 28px;
  font-size: 15px;
}

.auto-update.is-compact .auto-update-text strong {
  font: var(--md-sys-typescale-label-large);
  font-weight: 600;
}

.auto-update.is-compact .auto-update-text small {
  font-size: 12px;
  line-height: 1.4;
}

.auto-update.is-compact .check-row {
  flex-wrap: wrap;
  row-gap: var(--md-space-3);
}

.auto-update.is-compact .check-actions {
  width: 100%;
  justify-content: stretch;
  margin-top: 0;
}

.auto-update.is-compact .check-actions > .md-button {
  flex: 1 1 0;
  height: 32px;
  justify-content: center;
  border-radius: var(--md-sys-shape-corner-full);
  font: var(--md-sys-typescale-label-medium);
  font-weight: 500;
}
</style>
