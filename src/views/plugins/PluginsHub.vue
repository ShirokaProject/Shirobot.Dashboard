<template>
  <div class="hub">
    <RestartNotice scope="plugin" />
    <div v-if="installed.draggingPluginFile.value" class="plugin-file-drop-hint" role="status">
      <MdIcon name="upload" />
      <strong>松开即可上传插件</strong>
      <span>支持 .dll / .zip，解析后确认安装</span>
    </div>

    <div class="hub-layout">
      <div class="hub-side-stack">
        <HubNavRail
          group-id="plugins-view"
          aria-label="插件导航与操作"
          section-label="插件视图"
          :items="navItems"
          :model-value="activeView"
          :keyword="keyword"
          :search-placeholder="searchPlaceholder"
          search-aria-label="搜索插件"
          action-label="上传插件"
          action-icon="upload"
          @update:model-value="value => selectView(value as HubView)"
          @update:keyword="keyword = $event"
          @action="installed.uploadDialogVisible.value = true"
        />

        <HubSideCard v-if="activeView === 'installed'" title="更新管理" icon="arrow_upward" aria-label="插件更新管理">
          <AutoUpdateToggle
            kind="plugins"
            noun="插件"
            compact
            :update-count="pluginUpdateCount"
            :checking="market.loading.value"
            :updating="market.updatingAll.value"
            @check="market.refreshMarketplacePlugins"
            @update-all="updateAllPlugins"
          />
        </HubSideCard>

        <HubSideCard v-else-if="activeView === 'market'" :title="catalogTitle" icon="verified" aria-label="当前插件目录信息">
          <template #action>
            <button
              type="button"
              class="md-button outlined icon-only compact"
              :disabled="market.loading.value"
              :aria-label="market.refreshing.value ? '正在刷新' : '刷新目录'"
              title="刷新目录"
              @click="market.refreshMarketplacePlugins"
            >
              <MdIcon name="refresh" :class="{ spinning: market.refreshing.value }" />
            </button>
          </template>
          <p class="side-source-desc">{{ catalogDescription }}</p>
          <div class="side-source-meta">
            <div class="side-source-row">
              <span>收录数量</span>
              <strong class="mono">{{ discoverList.length }} / {{ catalogPlugins.length }}</strong>
            </div>
            <div v-if="market.generatedAt.value" class="side-source-row">
              <span>目录更新</span>
              <span class="mono">{{ market.generatedAt.value }}</span>
            </div>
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
          </div>
        </HubSideCard>
      </div>

      <div class="hub-main-stack">
        <section v-swap="activeView" class="hub-panel panel">
          <PluginsInstalledView
            v-if="activeView === 'installed'"
            :filter-chips="installedFilterChips"
            :installed-filter="installedFilter"
            :summary="`${installedList.length} 个插件`"
            :load-error="installed.loadError.value"
            :keyword="keyword"
            :error-list="errorList"
            :update-list="updateList"
            :regular-list="regularList"
            :has-attention="attentionList.length > 0"
            :selected-plugin-id="installed.selectedPlugin.value?.id ?? ''"
            :detail-open="detailOpen"
            :update-busy="Boolean(market.preparingPluginId.value || market.updatingAll.value || market.installConfirming.value || installed.hostOperation.value)"
            :preparing-plugin-id="market.preparingPluginId.value"
            :can-install-plugin="market.canInstallPlugin"
            :is-toggle-locked="installed.isPluginToggleLocked"
            :format-downloads="market.formatDownloads"
            :format-date="market.formatDate"
            @update:installed-filter="installedFilter = $event"
            @open-detail="openInstalledDetail"
            @open-config="openConfig"
            @prepare-update="market.preparePluginInstall"
            @toggle="installed.togglePlugin"
            @go-market="selectView('market')"
          />

          <PluginsMarketView
            v-else-if="activeView === 'market'"
            :catalog-tab-entries="catalogTabEntries"
            :custom-sources-enabled="CUSTOM_MARKET_SOURCES_ENABLED"
            :source-repo="sourceRepo"
            :marketplace-count="market.marketplacePlugins.value.length"
            :generated-at="market.generatedAt.value"
            :loading="market.loading.value"
            :refreshing="market.refreshing.value"
            :load-error="market.loadError.value"
            :model-filters="modelFilters"
            :model-filter="modelFilter"
            :catalog-description="catalogDescription"
            :catalog-categories="catalogCategories"
            :active-category="market.activeCategory.value"
            :sort-options="market.sortOptions"
            :active-sort="market.activeSort.value"
            :discover-list="discoverList"
            :selected-plugin-id="market.selectedPlugin.value?.id ?? ''"
            :detail-open="detailOpen"
            :empty-text="discoverEmptyText"
            :category-label="market.categoryLabel"
            :format-authors="market.formatAuthors"
            :format-downloads="market.formatDownloads"
            :format-date="market.formatDate"
            @select-catalog="selectCatalog"
            @remove-source="market.removeSource"
            @add-catalog="openAddSource('catalog')"
            @refresh="market.refreshMarketplacePlugins"
            @update:model-filter="modelFilter = $event"
            @update:active-category="market.activeCategory.value = $event"
            @update:active-sort="value => market.activeSort.value = value as typeof market.activeSort.value"
            @open-detail="openMarketDetail"
          />

          <PluginsDirectView
            v-else
            :direct-list="directList"
            :selected-repo="market.selectedPlugin.value?.repository ?? ''"
            :detail-open="detailOpen"
            :custom-sources-enabled="CUSTOM_MARKET_SOURCES_ENABLED"
            :keyword="keyword"
            :is-healthy="market.isHealthy"
            :health-label="market.healthLabel"
            @add-repo="openAddSource('repo')"
            @refresh="market.refreshMarketplacePlugins"
            @open-detail="openMarketDetail"
            @remove-direct="market.removeDirect"
          />
        </section>
      </div>
    </div>

    <PluginsDetailDialog
      v-model:visible="detailOpen"
      v-model:detail-mode="detailMode"
      :detail-kind="detailKind"
      :swap-key="detailSwapKey"
      :installed-plugin="selectedInstalledPlugin"
      :installed-market-plugin="installedMarketPlugin"
      :market-plugin="market.selectedPlugin.value"
      :entry-origin="activeView === 'direct' ? '直接添加的仓库' : catalogTitle"
      :has-content="detailHasContent"
      :empty-text="activeView !== 'installed' && !activeDiscoverPlugins.length ? '这里暂时没有可安装的插件' : '选择一个插件查看详情'"
      :status-text="installed.statusText"
      :is-toggle-locked="installed.isPluginToggleLocked"
      :actions="installed.pluginActions.value"
      :actions-loading="installed.pluginActionsLoading.value"
      :actions-error="installed.pluginActionsError.value"
      :running-action-id="installed.runningPluginActionId.value"
      :host-operation="installed.hostOperation.value"
      :preparing-plugin-id="market.preparingPluginId.value"
      :can-install-plugin="market.canInstallPlugin"
      :install-button-label="market.installButtonLabel"
      :is-healthy="market.isHealthy"
      :health-label="market.healthLabel"
      :category-label="market.categoryLabel"
      :format-authors="market.formatAuthors"
      :format-date="market.formatDate"
      :format-compatibility="market.formatCompatibility"
      @execute-action="installed.executePluginAction"
      @toggle="installed.togglePlugin"
      @retry="plugin => installed.togglePlugin(plugin, true)"
      @update="preparePluginUpdate"
      @delete="installed.deletePlugin"
      @install="market.preparePluginInstall"
    />

    <PluginUploadDialog
      v-model:visible="installed.uploadDialogVisible.value"
      v-model:selected-file="installed.selectedPluginFile.value"
      :upload-result="installed.pluginUploadResult.value"
      :upload-error="installed.pluginUploadError.value"
      :parsing="installed.pluginUploadParsing.value"
      :installing="installed.pluginUploadInstalling.value"
      v-model:replace="installed.pluginUploadReplace.value"
      v-model:enable="installed.pluginUploadEnable.value"
      @submit="installed.submitPluginUpload"
      @confirm="installed.confirmUploadedPlugin"
    />

    <PluginUploadDialog
      :visible="market.installDialogVisible.value"
      :title="market.installDialogTitle.value"
      :show-hero="false"
      :upload-result="market.installPreview.value"
      :upload-error="market.installError.value"
      :parsing="false"
      :installing="market.installConfirming.value"
      :replace="market.installReplace.value"
      :enable="market.installEnable.value"
      @update:visible="market.setInstallDialogVisible"
      @update:replace="market.installReplace.value = $event"
      @update:enable="market.installEnable.value = $event"
      @confirm="market.confirmMarketInstall"
    />

    <PluginConfigDialog
      v-model:visible="configOpen"
      :plugin-id="configPlugin?.id ?? ''"
      :plugin-name="configPlugin?.name ?? ''"
    />

    <AddSourceDialog
      v-if="CUSTOM_MARKET_SOURCES_ENABLED"
      v-model:visible="addSourceOpen"
      :initial-type="addSourceType"
      @add-repo="addRepo"
      @add-catalog="addCatalog"
    />
  </div>
