<template>
  <HubFilterChips
    group-id="installed-status"
    label="已安装筛选"
    :items="filterChips"
    :model-value="installedFilter"
    :summary="summary"
    @update:model-value="emit('update:installedFilter', $event as InstalledFilter)"
  />

  <p v-if="loadError" class="list-note">{{ loadError }}</p>

  <motion.div
    :key="`plugins-installed-${installedFilter}`"
    class="hub-list-stage"
    :initial="{ opacity: 0, y: 4 }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="EASE_SWAP"
  >
    <template v-if="sections.length">
      <div v-for="section in sections" :key="section.key" class="list-group">
        <h3 class="list-label">
          <span v-if="section.dotTone" class="status-dot" :class="section.dotTone" aria-hidden="true" />
          {{ section.label }}<span class="mono">{{ section.items.length }}</span>
        </h3>
        <ul class="rows">
          <li
            v-for="item in section.items"
            :key="item.plugin.id"
            :class="{ selected: selectedPluginId === item.plugin.id && detailOpen }"
          >
            <div class="plugin-row">
              <button
                type="button"
                class="row-main"
                :class="{ selected: selectedPluginId === item.plugin.id && detailOpen }"
                @click="emit('openDetail', item.plugin)"
              >
                <span class="row-icon" :class="rowIconTone(item)" aria-hidden="true">
                  <MdIcon :name="rowIconName(item)" />
                </span>

                <span class="row-identity">
                  <span class="row-title-line">
                    <strong>{{ item.plugin.name }}</strong>
                    <span v-if="item.plugin.hasUpdate" class="meta-chip mono update">
                      v{{ item.plugin.version }} → {{ item.plugin.latestVersion }}
                    </span>
                    <span v-else class="row-version mono">v{{ item.plugin.version }}</span>
                    <span v-if="item.plugin.category" class="meta-chip category">{{ item.plugin.category }}</span>
                  </span>
                  <small class="row-desc" :class="{ 'is-error': item.kind === 'error' }">
                    {{ item.kind === 'error' ? item.reason : (item.plugin.description || item.reason || '') }}
                  </small>
                  <span class="row-meta-line">
                    <PluginScopeLine :plugin="item.entry" />
                    <span v-if="repoOf(item.plugin, item.entry)" class="row-meta-item row-meta-repo mono" :title="repoOf(item.plugin, item.entry)">
                      <span class="row-meta-sep" aria-hidden="true">·</span>
                      <GitHubIcon class="col-icon repo-svg" />
                      <span class="row-repo-text">{{ repoOf(item.plugin, item.entry) }}</span>
                    </span>
                    <span v-if="item.entry?.release.downloadCount" class="row-meta-item row-meta-stat mono">
                      <span class="row-meta-sep" aria-hidden="true">·</span>
                      <MdIcon name="download" class="col-icon" />{{ formatDownloads(item.entry.release.downloadCount) }}
                    </span>
                    <span v-else-if="item.entry?.release.publishedAt" class="row-meta-item row-meta-stat mono">
                      <span class="row-meta-sep" aria-hidden="true">·</span>
                      {{ formatDate(item.entry.release.publishedAt) }}
                    </span>
                  </span>
                </span>
              </button>

              <div class="row-actions">
                <button
                  v-if="item.plugin.hasUpdate && item.entry && canInstallPlugin(item.entry)"
                  type="button"
                  class="md-button tonal compact row-update-btn"
                  :disabled="updateBusy"
                  :aria-label="`更新 ${item.plugin.name} 到 v${item.plugin.latestVersion}`"
                  :title="`更新到 v${item.plugin.latestVersion}`"
                  @click.stop="emit('prepareUpdate', item.entry)"
                >
                  <MdIcon name="arrow_upward" />
                  <span>{{ preparingPluginId === item.entry.id ? '准备中' : '更新' }}</span>
                </button>
                <button
                  type="button"
                  class="row-config-btn"
                  :aria-label="`配置 ${item.plugin.name}`"
                  title="配置"
                  @click.stop="emit('openConfig', item.plugin)"
                >
                  <MdIcon name="settings" />
                </button>
                <el-switch
                  class="row-switch"
                  :model-value="item.plugin.status === 'enabled'"
                  :disabled="isToggleLocked(item.plugin)"
                  :aria-label="`${item.plugin.status === 'enabled' ? '停用' : '启用'} ${item.plugin.name}`"
                  @change="(value: string | number | boolean) => emit('toggle', item.plugin, Boolean(value))"
                />
              </div>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <div v-else class="list-empty">
      <MdIcon name="extension" />
      <strong>{{ keyword ? '没有匹配的插件' : installedFilter !== 'all' ? '当前筛选下没有插件' : '还没有安装插件' }}</strong>
      <button v-if="installedFilter !== 'all' && !keyword" type="button" class="md-button outlined compact" @click="emit('update:installedFilter', 'all')">查看全部</button>
      <button v-else-if="!keyword" type="button" class="md-button filled compact" @click="emit('goMarket')">去发现插件</button>
    </div>
  </motion.div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'
