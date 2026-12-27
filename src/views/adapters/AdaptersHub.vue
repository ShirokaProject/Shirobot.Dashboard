<template>
  <div class="hub">
    <RestartNotice scope="adapter" />
    <div v-if="installed.draggingAdapterFile.value" class="plugin-file-drop-hint" role="status">
      <MdIcon name="upload" />
      <strong>松开即可上传适配器</strong>
      <span>支持 .dll / .zip，解析后确认安装</span>
    </div>

    <div class="hub-layout">
      <div class="hub-side-stack">
        <HubNavRail
          group-id="adapters-view"
          aria-label="适配器导航与操作"
          section-label="适配器视图"
          :items="navItems"
          :model-value="activeView"
          :keyword="keyword"
          :search-placeholder="searchPlaceholder"
          search-aria-label="搜索适配器"
          action-label="从文件安装"
          action-icon="upload"
          @update:model-value="value => selectView(value as HubView)"
          @update:keyword="keyword = $event"
          @action="installed.installVisible.value = true"
        />

        <HubSideCard v-if="activeView === 'installed'" title="更新管理" icon="arrow_upward" aria-label="适配器更新管理">
          <AutoUpdateToggle
            kind="adapters"
            noun="适配器"
            compact
            :update-count="adapterUpdateCount"
            :update-items="adapterUpdateItems"
            :checking="market.loading.value"
            :updating="market.updatingAll.value"
            @check="market.refresh"
            @update-item="updateSingleAdapter"
            @update-all="updateAllAdapters"
          />
        </HubSideCard>

        <HubSideCard v-else-if="activeView === 'market'" :title="market.activeSource.value.name" icon="verified" aria-label="当前适配器目录信息">
          <template #action>
            <button
              type="button"
              class="md-button outlined icon-only compact"
              :disabled="market.loading.value"
              aria-label="刷新目录"
              title="从当前目录重新拉取"
              @click="market.refresh"
            >
              <MdIcon name="refresh" :class="{ spinning: market.loading.value }" />
            </button>
          </template>
          <p class="side-source-desc">{{ market.activeSource.value.builtIn ? 'ShirokaProject 官方收录的适配器程序集' : '自定义适配器目录' }}</p>
          <div class="side-source-meta">
            <div class="side-source-row">
              <span>收录数量</span>
              <strong class="mono">{{ discoverList.length }} / {{ market.entries.value.length }}</strong>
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
          <AdaptersInstalledView
            v-if="activeView === 'installed'"
            :filter-chips="installedFilterChips"
            :installed-filter="installedFilter"
            :summary="`${installed.packages.value.length} 个程序集 · ${installed.adapters.value.length} 个实例`"
            :error="installed.error.value"
            :loading="installed.loading.value"
            :keyword="keyword"
            :visible-attention="visibleAttention"
            :package-groups="filteredPackageGroups"
            :detail-open="detailOpen"
            :detail-kind="detailKind"
            :selected-package-id="selectedPackage?.id ?? ''"
            :selected-instance-id="installed.selectedId.value"
            :busy="isBusy"
            :busy-market-id="market.busyId.value"
            :updating-all="market.updatingAll.value"
            :package-controls="installed.packageControls.value"
            @update:installed-filter="installedFilter = $event"
            @select-attention="selectAttention"
            @open-package="openPackageDetail"
            @open-instance="openInstanceDetail"
            @open-instance-create="installed.openInstance"
            @prepare-update="entry => market.prepare(entry)"
            @run-package="(id, action) => installed.runPackage(id, action)"
            @remove-package="id => installed.removePackage(id)"
            @run-instance="(id, action) => installed.run(id, action)"
            @go-market="selectView('market')"
          />

          <AdaptersMarketView
            v-else-if="activeView === 'market'"
            :sources="market.sources.value"
            :active-source-id="market.activeSource.value.id"
            :entry-count="market.entries.value.length"
            :source-repo="sourceRepo"
            :generated-at="market.generatedAt.value"
            :loading="market.loading.value"
            :error="market.error.value"
            :custom-sources-enabled="CUSTOM_MARKET_SOURCES_ENABLED"
            :platform-filters="market.platformFilters.value"
            :active-platform="market.activePlatform.value"
            :active-platform-label="activePlatformLabel"
            :sort-options="market.sortOptions"
            :active-sort="market.activeSort.value"
            :entries="discoverList"
            :detail-open="detailOpen"
            :detail-kind="detailKind"
            :selected-entry-id="selectedEntryId"
            :empty-text="discoverEmptyText"
            @select-catalog="selectCatalog"
            @remove-source="market.removeSource"
            @add-catalog="openAddSource('catalog')"
            @refresh="market.refresh"
            @update:active-platform="market.activePlatform.value = $event"
            @update:active-sort="value => market.activeSort.value = value as typeof market.activeSort.value"
            @open-entry="openMarketDetail"
          />

          <AdaptersDirectView
            v-else
            :items="directList"
            :detail-open="detailOpen"
            :detail-kind="detailKind"
            :selected-direct-id="selectedDirectId"
            :custom-sources-enabled="CUSTOM_MARKET_SOURCES_ENABLED"
            :keyword="keyword"
            :with-installed-version="withInstalledVersion"
            @add-repo="openAddSource('repo')"
            @refresh="market.refresh"
            @open-direct="openDirectDetail"
            @remove-direct="market.removeDirect"
          />
        </section>
      </div>
    </div>

    <AdaptersDetailDialog
      v-model:visible="detailOpen"
      v-model:detail-mode="detailMode"
      :detail-kind="detailKind"
      :swap-key="detailSwapKey"
      :selected-instance="installed.selected.value"
      :selected-instance-market-entry="selectedInstanceMarketEntry"
      :selected-package="selectedPackage"
      :selected-package-market-entry="selectedPackage ? marketEntryFor(selectedPackage) : null"
      :selected-package-update="selectedPackage ? updateFor(selectedPackage) : null"
      :selected-package-instance-count="selectedPackage ? instancesOf(selectedPackage.id).length : 0"
      :selected-entry="selectedEntry"
      :selected-entry-with-version="selectedEntry ? withInstalledVersion(selectedEntry) : null"
      :entry-origin="activeView === 'direct' ? '直接添加的仓库' : market.activeSource.value.name"
      :busy="isBusy"
      :market-preparing="Boolean(market.busyId.value)"
      :package-controls="installed.packageControls.value"
      :package-operation="packageOperation"
      :current-operation="currentOperation"
      @instance-saved="followRenamedInstance"
      @run-instance="handleInstanceAction"
      @run-package="(id, action) => installed.runPackage(id, action)"
      @prepare-package-update="prepareUpdate"
      @remove-package="removeSelectedPackage"
      @install-market-entry="entry => market.prepare(entry)"
    />

    <AdapterInstallDialog
      :visible="installed.installVisible.value"
      title="从文件安装适配器"
      :file="installed.installFile.value"
      :preview="installed.installPreview.value"
      :replace="installed.installReplace.value"
      :busy="installed.installBusy.value"
      :error="installed.installError.value"
      @update:visible="installed.closeInstall"
      @update:file="installed.installFile.value = $event"
      @update:replace="installed.installReplace.value = $event"
      @submit="installed.submitInstall"
      @confirm="installed.confirmInstall"
    />
    <AdapterInstallDialog
      :visible="market.installVisible.value"
      title="从目录安装适配器"
      :file="null"
      :preview="market.preview.value"
      :replace="market.replace.value"
      :busy="market.installBusy.value"
      :error="market.installError.value"
      @update:visible="market.close"
      @update:replace="market.replace.value = $event"
      @confirm="confirmMarketInstall"
    />

    <AdapterInstanceCreateDialog
      v-model:visible="installed.instanceVisible.value"
      v-model:instance-id="installed.instanceId.value"
      v-model:instance-name="installed.instanceName.value"
      :error="installed.instanceError.value"
      :busy="Boolean(installed.operation.value)"
      @submit="installed.createInstance"
    />

    <PluginConfigDialog
      v-model:visible="configOpen"
      target="adapter"
      :plugin-id="installed.selected.value?.id ?? ''"
      :plugin-name="installed.selected.value?.name ?? ''"
      @instance-saved="followRenamedInstance"
    />

    <AddSourceDialog
      v-if="CUSTOM_MARKET_SOURCES_ENABLED"
      v-model:visible="addSourceOpen"
      noun="适配器"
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
import type { AdapterMarketEntry, AdapterStatus } from '../../api'
import AutoUpdateToggle, { type AutoUpdateItem } from '../../components/AutoUpdateToggle.vue'
import GitHubIcon from '../../components/GitHubIcon.vue'
import type { HubFilterChip } from '../../components/hub/HubFilterChips.vue'
import HubNavRail, { type HubNavItem } from '../../components/hub/HubNavRail.vue'
import HubSideCard from '../../components/hub/HubSideCard.vue'
import MdIcon from '../../components/MdIcon.vue'
import { findAdapterMarketEntry } from '../../features/adapters/market'
import { vSwap } from '../../features/motion'
import { CUSTOM_MARKET_SOURCES_ENABLED, githubRepoOf, type ParsedRepository, type SourceType } from '../../features/plugins/catalogSources'
import RestartNotice from '../../layout/components/RestartNotice.vue'
import { isInstallableEntry, useAdapterMarketPage, type DirectAdapterEntry } from '../adapterMarket/AdapterMarket'
import PluginConfigDialog from '../pluginConfig/components/PluginConfigDialog.vue'
import AddSourceDialog from '../plugins/components/AddSourceDialog.vue'
import { useAdaptersPage } from './Adapters'
import {
  packageOf,
  type AdapterFilter,
  type AttentionItem,
  type HubTab,
  type HubView,
  type PackageGroup
} from './adapterHubTypes'
import AdapterInstallDialog from './components/AdapterInstallDialog.vue'
import AdapterInstanceCreateDialog from './components/AdapterInstanceCreateDialog.vue'
import AdaptersDetailDialog from './components/AdaptersDetailDialog.vue'
import AdaptersDirectView from './components/AdaptersDirectView.vue'
import AdaptersInstalledView from './components/AdaptersInstalledView.vue'
import AdaptersMarketView from './components/AdaptersMarketView.vue'