</template>

<script setup lang="ts">
import '../../styles/hub-dialog.css'
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import type { MarketplacePlugin } from '../../api'
import AutoUpdateToggle from '../../components/AutoUpdateToggle.vue'
import GitHubIcon from '../../components/GitHubIcon.vue'
import type { HubFilterChip } from '../../components/hub/HubFilterChips.vue'
import HubNavRail, { type HubNavItem } from '../../components/hub/HubNavRail.vue'
import HubSideCard from '../../components/hub/HubSideCard.vue'
import MdIcon from '../../components/MdIcon.vue'
import { vSwap } from '../../features/motion'
import {
  CUSTOM_MARKET_SOURCES_ENABLED,
  githubRepoOf,
  type ParsedRepository,
  type SourceType
} from '../../features/plugins/catalogSources'
import {
  matchesCatalogGroup,
  matchesPluginModel,
  pluginCatalogGroups,
  pluginCategories,
  pluginModelFilters,
  type PluginCatalogGroup
} from '../../features/plugins/marketCatalog'
import type { Plugin } from '../../features/plugins/types'
import { findPluginMarketEntry, withMarketRelease, withPluginUpdate } from '../../features/plugins/updates'
import RestartNotice from '../../layout/components/RestartNotice.vue'
import PluginUploadDialog from '../plugin/components/PluginUploadDialog.vue'
import { usePluginsPage } from '../plugin/Plugins'
import PluginConfigDialog from '../pluginConfig/components/PluginConfigDialog.vue'
import { usePluginMarketPage } from '../pluginMarket/PluginMarket'
import AddSourceDialog from './components/AddSourceDialog.vue'
import PluginsDetailDialog from './components/PluginsDetailDialog.vue'
import PluginsDirectView from './components/PluginsDirectView.vue'
import PluginsInstalledView from './components/PluginsInstalledView.vue'
import PluginsMarketView from './components/PluginsMarketView.vue'
import type { AttentionPluginItem, CatalogTabEntry, HubTab, HubView, InstalledFilter, InstalledPluginEntry } from './pluginHubTypes'

