<template>
  <article v-if="plugin" class="detail">
    <header class="detail-head">
      <div class="detail-title">
        <h2>{{ plugin.name }}</h2>
        <p>{{ plugin.author }}<span class="sep">·</span>{{ plugin.category }}</p>
      </div>
    </header>

    <p class="detail-desc">{{ plugin.description }}</p>

    <!-- Updates remain available when the old plugin is disabled or fails to load. -->
    <div v-if="plugin.status === 'error'" class="notice">
      <MdIcon :name="needsHostUpdate ? 'arrow_upward' : 'error'" :class="['notice-icon', needsHostUpdate ? 'accent' : 'error']" />
      <div>
        <strong>{{ needsHostUpdate ? '请更新 ShiroBot' : '插件出错' }}</strong>
        <span>{{ plugin.errorMessage || '加载失败。替换插件文件后，可以在这里重试加载。' }}</span>
      </div>
      <button
        v-if="needsHostUpdate"
        type="button"
        class="md-button filled compact"
        @click="openHostUpdate"
      >去更新</button>
      <button
        v-else
        type="button"
        class="md-button tonal compact"
        :disabled="toggleLocked"
        @click="emit('retry', plugin)"
      >重试加载</button>
    </div>
    <div v-if="plugin.hasUpdate" class="notice">
      <MdIcon name="arrow_upward" class="notice-icon accent" />
      <div>
        <strong>可更新到 v{{ plugin.latestVersion }}</strong>
        <span>当前 v{{ plugin.version }}</span>
      </div>
      <button
        type="button"
        class="md-button compact filled"
        :disabled="!canUpdate || (Boolean(hostOperation) && hostOperation !== 'update') || Boolean(runningActionId)"
        :aria-busy="hostOperation === 'update'"
        @click="emit('update', plugin)"
      >更新</button>
    </div>

    <MarketFacts
      :plugin="marketPlugin"
      :plugin-id="plugin.id"
      :repository="plugin.repo"
      :published-at="publishedAt"
      :compatibility="compatibility"
      :version="plugin.version"
      :status="statusText(plugin.status)"
      :priority="plugin.priority"
      :permissions="plugin.permissions"
    />

    <AutoUpdateItemSwitch
      kind="plugins"
      :id="plugin.id"
      :disabled="!plugin.repo"
      :hint="plugin.repo ? undefined : '没有声明 GitHub 仓库，无法自动更新'"
    />

    <section v-if="actionsLoading || actionsError || extraActions.length" class="actions">
      <h3>插件操作</h3>
      <p v-if="actionsError" class="muted">{{ actionsError }}</p>
      <p v-else-if="actionsLoading" class="muted">加载中…</p>
      <button
        v-for="action in extraActions"
        v-else
        :key="action.id"
        type="button"
        class="action-row"
        :disabled="(Boolean(runningActionId) && runningActionId !== action.id) || Boolean(hostOperation)"
        :aria-busy="runningActionId === action.id"
        @click="emit('action', plugin, action)"
      >
        <span>
          <strong>{{ action.label }}</strong>
          <small>{{ action.description }}</small>
        </span>
      </button>
    </section>

    <footer class="detail-foot button-group">
      <button type="button" class="md-button tonal" :disabled="Boolean(hostOperation)" @click="emit('openConfig', plugin)">
        <MdIcon name="settings" />配置
      </button>
      <button
        type="button"
        class="md-button tonal danger"
        :disabled="(Boolean(hostOperation) && hostOperation !== 'delete') || Boolean(runningActionId)"
        :aria-busy="hostOperation === 'delete'"
        @click="emit('delete', plugin)"
      >
        <MdIcon name="delete" />卸载
      </button>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { routerKey } from 'vue-router'
import MdIcon from '../../../components/MdIcon.vue'
import MarketFacts from './MarketFacts.vue'
import AutoUpdateItemSwitch from '../../../components/AutoUpdateItemSwitch.vue'
import type { MarketplacePlugin, PluginActionDefinition } from '../../../api'
import type { Plugin, PluginStatus } from '../../../features/plugins/types'

// The pane already offers update / uninstall; hide backend actions that duplicate them.
const HOST_ACTION_IDS = new Set(['update', 'uninstall', 'delete', 'remove'])

const props = defineProps<{
  plugin: Plugin | null
  marketPlugin: MarketplacePlugin | null
  publishedAt: string
  compatibility: string
  statusText: (status: PluginStatus) => string
  toggleLocked: boolean
  actions: PluginActionDefinition[]
  actionsLoading: boolean
  actionsError: string
  runningActionId: string
  hostOperation: string
  canUpdate: boolean
}>()

const emit = defineEmits<{
  openConfig: [plugin: Plugin]
  retry: [plugin: Plugin]
  action: [plugin: Plugin, action: PluginActionDefinition]
  update: [plugin: Plugin]
  delete: [plugin: Plugin]
}>()

const router = inject(routerKey, null)
const extraActions = computed(() => props.actions.filter(action => !HOST_ACTION_IDS.has(action.id.toLowerCase())))
const needsHostUpdate = computed(() => {
  const message = props.plugin?.errorMessage ?? ''
  if (!message) return false
  if (message.includes('请更新 ShiroBot')) return true
  if (/需要\s+shirobot\.(?:sdk|model\.[a-z0-9._-]+)\s*>=\s*\S+/i.test(message)) return true
  const conflict = /Shared assembly conflict for ShiroBot\.(?:SDK|Model\.[A-Za-z0-9._-]+):[^,]*Version=(\d+\.\d+\.\d+\.\d+)[^,]*,\s*but[^,]*Version=(\d+\.\d+\.\d+\.\d+)/i.exec(message)
  if (conflict) {
    const loaded = conflict[1]!.split('.').map(Number)
    const requested = conflict[2]!.split('.').map(Number)
    if (loaded[0] === requested[0]) {
      for (let i = 1; i < 4; i++) {
        if ((loaded[i] ?? 0) !== (requested[i] ?? 0)) return (loaded[i] ?? 0) < (requested[i] ?? 0)
      }
    }
  }
  return false
})

function openHostUpdate() {
  void router?.push('/about')
}
</script>

<style scoped src="./detail.css"></style>