const route = useRoute()
const router = useRouter()
const installed = useAdaptersPage()
const market = useAdapterMarketPage()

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
  if (activeView.value === 'installed') return '搜索适配器或实例'
  if (activeView.value === 'direct') return '搜索已添加仓库'
  return '搜索适配器或平台'
})

const installedKeyword = ref('')
const keyword = computed({
  get: () => tab.value === 'installed' ? installedKeyword.value : market.keyword.value,
  set: value => {
    if (tab.value === 'installed') installedKeyword.value = value
    else market.keyword.value = value
  }
})

const selectedPackageId = ref('')
const installedFilter = ref<AdapterFilter>('all')
const detailOpen = ref(false)
const detailMode = ref<'config' | 'detail'>('config')
const detailKind = ref<'instance' | 'package' | 'market'>('instance')

const isBusy = computed(() => Boolean(installed.operation.value) || Boolean(market.busyId.value))
const instancesOf = (packageId: string) => installed.adapters.value.filter(item => packageOf(item) === packageId)

watch(installed.selectedId, id => {
  const adapter = installed.adapters.value.find(item => item.id === id)
  if (!adapter) return
  selectedPackageId.value = packageOf(adapter)
})

const selectedPackage = computed(() => installed.packages.value.find(item => item.id === selectedPackageId.value) ?? installed.packages.value[0] ?? null)
const marketEntries = computed(() => [...market.entries.value, ...market.directEntries.value.map(item => item.entry)])
const marketEntryFor = (adapter: AdapterStatus) => findAdapterMarketEntry(adapter, marketEntries.value)
const selectedInstanceMarketEntry = computed(() => {
  if (!installed.selected.value) return null
  return selectedPackage.value ? marketEntryFor(selectedPackage.value) : marketEntryFor(installed.selected.value)
})