import type { MarketplacePlugin } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import HubFilterChips, { type HubFilterChip } from '../../../components/hub/HubFilterChips.vue'
import MdIcon from '../../../components/MdIcon.vue'
import { EASE_SWAP } from '../../../features/motionPresets'
import type { Plugin } from '../../../features/plugins/types'
import { repoOf, type AttentionPluginItem, type InstalledFilter, type InstalledPluginEntry } from '../pluginHubTypes'
import PluginScopeLine from './PluginScopeLine.vue'

interface SectionRow extends InstalledPluginEntry {
  kind?: 'error' | 'update'
  reason?: string
}

const props = defineProps<{
  filterChips: HubFilterChip[]
  installedFilter: InstalledFilter
  summary: string
  loadError: string
  keyword: string
  errorList: AttentionPluginItem[]
  updateList: AttentionPluginItem[]
  regularList: InstalledPluginEntry[]
  hasAttention: boolean
  selectedPluginId: string
  detailOpen: boolean
  updateBusy: boolean
  preparingPluginId: string
  canInstallPlugin: (entry: MarketplacePlugin) => boolean
  isToggleLocked: (plugin: Plugin) => boolean
  formatDownloads: (count: number | null) => string
  formatDate: (date: string | null) => string
}>()

const emit = defineEmits<{
  'update:installedFilter': [value: InstalledFilter]
  openDetail: [plugin: Plugin]
  openConfig: [plugin: Plugin]
  prepareUpdate: [entry: MarketplacePlugin]
  toggle: [plugin: Plugin, enabled: boolean]
  goMarket: []
}>()

const sections = computed(() => {
  const out: Array<{ key: string; label: string; dotTone?: 'error' | 'primary'; items: SectionRow[] }> = []
  if (props.errorList.length) {
    out.push({ key: 'error', label: '异常', dotTone: 'error', items: props.errorList })
  }
  if (props.updateList.length) {
    out.push({ key: 'update', label: '可更新', dotTone: 'primary', items: props.updateList })
  }
  if (props.regularList.length) {
    out.push({
      key: 'regular',
      label: props.hasAttention ? '其他插件' : '全部插件',
      items: props.regularList
    })
  }
  return out
})

function rowIconTone(item: SectionRow) {
  if (item.kind === 'error') return 'error'
  if (item.kind === 'update') return 'update'
  return item.plugin.status === 'enabled' ? 'regular' : 'muted'
}

function rowIconName(item: SectionRow) {
  if (item.kind === 'error') return 'error'
  if (item.kind === 'update') return 'extension'
  return item.plugin.status === 'enabled' ? 'extension' : 'pause'
}
</script>

<style scoped src="../PluginsHub.css"></style>