const route = useRoute()
const router = useRouter()

const installed = usePluginsPage()
const market = usePluginMarketPage({ onInstalled: () => void installed.reloadInstalled() })

const tab = computed<HubTab>(() => route.query.tab === 'discover' ? 'discover' : 'installed')
const discoverView = ref<'catalog' | 'direct'>('catalog')
const activeView = computed<HubView>(() => {
  if (tab.value === 'installed') return 'installed'
  return discoverView.value === 'direct' ? 'direct' : 'market'
})

function setTab(next: HubTab) {
  const query = { ...route.query }
  if (next === 'installed') delete query.tab
  else query.tab = next
  void router.replace({ query })
}

function selectView(view: HubView) {
  if (view === 'installed') {
    setTab('installed')
    return
  }
  discoverView.value = view === 'direct' ? 'direct' : 'catalog'
  setTab('discover')
}

const searchPlaceholder = computed(() => {
  if (activeView.value === 'installed') return '搜索已安装插件'
  if (activeView.value === 'direct') return '搜索已添加仓库'
  return '搜索插件或作者'
})

const keyword = computed({
  get: () => tab.value === 'installed' ? installed.keyword.value : market.keyword.value,
  set: value => {
    if (tab.value === 'installed') installed.keyword.value = value
    else market.keyword.value = value
  }
})

