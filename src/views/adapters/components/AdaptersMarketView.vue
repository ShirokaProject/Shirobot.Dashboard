<template>
  <header class="market-head">
    <LayoutGroup id="adapter-market-catalog-tabs">
      <div class="chip-strip catalog-strip" role="tablist" aria-label="适配器目录">
        <template v-for="source in sources" :key="source.id">
          <div class="catalog-chip-wrap">
            <button
              type="button"
              role="tab"
              class="filter-chip"
              :class="{ active: activeSourceId === source.id }"
              :aria-selected="activeSourceId === source.id"
              @click="emit('selectCatalog', source.id)"
            >
              <motion.span
                v-if="activeSourceId === source.id"
                layout-id="adapter-catalog-thumb"
                class="filter-chip-bg"
                :transition="SPRING_PILL"
                aria-hidden="true"
              />
              <span class="filter-chip-inner">
                <MdIcon :name="source.builtIn ? 'verified' : 'folder'" class="chip-icon" />
                <span>{{ source.name }}</span>
                <span v-if="activeSourceId === source.id" class="chip-count mono">{{ entryCount }}</span>
              </span>
            </button>
            <button
              v-if="!source.builtIn"
              type="button"
              class="catalog-remove-btn"
              :aria-label="`移除 ${source.name}`"
              title="移除目录"
              @click.stop="emit('removeSource', source.id)"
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
      <span v-if="entryCount && generatedAt" class="list-head-time mono">
        {{ generatedAt }}
      </span>
      <button
        type="button"
        class="md-button outlined icon-only compact"
        :disabled="loading"
        aria-label="刷新目录"
        title="刷新目录"
        @click="emit('refresh')"
      >
        <MdIcon name="refresh" :class="{ spinning: loading }" />
      </button>
    </div>
  </header>

  <div class="market-filter-bar">
    <div v-if="platformFilters.length" class="platform-pills" role="group" aria-label="适用平台">
      <button
        v-for="filter in platformFilters"
        :key="filter.id"
        type="button"
        class="platform-pill"
        :class="{ active: activePlatform === filter.id }"
        :aria-pressed="activePlatform === filter.id"
        :title="filter.description"
        @click="emit('update:activePlatform', filter.id)"
      >
        <MdIcon :name="filter.icon" class="platform-pill-icon" />
        <span>{{ filter.label }}</span>
        <span class="pill-count mono">{{ filter.count }}</span>
      </button>
    </div>
    <span v-else class="market-summary-note">{{ activePlatformLabel }} · {{ entries.length }} 个适配器</span>

    <div class="market-selects">
      <div class="inline-select">
        <span class="inline-select-label">排序</span>
        <el-select
          :model-value="activeSort"
          class="compact-select"
          aria-label="排序方式"
          @update:model-value="emit('update:activeSort', $event)"
        >
          <el-option v-for="option in sortOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
      </div>
    </div>
  </div>

  <p v-if="error" class="list-note">{{ error }}</p>

  <div v-if="entries.length" class="market-grid">
    <button
      v-for="entry in entries"
      :key="entry.id"
      type="button"
      class="market-card"
      :class="{ selected: detailOpen && detailKind === 'market' && selectedEntryId === entry.id }"
      @click="emit('openEntry', entry)"
    >
      <div class="market-card-top">
        <span
          class="row-icon"
          :class="entry.installedVersion ? 'regular' : 'update'"
          aria-hidden="true"
        >
          <MdIcon :name="entry.installedVersion ? 'check_circle' : 'download'" />
        </span>

        <div class="market-card-head">
          <div class="market-card-title">
            <strong>{{ entry.name }}</strong>
            <span v-if="entry.version" class="meta-chip version mono">v{{ entry.version }}</span>
          </div>
          <div class="market-card-author">
            <span>{{ entry.authors.join('、') || '未知作者' }}</span>
          </div>
        </div>

        <span v-if="entry.installedVersion" class="market-badge installed">已安装</span>
        <span v-else-if="entry.downloadCount !== null" class="market-downloads mono">
          <MdIcon name="download" class="col-icon" />{{ formatDownloads(entry.downloadCount) }}
        </span>
      </div>

      <p v-if="entry.description" class="market-card-desc">{{ entry.description }}</p>

      <div class="market-card-foot">
        <PlatformLine :scope="adapterScope(entry)" />
        <span v-if="entry.publishedAt" class="market-card-date mono">
          {{ formatAdapterDate(entry.publishedAt) }}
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
import type { AdapterMarketEntry } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import MdIcon from '../../../components/MdIcon.vue'
import PlatformLine from '../../../components/PlatformLine.vue'
import { adapterScope, formatAdapterDate } from '../../../features/adapters/market'
import { SPRING_PILL } from '../../../features/motionPresets'
import { formatDownloads } from '../adapterHubTypes'

defineProps<{
  sources: Array<{ id: string; name: string; builtIn?: boolean }>
  activeSourceId: string
  entryCount: number
  sourceRepo: string | null
  generatedAt: string
  loading: boolean
  error: string
  customSourcesEnabled: boolean
  platformFilters: Array<{ id: string; label: string; icon: string; count: number; description: string }>
  activePlatform: string
  activePlatformLabel: string | undefined
  sortOptions: Array<{ value: string; label: string }>
  activeSort: string
  entries: AdapterMarketEntry[]
  detailOpen: boolean
  detailKind: 'instance' | 'package' | 'market'
  selectedEntryId: string
  emptyText: string
}>()

const emit = defineEmits<{
  selectCatalog: [id: string]
  removeSource: [id: string]
  addCatalog: []
  refresh: []
  'update:activePlatform': [value: string]
  'update:activeSort': [value: string]
  openEntry: [entry: AdapterMarketEntry]
}>()
</script>

<style scoped src="../../../styles/hub.css"></style>
