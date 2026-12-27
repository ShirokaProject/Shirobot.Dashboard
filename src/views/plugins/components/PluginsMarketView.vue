<template>
  <header class="market-head">
    <LayoutGroup id="market-catalog-tabs">
      <div class="chip-strip catalog-strip" role="tablist" aria-label="插件目录">
        <template v-for="entry in catalogTabEntries" :key="entry.key">
          <div class="catalog-chip-wrap">
            <button
              type="button"
              role="tab"
              class="filter-chip"
              :class="{ active: entry.selected }"
              :aria-selected="entry.selected"
              @click="emit('selectCatalog', entry.sourceId, entry.groupId)"
            >
              <motion.span
                v-if="entry.selected"
                layout-id="market-catalog-thumb"
                class="filter-chip-bg"
                :transition="SPRING_PILL"
                aria-hidden="true"
              />
              <span class="filter-chip-inner">
                <MdIcon :name="entry.icon" class="chip-icon" />
                <span>{{ entry.label }}</span>
                <span v-if="entry.count !== null" class="chip-count mono">{{ entry.count }}</span>
              </span>
            </button>
            <button
              v-if="!entry.builtIn"
              type="button"
              class="catalog-remove-btn"
              :aria-label="`移除 ${entry.label}`"
              title="移除目录"
              @click.stop="emit('removeSource', entry.sourceId)"
            >
              <MdIcon name="close" />
            </button>
          </div>
        </template>

        <button
          v-if="customSourcesEnabled"
          type="button"
          class="filter-chip add-chip"
          @click="emit('addCatalog')"
        >
          <span class="filter-chip-inner">
            <MdIcon name="add" class="chip-icon" />
            <span>添加目录</span>
          </span>
        </button>
      </div>
    </LayoutGroup>

    <div class="market-head-meta">
      <a
        v-if="sourceRepo"
        class="source-link"
        :href="`https://github.com/${sourceRepo}`"
        target="_blank"
        rel="noopener noreferrer"
        :title="sourceRepo"
      >
        <GitHubIcon class="repo-svg" />
        <span>{{ sourceRepo }}</span>
      </a>
      <span v-if="marketplaceCount && generatedAt" class="list-head-time mono">
        {{ generatedAt }}
      </span>
      <button
        type="button"
        class="md-button outlined icon-only compact"
        :disabled="loading"
        :aria-label="refreshing ? '正在刷新' : '刷新目录'"
        title="刷新目录"
        @click="emit('refresh')"
      >
        <MdIcon name="refresh" :class="{ spinning: refreshing }" />
      </button>
    </div>
  </header>

  <div class="market-filter-bar">
    <div v-if="modelFilters.length" class="platform-pills" role="group" aria-label="适用平台">
      <button
        v-for="filter in modelFilters"
        :key="filter.id"
        type="button"
        class="platform-pill"
        :class="{ active: modelFilter === filter.id }"
        :aria-pressed="modelFilter === filter.id"
        :title="filter.description"
        @click="emit('update:modelFilter', filter.id)"
      >
        <MdIcon :name="filter.icon" class="platform-pill-icon" />
        <span>{{ filter.label }}</span>
        <span class="pill-count mono">{{ filter.count }}</span>
      </button>
    </div>
    <span v-else class="market-summary-note">{{ catalogDescription }} · {{ discoverList.length }} 个插件</span>

    <div class="market-selects">
      <div v-if="catalogCategories.length > 1" class="inline-select">
        <span class="inline-select-label">分类</span>
        <el-select
          :model-value="activeCategory"
          class="compact-select"
          aria-label="插件分类"
          @update:model-value="emit('update:activeCategory', String($event))"
        >
          <el-option
            v-for="category in catalogCategories"
            :key="category"
            :label="category === '全部' ? '全部分类' : categoryLabel(category)"
            :value="category"
          />
        </el-select>
      </div>
      <div class="inline-select">
        <span class="inline-select-label">排序</span>
        <el-select
          :model-value="activeSort"
          class="compact-select"
          aria-label="排序方式"
          @update:model-value="emit('update:activeSort', String($event))"
        >
          <el-option v-for="option in sortOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
      </div>
    </div>
  </div>

  <p v-if="loadError" class="list-note">{{ loadError }}</p>

  <div v-if="discoverList.length" class="market-grid">
    <button
      v-for="plugin in discoverList"
      :key="plugin.id"
      type="button"
      class="market-card"
      :class="{ selected: selectedPluginId === plugin.id && detailOpen }"
      @click="emit('openDetail', plugin)"
    >
      <div class="market-card-top">
        <span
          class="row-icon"
          :class="plugin.installed ? 'regular' : isOfficialPlugin(plugin) ? 'update' : 'muted'"
          aria-hidden="true"
        >
          <MdIcon :name="plugin.installed ? 'check_circle' : plugin.dependencyOnly ? 'extension' : 'download'" />
        </span>

        <div class="market-card-head">
          <div class="market-card-title">
            <strong>{{ plugin.name }}</strong>
            <span v-if="plugin.release.version" class="meta-chip version mono">v{{ plugin.release.version }}</span>
            <span v-if="plugin.category" class="meta-chip category">{{ categoryLabel(plugin.category) }}</span>
          </div>
          <div class="market-card-author">
            <span>{{ formatAuthors(plugin) }}</span>
          </div>
        </div>

        <span v-if="plugin.installed" class="market-badge installed">已安装</span>
        <span v-else class="market-downloads mono">
          <MdIcon name="download" class="col-icon" />{{ formatDownloads(plugin.release.downloadCount) }}
        </span>
      </div>

      <p class="market-card-desc">{{ plugin.description }}</p>

      <div class="market-card-foot">
        <PluginScopeLine :plugin="plugin" />
        <span v-if="plugin.release.publishedAt" class="market-card-date mono">
          {{ formatDate(plugin.release.publishedAt) }}
        </span>
      </div>
    </button>
  </div>
  <div v-else-if="!loading" class="list-empty">
    <MdIcon name="search" />
    <strong>{{ emptyText }}</strong>
  </div>