const marketEntries = computed(() => [
  ...market.marketplacePlugins.value,
  ...market.directEntries.value.map(entry => entry.plugin)
])
const installedFilter = ref<InstalledFilter>('all')
const detailOpen = ref(false)
const detailKind = ref<'installed' | 'market'>('installed')
const detailMode = ref<'config' | 'detail'>('config')

function openInstalledDetail(plugin: Plugin) {
  installed.selectPlugin(plugin)
  detailKind.value = 'installed'
  detailMode.value = 'config'
  detailOpen.value = true
}

function openMarketDetail(plugin: MarketplacePlugin) {
  market.selectedPlugin.value = plugin
  detailKind.value = 'market'
  detailOpen.value = true
}

const subNavCounts = computed(() => {
  const all = installed.installedPlugins.value
  const errors = all.filter(p => p.status === 'error').length
  const attention = all.filter(p => p.status === 'error' || withPluginUpdate(p, marketEntries.value).hasUpdate).length
  return {
    installed: all.length,
    attention,
    errors,
    enabled: all.filter(p => p.status === 'enabled').length,
    disabled: all.filter(p => p.status === 'disabled').length,
    market: market.marketplacePlugins.value.length,
    direct: market.directEntries.value.length
  }
})

const navItems = computed<HubNavItem[]>(() => {
  const items: HubNavItem[] = [
    { key: 'installed', label: '已安装', icon: 'extension', count: subNavCounts.value.installed },
    { key: 'market', label: '插件市场', icon: 'download', count: subNavCounts.value.market }
  ]
  if (CUSTOM_MARKET_SOURCES_ENABLED || subNavCounts.value.direct > 0) {
    items.push({ key: 'direct', label: '单个仓库', icon: 'code', count: subNavCounts.value.direct || null })
  }
  return items
})

const installedFilterChips = computed<HubFilterChip[]>(() => [
  { key: 'all', label: '全部', count: subNavCounts.value.installed },
  {
    key: 'attention',
    label: '需要处理',
    count: subNavCounts.value.attention,
    dotTone: subNavCounts.value.attention > 0 ? (subNavCounts.value.errors > 0 ? 'error' : 'primary') : ''
  },
  { key: 'enabled', label: '已启用', count: subNavCounts.value.enabled },
  { key: 'disabled', label: '已停用', count: subNavCounts.value.disabled }
])

const installedList = computed<InstalledPluginEntry[]>(() => installed.filteredInstalled.value
  .map(plugin => {
    const entry = findPluginMarketEntry(plugin, marketEntries.value)
    return { plugin: withMarketRelease(plugin, entry), entry }
  })
  .filter(({ plugin }) => {
    if (installedFilter.value === 'attention') return plugin.status === 'error' || plugin.hasUpdate
    if (installedFilter.value === 'enabled') return plugin.status === 'enabled'
    if (installedFilter.value === 'disabled') return plugin.status === 'disabled'
    return true
  }))

const pluginUpdateCount = computed(() => installed.installedPlugins.value
  .filter(plugin => withPluginUpdate(plugin, marketEntries.value).hasUpdate).length)

const attentionList = computed<AttentionPluginItem[]>(() => installedList.value.flatMap(({ plugin, entry }) => {
  const items: AttentionPluginItem[] = []
  if (plugin.status === 'error') {
    items.push({ plugin, entry, kind: 'error', reason: plugin.errorMessage || '加载失败' })
  } else if (plugin.hasUpdate) {
    items.push({ plugin, entry, kind: 'update', reason: `可更新到 v${plugin.latestVersion}` })
  }
  return items
}).sort((left, right) => Number(left.kind !== 'error') - Number(right.kind !== 'error')))