function updateFor(adapter: AdapterStatus): AdapterMarketEntry | null {
  const entry = marketEntryFor(adapter)
  return entry && isInstallableEntry({ ...entry, installedVersion: adapter.version }) ? entry : null
}

const adapterUpdateCount = computed(() => installed.packages.value.filter(pkg => updateFor(pkg)).length)

const adapterUpdateItems = computed<AutoUpdateItem[]>(() => {
  const items: AutoUpdateItem[] = []
  for (const pkg of installed.packages.value) {
    const update = updateFor(pkg)
    if (!update) continue
    items.push({
      id: pkg.id,
      name: pkg.name,
      version: pkg.version,
      latestVersion: update.version,
      busy: market.busyId.value === update.id,
      disabled: Boolean(installed.operation.value || (market.busyId.value && market.busyId.value !== update.id) || market.updatingAll.value)
    })
  }
  return items
})

function updateSingleAdapter(packageId: string) {
  const pkg = installed.packages.value.find(item => item.id === packageId)
  if (pkg) prepareUpdate(pkg)
}

const attention = computed<AttentionItem[]>(() => {
  const items: AttentionItem[] = []
  const seenUpdatePackages = new Set<string>()
  const sources = [
    ...installed.adapters.value,
    ...installed.packages.value.filter(pkg => !installed.adapters.value.some(item => packageOf(item) === pkg.id))
  ]
  for (const adapter of sources) {
    if (adapter.error) items.push({ adapter, kind: 'error', reason: adapter.error })
    const update = updateFor(adapter)
    const packageId = packageOf(adapter)
    if (update && !seenUpdatePackages.has(packageId)) {
      seenUpdatePackages.add(packageId)
      items.push({ adapter, kind: 'update', reason: `可更新至 v${update.version}` })
    }
    if (adapter.restartRequired) items.push({ adapter, kind: 'restart', reason: '需要重启宿主后生效' })
  }
  return items
})