</template>

<script setup lang="ts">
import { LayoutGroup, motion } from 'motion-v'
import type { MarketplacePlugin } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_PILL } from '../../../features/motionPresets'
import { isOfficialPluginRepository } from '../../../features/plugins/catalogSources'
import type { PluginCatalogGroup } from '../../../features/plugins/marketCatalog'
import type { CatalogTabEntry } from '../pluginHubTypes'
import PluginScopeLine from './PluginScopeLine.vue'

defineProps<{
  catalogTabEntries: CatalogTabEntry[]
  customSourcesEnabled: boolean
  sourceRepo: string | null
  marketplaceCount: number
  generatedAt: string
  loading: boolean
  refreshing: boolean
  loadError: string
  modelFilters: Array<{ id: string; label: string; icon: string; count: number; description: string }>
  modelFilter: string
  catalogDescription: string
  catalogCategories: string[]
  activeCategory: string
  sortOptions: Array<{ value: string; label: string }>
  activeSort: string
  discoverList: MarketplacePlugin[]
  selectedPluginId: string
  detailOpen: boolean
  emptyText: string
  categoryLabel: (category: string) => string
  formatAuthors: (plugin: MarketplacePlugin) => string
  formatDownloads: (count: number | null) => string
  formatDate: (date: string | null) => string
}>()

const emit = defineEmits<{
  selectCatalog: [sourceId: string, groupId?: PluginCatalogGroup]
  removeSource: [sourceId: string]
  addCatalog: []
  refresh: []
  'update:modelFilter': [value: string]
  'update:activeCategory': [value: string]
  'update:activeSort': [value: string]
  openDetail: [plugin: MarketplacePlugin]
}>()

const isOfficialPlugin = (plugin: MarketplacePlugin) => isOfficialPluginRepository(plugin.repository)
</script>

<style scoped src="../../../styles/hub.css"></style>