const attentionIds = computed(() => new Set(attentionList.value.map(item => item.plugin.id)))
const errorList = computed(() => attentionList.value.filter(item => item.kind === 'error'))
const updateList = computed(() => attentionList.value.filter(item => item.kind === 'update'))
const regularList = computed(() => installedList.value.filter(item => !attentionIds.value.has(item.plugin.id)))

const detailSwapKey = computed(() => detailKind.value === 'installed'
  ? `installed:${installed.selectedPlugin.value?.id ?? ''}`
  : `market:${market.selectedPlugin.value?.id ?? ''}`)

const selectedInstalledPlugin = computed(() => installed.selectedPlugin.value
  ? withPluginUpdate(installed.selectedPlugin.value, marketEntries.value)
  : null)
const installedMarketPlugin = computed(() => installed.selectedPlugin.value
  ? findPluginMarketEntry(installed.selectedPlugin.value, marketEntries.value)
  : null)

function preparePluginUpdate(plugin: Plugin) {
  const entry = findPluginMarketEntry(plugin, marketEntries.value)
  if (entry) void market.preparePluginInstall(entry)
}

function updateAllPlugins() {
  const updates = installed.installedPlugins.value
    .filter(plugin => withPluginUpdate(plugin, marketEntries.value).hasUpdate)
    .map(plugin => findPluginMarketEntry(plugin, marketEntries.value))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
  void market.updateAllPlugins(updates)
}

// ---------- 发现: catalog tabs & filters ----------

const pluginGroup = ref<PluginCatalogGroup>('official')
const activeGroup = computed(() => market.activeSource.value.builtIn
  ? pluginCatalogGroups.find(group => group.id === pluginGroup.value)
  : undefined)
const modelFilter = ref('all')

const catalogCounts = computed(() => Object.fromEntries(
  pluginCatalogGroups.map(({ id }) =>
    [id, market.marketplacePlugins.value.filter(plugin => matchesCatalogGroup(plugin, id)).length])
) as Record<PluginCatalogGroup, number>)

const catalogTabEntries = computed<CatalogTabEntry[]>(() => market.sources.value.flatMap<CatalogTabEntry>(source => {
  if (source.builtIn) {
    return pluginCatalogGroups.map(group => ({
      key: `${source.id}:${group.id}`,
      sourceId: source.id,
      groupId: group.id as PluginCatalogGroup,
      label: group.label,
      icon: group.icon,
      count: catalogCounts.value[group.id] as number | null,
      builtIn: true,
      selected: market.activeSource.value.id === source.id && pluginGroup.value === group.id
    }))
  }
  return [{
    key: source.id,
    sourceId: source.id,
    groupId: undefined as PluginCatalogGroup | undefined,
    label: source.name,
    icon: 'folder',
    count: null as number | null,
    builtIn: false,
    selected: market.activeSource.value.id === source.id
  }]
}))

const catalogPlugins = computed(() => market.marketplacePlugins.value.filter(plugin =>
  !market.activeSource.value.builtIn || matchesCatalogGroup(plugin, pluginGroup.value)))
const modelFilters = computed(() => activeGroup.value?.id === 'dependency' ? [] : pluginModelFilters(catalogPlugins.value))
const catalogCategories = computed(() => pluginCategories(catalogPlugins.value
  .filter(plugin => matchesPluginModel(plugin, modelFilter.value))))

watch(catalogCategories, categories => {
  if (!categories.includes(market.activeCategory.value)) market.activeCategory.value = '全部'
})
watch(modelFilters, filters => {
  if (!filters.some(filter => filter.id === modelFilter.value)) modelFilter.value = 'all'
})

const discoverList = computed(() => market.filteredPlugins.value
  .filter(plugin => (!market.activeSource.value.builtIn || matchesCatalogGroup(plugin, pluginGroup.value))
    && matchesPluginModel(plugin, modelFilter.value))
  .sort((a, b) => Number(Boolean(a.installed)) - Number(Boolean(b.installed))))