const visibleAttention = computed(() => {
  if (installedFilter.value === 'running' || installedFilter.value === 'stopped') return []
  const urgent = attention.value.filter(item => item.kind !== 'update')
  const query = installedKeyword.value.trim().toLowerCase()
  if (!query) return urgent
  return urgent.filter(item =>
    [item.adapter.name, item.adapter.id, item.adapter.packageId ?? '', item.reason].some(v => v.toLowerCase().includes(query))
  )
})

const hasErrorAttention = computed(() => attention.value.some(item => item.kind === 'error'))
const hasRestartAttention = computed(() => attention.value.some(item => item.kind === 'restart'))

const navItems = computed<HubNavItem[]>(() => {
  const items: HubNavItem[] = [
    { key: 'installed', label: '已安装', icon: 'deployed_code', count: installed.packages.value.length },
    { key: 'market', label: '适配器市场', icon: 'download', count: market.entries.value.length }
  ]
  if (CUSTOM_MARKET_SOURCES_ENABLED || market.directEntries.value.length > 0) {
    items.push({ key: 'direct', label: '单个仓库', icon: 'code', count: market.directEntries.value.length || null })
  }
  return items
})

const installedFilterChips = computed<HubFilterChip[]>(() => {
  const running = installed.adapters.value.filter(a => a.loaded).length
  const stopped = installed.adapters.value.filter(a => !a.loaded).length
  return [
    { key: 'all', label: '全部', count: installed.packages.value.length },
    {
      key: 'attention',
      label: '需要处理',
      count: attention.value.length,
      dotTone: attention.value.length > 0 ? (hasErrorAttention.value ? 'error' : hasRestartAttention.value ? 'warning' : 'primary') : ''
    },
    { key: 'running', label: '运行中', count: running },
    { key: 'stopped', label: '已停止', count: stopped }
  ]
})

