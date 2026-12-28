<template>
  <el-dialog
    :model-value="visible"
    class="hub-detail-dialog"
    :width="detailKind === 'installed' && installedPlugin && detailMode === 'config' ? 'min(980px, 94vw)' : 'min(560px, 92vw)'"
    align-center
    :show-close="false"
    append-to-body
    @update:model-value="emit('update:visible', Boolean($event))"
  >
    <div ref="shell" v-swap="swapKey" class="dialog-shell">
      <header class="dialog-header">
        <div v-if="detailKind === 'installed' && installedPlugin" class="dialog-head-info">
          <span
            class="dialog-head-icon"
            :class="installedPlugin.status === 'error' ? 'error' : installedPlugin.hasUpdate ? 'update' : installedPlugin.status === 'enabled' ? 'regular' : 'muted'"
            aria-hidden="true"
          >
            <MdIcon :name="installedPlugin.status === 'error' ? 'error' : installedPlugin.hasUpdate ? 'arrow_upward' : installedPlugin.status === 'enabled' ? 'extension' : 'pause'" />
          </span>
          <div class="dialog-head-text">
            <div class="dialog-head-title-row">
              <h2>{{ installedPlugin.name }}</h2>
              <span class="dialog-ver-chip mono">v{{ installedPlugin.version }}</span>
              <span
                class="dialog-status-chip"
                :class="installedPlugin.status === 'enabled' ? 'success' : installedPlugin.status === 'error' ? 'error' : 'neutral'"
              >
                {{ statusText(installedPlugin.status) }}
              </span>
            </div>
            <p>{{ installedPlugin.author }}<span class="sep">·</span>{{ installedPlugin.category }}</p>
          </div>
        </div>
        <div v-else-if="marketPlugin" class="dialog-head-info">
          <span class="dialog-head-icon regular" aria-hidden="true"><MdIcon name="extension" /></span>
          <div class="dialog-head-text">
            <div class="dialog-head-title-row">
              <h2>{{ marketPlugin.name }}</h2>
            </div>
            <p>{{ entryOrigin }}</p>
          </div>
        </div>
        <span v-else></span>

        <div class="dialog-head-actions">
          <el-switch
            v-if="detailKind === 'installed' && installedPlugin"
            :model-value="installedPlugin.status === 'enabled'"
            :disabled="isToggleLocked(installedPlugin) || Boolean(preparingPluginId)"
            :aria-label="installedPlugin.status === 'enabled' ? '停用插件' : '启用插件'"
            :before-change="() => configEditor?.canToggle(installedPlugin!.status !== 'enabled') ?? true"
            @change="(value: string | number | boolean) => emit('toggle', installedPlugin!, Boolean(value))"
          />
          <div v-if="detailKind === 'installed' && installedPlugin" class="dialog-mode-tabs" role="tablist" aria-label="切换视图">
            <button
              type="button"
              role="tab"
              class="dialog-mode-tab"
              :class="{ active: detailMode === 'config' }"
              :aria-selected="detailMode === 'config'"
              @click="emit('update:detailMode', 'config')"
            >配置</button>
            <button
              type="button"
              role="tab"
              class="dialog-mode-tab"
              :class="{ active: detailMode === 'detail' }"
              :aria-selected="detailMode === 'detail'"
              @click="emit('update:detailMode', 'detail')"
            >详情</button>
          </div>
          <button type="button" class="drawer-close-btn" aria-label="关闭详情" @click="emit('update:visible', false)">
            <MdIcon name="close" />
          </button>
        </div>
      </header>

      <template v-if="detailKind === 'installed' && installedPlugin">
        <div v-if="detailMode === 'config'" class="dialog-config-body" aria-label="插件配置">
          <InlinePluginConfig
            ref="configEditor"
            :key="installedPlugin.id"
            :plugin-id="installedPlugin.id"
            :plugin-name="installedPlugin.name"
            :plugin-version="installedPlugin.version"
            :pages-enabled="visible && installedPlugin.status === 'enabled'"
          >
            <template v-if="actions.length" #side-actions>
              <div class="inline-plugin-actions">
                <p class="inline-plugin-actions-label">快捷操作</p>
                <button
                  v-for="action in actions"
                  :key="action.id"
                  type="button"
                  class="md-button tonal compact"
                  :disabled="(Boolean(runningActionId) && runningActionId !== action.id) || Boolean(hostOperation)"
                  :aria-busy="runningActionId === action.id"
                  :title="action.description || undefined"
                  @click="emit('executeAction', installedPlugin, action)"
                >
                  {{ runningActionId === action.id ? '执行中…' : action.label }}
                </button>
              </div>
            </template>
          </InlinePluginConfig>
        </div>
        <div v-else class="dialog-single-body">
          <InstalledDetail
            :plugin="installedPlugin"
            :market-plugin="installedMarketPlugin"
            :published-at="installedMarketPlugin ? formatDate(installedMarketPlugin.release.publishedAt) : ''"
            :compatibility="installedMarketPlugin ? formatCompatibility(installedMarketPlugin) : '—'"
            :status-text="statusText"
            :toggle-locked="isToggleLocked(installedPlugin)"
            :actions="actions"
            :actions-loading="actionsLoading"
            :actions-error="actionsError"
            :running-action-id="runningActionId"
            :host-operation="preparingPluginId ? 'update' : hostOperation"
            :can-update="Boolean(installedMarketPlugin && canInstallPlugin(installedMarketPlugin))"
            @open-config="emit('update:detailMode', 'config')"
            @retry="emit('retry', $event)"
            @action="(plugin, action) => emit('executeAction', plugin, action)"
            @update="emit('update', $event)"
            @delete="emit('delete', $event)"
          />
        </div>
      </template>
      <div v-else-if="marketPlugin" class="dialog-single-body">
        <MarketDetail
          :plugin="marketPlugin"
          :authors="formatAuthors(marketPlugin)"
          :category="categoryLabel(marketPlugin.category)"
          :published-at="formatDate(marketPlugin.release.publishedAt)"
          :compatibility="formatCompatibility(marketPlugin)"
          :healthy="isHealthy(marketPlugin)"
          :health-label="healthLabel(marketPlugin.health.status)"
          :installable="canInstallPlugin(marketPlugin)"
          :install-label="installButtonLabel(marketPlugin)"
          :preparing="Boolean(preparingPluginId)"
          :origin="entryOrigin"
          @install="emit('install', $event)"
        />
      </div>
      <div v-if="!hasContent" class="list-empty">
        <MdIcon name="extension" />
        <strong>{{ emptyText }}</strong>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDetailTransition } from '../../../components/hub/useDetailTransition'