const discoverEmptyText = computed(() => {
  const total = market.marketplacePlugins.value.length
  if (!total) return '这个源暂无插件'
  if (!catalogPlugins.value.length) return activeGroup.value ? `目录中暂未收录${activeGroup.value.label}` : '这个目录暂无插件'
  if (!market.keyword.value && market.activeCategory.value === '全部') return '当前平台下暂无插件'
  return '没有匹配的插件'
})

const configOpen = ref(false)
const configPlugin = ref<Plugin | null>(null)

function openConfig(plugin: Plugin) {
  installed.selectPlugin(plugin)
  detailKind.value = 'installed'
  detailMode.value = 'config'
  detailOpen.value = true
}

watch([() => route.query.config, () => installed.installedPlugins.value], ([id, plugins]) => {
  if (typeof id !== 'string' || !id || !plugins.length) return
  const plugin = plugins.find(item => item.id === id)
  if (plugin) {
    installed.selectPlugin(plugin)
    openConfig(plugin)
  }
  void router.replace({ path: '/plugins' })
}, { immediate: true })

const addSourceOpen = ref(false)
const addSourceType = ref<SourceType>('repo')

function selectCatalog(id: string, group: PluginCatalogGroup = 'official') {
  discoverView.value = 'catalog'
  pluginGroup.value = group
  modelFilter.value = 'all'
  market.activeCategory.value = '全部'
  market.selectSource(id)
}

function openAddSource(type: SourceType) {
  if (!CUSTOM_MARKET_SOURCES_ENABLED) return
  addSourceType.value = type
  addSourceOpen.value = true
}

function addRepo(repo: ParsedRepository) {
  discoverView.value = 'direct'
  setTab('discover')
  market.addDirect(repo)
}

function addCatalog(name: string, url: string) {
  discoverView.value = 'catalog'
  setTab('discover')
  market.addSource(name, url)
}

const sourceRepo = computed(() => githubRepoOf(market.sourceRepository.value))
const catalogTitle = computed(() => activeGroup.value?.label ?? market.activeSource.value.name)
const catalogDescription = computed(() => {
  if (!market.activeSource.value.builtIn) return '自定义目录'
  if (pluginGroup.value === 'dependency') return '供其他插件调用的服务与接口'
  if (pluginGroup.value === 'debug') return '用于开发、诊断与验证的插件'
  return pluginGroup.value === 'official' ? 'ShirokaProject 官方维护的插件' : '社区开发者发布的插件，安装前请确认来源'
})

const directList = computed(() => {
  const query = market.keyword.value.trim().toLowerCase()
  return market.directEntries.value.filter(entry => !query
    || [entry.plugin.name, entry.repo.owner, entry.repo.repo, entry.repo.domain].some(value => value.toLowerCase().includes(query)))
    .sort((a, b) => Number(Boolean(a.plugin.installed)) - Number(Boolean(b.plugin.installed)))
})

const activeDiscoverPlugins = computed(() => discoverView.value === 'direct'
  ? directList.value.map(entry => entry.plugin)
  : discoverList.value)

watch(activeDiscoverPlugins, list => {
  const current = market.selectedPlugin.value
  if (!current || !list.some(plugin => plugin.repository === current.repository && plugin.id === current.id)) {
    market.selectedPlugin.value = list[0] ?? null
  }
}, { immediate: true })

const detailHasContent = computed(() => detailKind.value === 'installed' ? Boolean(installed.selectedPlugin.value) : Boolean(market.selectedPlugin.value))

function toast(text: string, type: 'success' | 'warning' | 'error', clear: () => void) {
  if (!text) return
  const sticky = type !== 'success'
  ElMessage({ message: text, type, duration: sticky ? 6000 : 3000, showClose: sticky, grouping: true })
  clear()
}

watch(() => installed.actionMessage.value, text => toast(text, installed.actionMessageType.value, () => { installed.actionMessage.value = '' }))
watch(() => market.feedbackMessage.value, text => toast(text, market.feedbackType.value, () => { market.feedbackMessage.value = '' }))
</script>

<style scoped src="../../styles/hub.css"></style>
