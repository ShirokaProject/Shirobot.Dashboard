<template>
  <header class="direct-head">
    <div class="direct-head-text">
      <strong>单个适配器仓库</strong>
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

  <TransitionGroup v-if="items.length" tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
    <li
      v-for="item in items"
      :key="item.repo.id"
      :class="{ selected: detailOpen && detailKind === 'market' && selectedDirectId === item.repo.id }"
    >
      <div class="plugin-row">
        <button
          type="button"
          class="row-main direct-row-main"
          :class="{ selected: detailOpen && detailKind === 'market' && selectedDirectId === item.repo.id }"
          @click="emit('openDirect', item)"
        >
          <span class="avatar host" aria-hidden="true">
            <GitHubIcon v-if="item.repo.host === 'github'" />
            <SiteIcon v-else :domain="item.repo.domain" />
          </span>
          <span class="row-identity">
            <span class="row-title-line">
              <strong>{{ item.entry.name }}</strong>
              <span v-if="item.entry.version && item.entry.version !== '—'" class="meta-chip version mono">v{{ item.entry.version }}</span>
            </span>
            <small class="row-desc mono">{{ item.repo.owner }}/{{ item.repo.repo }} · {{ repoHostLabel(item.repo) }}</small>
            <PlatformLine :scope="adapterScope(item.entry)" />
          </span>
          <span class="row-status">
            <span class="status-dot" :class="directTone(item)" aria-hidden="true"></span>
            {{ directStatus(item) }}
          </span>
        </button>
        <div class="row-actions">
          <button
            type="button"
            class="row-remove-btn"
            :aria-label="`移除 ${item.repo.repo}`"
            title="移除"
            @click.stop="emit('removeDirect', item.repo.id)"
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
import type { AdapterMarketEntry } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import MdIcon from '../../../components/MdIcon.vue'
import PlatformLine from '../../../components/PlatformLine.vue'
import SiteIcon from '../../../components/SiteIcon.vue'
import { adapterScope } from '../../../features/adapters/market'
import { rowEnter, rowLeave } from '../../../features/motion'
import { repoHostLabel } from '../../../features/plugins/catalogSources'
import { isInstallableEntry, type DirectAdapterEntry } from '../../adapterMarket/AdapterMarket'

const props = defineProps<{
  items: DirectAdapterEntry[]
  detailOpen: boolean
  detailKind: 'instance' | 'package' | 'market'
  selectedDirectId: string
  customSourcesEnabled: boolean
  keyword: string
  withInstalledVersion: (entry: AdapterMarketEntry) => AdapterMarketEntry
}>()

const emit = defineEmits<{
  addRepo: []
  refresh: []
  openDirect: [item: DirectAdapterEntry]
  removeDirect: [id: string]
}>()

function directTone(item: DirectAdapterEntry) {
  if (item.loading) return 'neutral'
  if (props.withInstalledVersion(item.entry).installedVersion) return 'primary'
  return isInstallableEntry(item.entry) ? 'success' : item.entry.health === 'error' ? 'error' : 'warning'
}

function directStatus(item: DirectAdapterEntry) {
  if (item.loading) return '识别中'
  if (props.withInstalledVersion(item.entry).installedVersion) return '已安装'
  if (isInstallableEntry(item.entry)) return '可安装'
  return item.entry.health === 'error' ? '无法访问' : '无合规发布'
}
</script>

<style scoped src="../../../styles/hub.css"></style>