const filteredPackageGroups = computed<PackageGroup[]>(() => {
  const query = installedKeyword.value.trim().toLowerCase()
  const filter = installedFilter.value

  return installed.packages.value
    .map(pkg => {
      const allInstances = instancesOf(pkg.id)
      const pkgMatchesQuery = !query || [pkg.name, pkg.id, pkg.platform ?? ''].some(v => v.toLowerCase().includes(query))
      const update = updateFor(pkg)
      const matchedInstances = allInstances.filter(inst => {
        if (filter === 'running' && !inst.loaded) return false
        if (filter === 'stopped' && inst.loaded) return false
        if (filter === 'attention' && !update) return false
        if (!query) return true
        return pkgMatchesQuery || [inst.name, inst.id].some(v => v.toLowerCase().includes(query))
      })
      const hasAttention = Boolean(update)
      return {
        package: pkg,
        update,
        marketEntry: marketEntryFor(pkg),
        totalInstances: allInstances.length,
        runningCount: allInstances.filter(i => i.loaded).length,
        instances: matchedInstances,
        pkgMatchesQuery,
        hasAttention
      }
    })
    .filter(group => {
      if (filter === 'attention') return group.hasAttention && (group.pkgMatchesQuery || group.instances.length > 0)
      if (filter === 'running' || filter === 'stopped') return group.instances.length > 0
      return group.pkgMatchesQuery || group.instances.length > 0
    })
})

function openPackageDetail(pkg: AdapterStatus) {
  selectedPackageId.value = pkg.id
  installed.selectedId.value = ''
  detailKind.value = 'package'
  detailOpen.value = true
}

function openInstanceDetail(adapter: AdapterStatus) {
  selectedPackageId.value = packageOf(adapter)
  installed.selectedId.value = adapter.id
  detailKind.value = 'instance'
  detailMode.value = 'config'
  detailOpen.value = true
}

function openMarketDetail(entry: AdapterMarketEntry) {
  selectedEntryId.value = entry.id
  detailKind.value = 'market'
  detailOpen.value = true
}

function openDirectDetail(item: DirectAdapterEntry) {
  selectedDirectId.value = item.repo.id
  detailKind.value = 'market'
  detailOpen.value = true
}

function selectAttention(item: AttentionItem) {
  if (!installed.adapters.value.some(adapter => adapter.id === item.adapter.id)) {
    const pkg = installed.packages.value.find(p => p.id === packageOf(item.adapter))
    if (pkg) openPackageDetail(pkg)
  } else {
    openInstanceDetail(item.adapter)
  }
}

async function handleInstanceAction(id: string, action: 'start' | 'stop' | 'reload' | 'delete') {
  await installed.run(id, action)
  if (action === 'delete' && !installed.adapters.value.some(a => a.id === id)) {
    detailOpen.value = false
  }
}

async function removeSelectedPackage() {
  if (!selectedPackage.value) return
  const id = selectedPackage.value.id
  await installed.removePackage(id)
  if (!installed.packages.value.some(p => p.id === id)) {
    detailOpen.value = false
  }
}

const packageOperation = computed(() => {
  const [id, action] = installed.operation.value.split(':')
  return selectedPackage.value && id === selectedPackage.value.id ? action ?? '' : ''
})

const currentOperation = computed(() => {
  const [id, action] = installed.operation.value.split(':')
  return id === installed.selectedId.value ? action ?? '' : ''
})

const detailSwapKey = computed(() => {
  if (detailKind.value === 'instance') return `instance:${installed.selectedId.value}`
  if (detailKind.value === 'package') return `package:${selectedPackage.value?.id ?? ''}`
  return `market:${selectedEntry.value?.id ?? ''}`
})

