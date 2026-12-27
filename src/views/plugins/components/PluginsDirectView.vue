<template>
  <header class="direct-head">
    <div class="direct-head-text">
      <strong>单个插件仓库</strong>
      <small>不经过目录，按 Shirobot Release 规则直接识别 GitHub / Gitea / 自建仓库</small>
    </div>
    <div class="direct-head-actions">
      <button
        v-if="customSourcesEnabled"
        type="button"
        class="md-button outlined compact"
        @click="emit('addRepo')"
      >
        <MdIcon name="add" /><span>添加仓库</span>
      </button>
      <button
        type="button"
        class="md-button outlined icon-only compact"
        aria-label="重新识别全部仓库"
        title="重新识别全部仓库"
        @click="emit('refresh')"
      >
        <MdIcon name="refresh" />
      </button>
    </div>
  </header>

  <TransitionGroup v-if="directList.length" tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
    <li
      v-for="entry in directList"
      :key="entry.repo.id"
      :class="{ selected: selectedRepo === entry.plugin.repository && detailOpen }"
    >
      <div class="plugin-row">
        <button
          type="button"
          class="row-main direct-row-main"
          :class="{ selected: selectedRepo === entry.plugin.repository && detailOpen }"
          @click="emit('openDetail', entry.plugin)"
        >
          <span class="avatar host" aria-hidden="true">
            <GitHubIcon v-if="entry.repo.host === 'github'" />
            <SiteIcon v-else :domain="entry.repo.domain" />
          </span>
          <span class="row-identity">
            <span class="row-title-line">
              <strong>{{ entry.plugin.name }}</strong>
              <span v-if="entry.plugin.release.version" class="meta-chip version mono">v{{ entry.plugin.release.version }}</span>
            </span>
            <small class="row-desc mono">{{ entry.repo.owner }}/{{ entry.repo.repo }} · {{ repoHostLabel(entry.repo) }}</small>
            <PluginScopeLine :plugin="entry.plugin" />
          </span>
          <span class="row-status" :class="directTone(entry)">
            <span class="status-dot" :class="directTone(entry)" aria-hidden="true"></span>
            {{ directStatus(entry) }}
          </span>
        </button>
        <div class="row-actions">
          <button
            type="button"
            class="row-remove-btn"
            :aria-label="`移除 ${entry.repo.repo}`"
            title="移除"
            @click.stop="emit('removeDirect', entry.repo.id)"
          >
            <MdIcon name="close" />
          </button>
        </div>
      </div>
    </li>
  </TransitionGroup>
  <div v-else class="list-empty">
    <MdIcon name="code" />
    <strong>{{ keyword ? '没有匹配的仓库' : '还没有直接添加的仓库' }}</strong>
    <button v-if="!keyword && customSourcesEnabled" type="button" class="md-button outlined compact" @click="emit('addRepo')">
      <MdIcon name="add" />添加仓库
    </button>
  </div>
</template>

<script setup lang="ts">
import type { MarketplacePlugin } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import MdIcon from '../../../components/MdIcon.vue'
import SiteIcon from '../../../components/SiteIcon.vue'
import { rowEnter, rowLeave } from '../../../features/motion'
import { repoHostLabel } from '../../../features/plugins/catalogSources'
import type { DirectEntry } from '../../pluginMarket/PluginMarket'
import PluginScopeLine from './PluginScopeLine.vue'

const props = defineProps<{
  directList: DirectEntry[]
  selectedRepo: string
  detailOpen: boolean
  customSourcesEnabled: boolean
  keyword: string
  isHealthy: (plugin: MarketplacePlugin) => boolean
  healthLabel: (status: MarketplacePlugin['health']['status']) => string
}>()

const emit = defineEmits<{
  addRepo: []
  refresh: []
  openDetail: [plugin: MarketplacePlugin]
  removeDirect: [id: string]
}>()

function directTone(entry: DirectEntry) {
  if (entry.loading) return 'neutral'
  if (entry.plugin.installed) return 'primary'
  return props.isHealthy(entry.plugin) ? 'success' : entry.plugin.health.status === 'error' ? 'error' : 'warning'
}

function directStatus(entry: DirectEntry) {
  if (entry.loading) return '识别中'
  if (entry.plugin.installed) return '已安装'
  return props.isHealthy(entry.plugin) ? '可安装' : props.healthLabel(entry.plugin.health.status)
}
</script>

<style scoped src="../../../styles/hub.css"></style>