import type { MarketplacePlugin, PluginActionDefinition } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { vSwap } from '../../../features/motion'
import type { Plugin, PluginStatus } from '../../../features/plugins/types'
import InlinePluginConfig from './InlinePluginConfig.vue'
import InstalledDetail from './InstalledDetail.vue'
import MarketDetail from './MarketDetail.vue'

const props = defineProps<{
  visible: boolean
  detailKind: 'installed' | 'market'
  detailMode: 'config' | 'detail'
  swapKey: string
  installedPlugin: Plugin | null
  installedMarketPlugin: MarketplacePlugin | null
  marketPlugin: MarketplacePlugin | null
  entryOrigin: string
  hasContent: boolean
  emptyText: string
  statusText: (status: PluginStatus) => string
  isToggleLocked: (plugin: Plugin) => boolean
  actions: PluginActionDefinition[]
  actionsLoading: boolean
  actionsError: string
  runningActionId: string
  hostOperation: string
  preparingPluginId: string
  canInstallPlugin: (plugin: MarketplacePlugin) => boolean
  installButtonLabel: (plugin: MarketplacePlugin) => string
  isHealthy: (plugin: MarketplacePlugin) => boolean
  healthLabel: (status: MarketplacePlugin['health']['status']) => string
  categoryLabel: (category: string) => string
  formatAuthors: (plugin: MarketplacePlugin) => string
  formatDate: (date: string | null) => string
  formatCompatibility: (plugin: MarketplacePlugin) => string
}>()

useDetailTransition(props)
const configEditor = useTemplateRef<InstanceType<typeof InlinePluginConfig>>('configEditor')

const emit = defineEmits<{
  'update:visible': [value: boolean]
  'update:detailMode': [value: 'config' | 'detail']
  executeAction: [plugin: Plugin, action: PluginActionDefinition]
  toggle: [plugin: Plugin, enabled: boolean]
  retry: [plugin: Plugin]
  update: [plugin: Plugin]
  delete: [plugin: Plugin]
  install: [plugin: MarketplacePlugin]
}>()
</script>