async function followRenamedInstance(id: string) {
  await installed.loadAdapters()
  installed.selectedId.value = id
}

function prepareUpdate(adapter: AdapterStatus) {
  const entry = updateFor(adapter)
  if (entry) void market.prepare(entry)
}

// ---------- Market & Direct ----------

function withInstalledVersion(entry: AdapterMarketEntry): AdapterMarketEntry {
  const pkg = installed.packages.value.find(item => findAdapterMarketEntry(item, [entry]))
  return pkg ? { ...entry, installedVersion: pkg.version } : entry
}

const discoverList = computed(() => market.filtered.value.map(withInstalledVersion)
  .sort((a, b) => Number(Boolean(a.installedVersion)) - Number(Boolean(b.installedVersion))))
const activePlatformLabel = computed(() => market.platformFilters.value.find(filter => filter.id === market.activePlatform.value)?.label)
const discoverEmptyText = computed(() => market.entries.value.length ? '没有匹配的适配器' : '这个源暂无适配器')

const configOpen = ref(false)

watch([() => route.query.config, () => installed.adapters.value], ([id, adapters]) => {
  if (typeof id !== 'string' || !id || !adapters.length) return
  const target = adapters.find(item => item.id === id)
  if (target) openInstanceDetail(target)
  void router.replace({ path: '/adapters' })
}, { immediate: true })

const addSourceOpen = ref(false)
const addSourceType = ref<SourceType>('repo')

function selectCatalog(id: string) {
  discoverView.value = 'catalog'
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
  const item = market.addDirect(repo)
  selectedDirectId.value = item.repo.id
}

function addCatalog(name: string, url: string) {
  discoverView.value = 'catalog'
  setTab('discover')
  market.addSource(name, url)
}

const sourceRepo = computed(() => githubRepoOf(market.sourceRepository.value || market.activeSource.value.url))

const directList = computed(() => {
  const query = market.keyword.value.trim().toLowerCase()
  return market.directEntries.value.filter(item => !query
    || [item.entry.name, item.repo.owner, item.repo.repo, item.repo.domain].some(value => value.toLowerCase().includes(query)))
    .sort((a, b) => Number(Boolean(withInstalledVersion(a.entry).installedVersion)) - Number(Boolean(withInstalledVersion(b.entry).installedVersion)))
})

const selectedEntryId = ref('')
const selectedDirectId = ref('')
watch(discoverList, list => {
  if (!list.some(entry => entry.id === selectedEntryId.value)) selectedEntryId.value = list[0]?.id ?? ''
}, { immediate: true })
watch(directList, list => {
  if (!list.some(item => item.repo.id === selectedDirectId.value)) selectedDirectId.value = list[0]?.repo.id ?? ''
}, { immediate: true })

const selectedEntry = computed<AdapterMarketEntry | null>(() => discoverView.value === 'direct'
  ? directList.value.find(item => item.repo.id === selectedDirectId.value)?.entry ?? null
  : discoverList.value.find(entry => entry.id === selectedEntryId.value) ?? null)

async function updateAllAdapters() {
  const updates = installed.packages.value.map(pkg => updateFor(pkg)).filter((entry): entry is AdapterMarketEntry => Boolean(entry))
  await market.updateAll(updates)
  await installed.loadAdapters()
}

async function confirmMarketInstall() {
  await market.confirm()
  await installed.loadAdapters()
}

function toast(text: string, type: 'success' | 'error' | 'warning', clear: () => void) {
  if (!text) return
  ElMessage({ message: text, type, duration: type === 'error' ? 6000 : 3000, showClose: type === 'error', grouping: true })
  clear()
}

watch(() => installed.message.value, text => toast(text, installed.messageType.value, () => { installed.message.value = '' }))
watch(() => market.message.value, text => toast(text, market.messageType.value, () => { market.message.value = '' }))
</script>

<style scoped src="../../styles/hub.css"></style>
