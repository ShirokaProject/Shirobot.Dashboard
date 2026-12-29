import { formatCatalogTime } from '../../features/catalogTime'
import { compareVersions } from '../../features/plugins/updates'
import { apiRequest } from '../../api/core/http'
import { contractAbiRejection, formatContractCompatibility } from '../../features/plugins/formatCompatibility'
import { matchesPluginCategory, nativeInfo, pluginCategories, pluginScope } from '../../features/plugins/marketCatalog'
import { offerRestartForStagedUpdate } from '../../features/hostPower/pendingRestart'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { getSessionBaseUrl } from '../../auth/session'
import { dashboardMarketplace } from '../../features/plugins/dashboardMarketplace'
import { ElMessageBox } from 'element-plus'
import {
  cancelPluginUpload,
  confirmPluginUpload,
  getApiErrorMessage,
  getPluginMarketPlugins,
  prepareGithubPluginInstall,
  type MarketplacePlugin,
  type MarketSortKey,
  type PluginMarketResponse,
  type PluginUploadParsedResponse
} from '../../api'
import { resolveRepositoryPlugin } from '../../api/pluginMarket/pluginMarket'
import {
  addCatalogSource,
  addDirectRepo,
  getActiveCatalogSource,
  listCatalogSources,
  listDirectRepos,
  removeCatalogSource,
  removeDirectRepo,
  setActiveCatalogSource,
  type CatalogSource,
  type DirectRepository,
  type ParsedRepository
} from '../../features/plugins/catalogSources'

export interface DirectEntry {
  repo: DirectRepository
  /** Resolved entry; while loading or on network failure a placeholder with that status. */
  plugin: MarketplacePlugin
  loading: boolean
}

/** Stand-in entry so an unresolved repo still renders (and explains itself) in the list. */
function placeholderFor(repo: DirectRepository, status: string, message: string): MarketplacePlugin {
  return {
    id: `direct:${repo.url}`,
    kind: 'plugin',
    name: repo.repo,
    description: message,
    category: 'other',
    authors: [{ name: repo.owner }],
    repository: repo.url,
    license: '',
    compatibility: { shirobot: '', framework: '' },
    deprecated: false,
    release: { version: null, prerelease: false, publishedAt: null, pageUrl: null, downloadCount: null, asset: null },
    health: { status, message }
  }
}

export function usePluginMarketPage(options: { onInstalled?: () => void } = {}) {
  const hostAbi = ref<Record<string, string> | null>(null)
  const abiRejection = (plugin: MarketplacePlugin) => contractAbiRejection(plugin.compatibility.abi, hostAbi.value)
  const sources = ref<CatalogSource[]>(listCatalogSources())
  const activeSource = ref<CatalogSource>(getActiveCatalogSource())
  const directEntries = ref<DirectEntry[]>(listDirectRepos().map(repo => ({
    repo,
    plugin: placeholderFor(repo, 'resolving', '正在识别仓库…'),
    loading: true
  })))

  async function resolveDirect(entry: DirectEntry) {
    entry.loading = true
    try {
      entry.plugin = await resolveRepositoryPlugin(entry.repo.url)
    } catch (error) {
      entry.plugin = placeholderFor(entry.repo, 'error', getApiErrorMessage(error, '无法访问该仓库'))
    } finally {
      entry.loading = false
    }
  }

  function resolveAllDirect() {
    for (const entry of directEntries.value) void resolveDirect(entry)
  }

  function addDirect(parsed: ParsedRepository) {
    const repo = addDirectRepo(parsed)
    const entry = reactive<DirectEntry>({ repo, plugin: placeholderFor(repo, 'resolving', '正在识别仓库…'), loading: true })
    directEntries.value = [...directEntries.value.filter(item => item.repo.url !== repo.url), entry]
    void resolveDirect(entry).then(() => { selectedPlugin.value = entry.plugin })
  }

  function removeDirect(id: string) {
    removeDirectRepo(id)
    directEntries.value = directEntries.value.filter(entry => entry.repo.id !== id)
  }
  const keyword = ref('')
  const activeCategory = ref('全部')
  const activeSort = ref<MarketSortKey>('downloads')
  const loading = ref(false)
  const refreshing = ref(false)
  const loadError = ref('')
  const feedbackMessage = ref('')
  const feedbackType = ref<'success' | 'warning' | 'error'>('success')
  const market = ref<PluginMarketResponse | null>(null)
  const selectedPlugin = ref<MarketplacePlugin | null>(null)
  const detailVisible = ref(false)
  const preparingPluginId = ref('')
  const installDialogVisible = ref(false)
  const installPreview = ref<PluginUploadParsedResponse | null>(null)
  const installError = ref('')
  const installConfirming = ref(false)
  const installReplace = ref(false)
  const installEnable = ref(true)

  const sortOptions: Array<{ label: string; value: MarketSortKey }> = [
    { label: '下载数量', value: 'downloads' },
    { label: '发布时间', value: 'publishedAt' },
    { label: 'A-z', value: 'name' }
  ]

  const categoryLabels: Record<string, string> = {
    ai: 'AI',
    utility: '实用工具',
    media: '媒体',
    infrastructure: '基础设施',
    chat: '聊天',
    download: '下载',
    render: '渲染',
    management: '管理',
    integration: '集成',
    game: '游戏',
    development: '开发',
    debug: '调试',
    other: '其他'
  }

  function categoryLabel(category: string) {
    return categoryLabels[category.toLowerCase()] ?? category
  }

  const marketplacePlugins = computed(() => market.value?.plugins ?? [])
  const categories = computed(() => pluginCategories(marketplacePlugins.value))
  const generatedAt = computed(() => formatCatalogTime(market.value?.generatedAt))
  const installDialogTitle = computed(() => installPreview.value ? `确认安装 ${installPreview.value.plugin.name}` : '确认安装插件')
  const installedCount = computed(() => marketplacePlugins.value.filter(plugin => plugin.installed).length)
  const updatableCount = computed(() => marketplacePlugins.value.filter(plugin =>
    plugin.installed && plugin.release.version && compareVersions(plugin.installed.version, plugin.release.version) < 0
  ).length)

  /** Healthy entries need no badge or message; only exceptions are called out. */
  function isHealthy(plugin: MarketplacePlugin) {
    return healthTone(plugin.health.status) === 'healthy'
  }

  const filteredPlugins = computed(() => {
    const query = keyword.value.trim().toLowerCase()
    const filtered = marketplacePlugins.value.filter(plugin => {
      const matchCategory = matchesPluginCategory(plugin, activeCategory.value)
      const native = nativeInfo(plugin)
      const searchable = [
        plugin.id,
        plugin.kind,
        plugin.name,
        plugin.description,
        plugin.category,
        plugin.repository,
        plugin.license,
        pluginScope(plugin).text,
        ...(native ? ['native 原生依赖', native.sources, native.packages, ...native.systems, ...native.rids] : []),
        formatCompatibility(plugin),
        plugin.release.version ?? '',
        plugin.health.status,
        plugin.health.message,
        ...plugin.authors.map(author => author.name)
      ]
      return matchCategory && (!query || searchable.some(value => value.toLowerCase().includes(query)))
    })

    return [...filtered].sort((left, right) => {
      if (activeSort.value === 'downloads') return (right.release.downloadCount ?? 0) - (left.release.downloadCount ?? 0)
      if (activeSort.value === 'publishedAt') return (right.release.publishedAt ?? '').localeCompare(left.release.publishedAt ?? '')
      return left.name.localeCompare(right.name, 'en', { sensitivity: 'base' })
    })
  })

  let generation = 0
  function syncNativeRefresh() {
    if (!activeSource.value.url) void loadMarketplacePlugins()
  }
  onMounted(() => window.addEventListener('shirobot-market-ready', syncNativeRefresh))
  onUnmounted(() => {
    generation++
    window.removeEventListener('shirobot-market-ready', syncNativeRefresh)
  })

  async function loadMarketplacePlugins(forceRefresh = false) {
    const request = ++generation
    const source = activeSource.value.url
    if (forceRefresh) refreshing.value = true
    loading.value = true
    loadError.value = ''
    try {
      const response = await getPluginMarketPlugins(forceRefresh, source).catch(async error => {
        if (forceRefresh || market.value || error?.status !== 503) throw error
        await new Promise(resolve => setTimeout(resolve, 1200))
        if (request !== generation || source !== activeSource.value.url) throw error
        return getPluginMarketPlugins(true, source)
      })
      if (request !== generation || source !== activeSource.value.url) return
      applyMarketplace(response)
    } catch (error) {
      if (request !== generation || source !== activeSource.value.url) return
      loadError.value = getApiErrorMessage(error, '插件市场加载失败')
    } finally {
      if (request === generation) {
        loading.value = false
        refreshing.value = false
      }
    }
  }

  function applyMarketplace(response: PluginMarketResponse) {
    market.value = response
    if (selectedPlugin.value)
      selectedPlugin.value = response.plugins.find(plugin => plugin.id === selectedPlugin.value?.id) ?? null
    if (!categories.value.includes(activeCategory.value))
      activeCategory.value = '全部'
  }

  function applyDashboardRefresh() {
    const latest = dashboardMarketplace.value
    if (latest && latest.baseUrl === getSessionBaseUrl() && latest.source === activeSource.value.url) {
      applyMarketplace(latest.response)
      loadError.value = ''
    }
  }
  watch(dashboardMarketplace, applyDashboardRefresh)

  function refreshMarketplacePlugins() {
    if (loading.value) return
    void loadMarketplacePlugins(true)
    resolveAllDirect()
  }

  /** Repository the current catalog comes from: what the backend reports, else what we asked for. */
  const sourceRepository = computed(() =>
    market.value?.source?.repository || market.value?.source?.url || activeSource.value.url
  )

  function selectSource(id: string) {
    const next = sources.value.find(source => source.id === id)
    if (!next || next.id === activeSource.value.id) return
    activeSource.value = next
    setActiveCatalogSource(next.id)
    market.value = null
    void loadMarketplacePlugins(true)
  }

  function addSource(name: string, url: string) {
    const source = addCatalogSource(name, url)
    sources.value = listCatalogSources()
    selectSource(source.id)
  }

  function removeSource(id: string) {
    removeCatalogSource(id)
    sources.value = listCatalogSources()
    if (activeSource.value.id === id) {
      activeSource.value = sources.value[0]
      setActiveCatalogSource(activeSource.value.id)
      void loadMarketplacePlugins(true)
    }
  }

  function showPluginDetails(plugin: MarketplacePlugin) {
    selectedPlugin.value = plugin
    detailVisible.value = true
  }

  async function preparePluginInstall(plugin: MarketplacePlugin) {
    if (!canInstallPlugin(plugin) || preparingPluginId.value) return

    if (plugin.installed && compareVersions(plugin.installed.version, plugin.release.version!) > 0) {
      try {
        await ElMessageBox.confirm(
          `已安装版本 ${plugin.installed.version} 高于市场版本 ${plugin.release.version}，继续将执行降级。`,
          '确认降级安装',
          { type: 'warning', confirmButtonText: '继续降级', cancelButtonText: '取消' }
        )
      } catch {
        return
      }
    }

    detailVisible.value = false
    feedbackMessage.value = ''
    installError.value = ''
    preparingPluginId.value = plugin.id
    try {
      const preview = await prepareGithubPluginInstall(plugin.repository, plugin.release.asset!, plugin.release.nativeAsset)
      installPreview.value = preview
      installReplace.value = preview.conflict?.exists ? preview.conflict.action === 'replace' : false
      // An update keeps the plugin as it was: a disabled one stays disabled unless the owner turns it on here.
      installEnable.value = preview.conflict?.installed_enabled ?? true
      installDialogVisible.value = true
    } catch (error) {
      feedbackType.value = 'error'
      feedbackMessage.value = getApiErrorMessage(error, '插件安装准备失败')
    } finally {
      preparingPluginId.value = ''
    }
  }

  async function setInstallDialogVisible(visible: boolean) {
    installDialogVisible.value = visible
    if (visible || !installPreview.value) return

    const uploadId = installPreview.value.upload_id
    installPreview.value = null
    installError.value = ''
    try {
      await cancelPluginUpload(uploadId)
    } catch (error) {
      console.error('Plugin market preview cleanup failed', error)
    }
  }

  async function confirmMarketInstall() {
    if (!installPreview.value) return

    installConfirming.value = true
    installError.value = ''
    try {
      const response = await confirmPluginUpload(installPreview.value.upload_id, {
        replace: installReplace.value,
        enable: installEnable.value
      })
      if (!response.success) {
        installError.value = '插件安装失败'
        return
      }

      installPreview.value = null
      installDialogVisible.value = false
      feedbackType.value = response.pending_restart ? 'warning' : 'success'
      feedbackMessage.value = response.message || '插件安装成功'
      if (response.pending_restart && response.message) void offerRestartForStagedUpdate(response.message)
      options.onInstalled?.()
      await loadMarketplacePlugins()
    } catch (error) {
      installError.value = getApiErrorMessage(error, '插件确认安装失败')
    } finally {
      installConfirming.value = false
    }
  }

  /**
   * 全部更新: installs each newer release one after another without the per-plugin dialog. Each update replaces the
   * installed copy and keeps it enabled or disabled as it was; a failure skips just that plugin.
   */
  const updatingAll = ref(false)
  async function updateAllPlugins(updates: MarketplacePlugin[]) {
    if (updatingAll.value || preparingPluginId.value || !updates.length) return
    updatingAll.value = true
    feedbackMessage.value = ''
    const failed: string[] = []
    let updated = 0
    let restartMessage = ''
    try {
      for (const plugin of updates) {
        if (!canInstallPlugin(plugin)) continue
        preparingPluginId.value = plugin.id
        let uploadId = ''
        try {
          const preview = await prepareGithubPluginInstall(plugin.repository, plugin.release.asset!, plugin.release.nativeAsset)
          uploadId = preview.upload_id
          const response = await confirmPluginUpload(preview.upload_id, {
            replace: Boolean(preview.conflict?.exists),
            enable: preview.conflict?.installed_enabled ?? true
          })
          uploadId = ''
          if (!response.success) throw new Error('插件安装失败')
          updated++
          if (response.pending_restart && response.message) restartMessage = response.message
        } catch (error) {
          failed.push(`${plugin.name}：${getApiErrorMessage(error, '更新失败')}`)
          if (uploadId) try { await cancelPluginUpload(uploadId) } catch { /* Cleanup is best effort. */ }
        }
      }
    } finally {
      preparingPluginId.value = ''
      updatingAll.value = false
    }
    feedbackType.value = failed.length ? 'error' : restartMessage ? 'warning' : 'success'
    feedbackMessage.value = failed.length
      ? `已更新 ${updated} 个插件，${failed.length} 个失败：${failed.join('；')}`
      : `已更新 ${updated} 个插件${restartMessage ? '，部分需要重启宿主后生效' : ''}。`
    if (updated) options.onInstalled?.()
    await loadMarketplacePlugins()
    if (restartMessage) void offerRestartForStagedUpdate(restartMessage)
  }

  function formatAuthors(plugin: MarketplacePlugin) {
    return plugin.authors.map(author => author.name).join('、') || 'Unknown'
  }

  function formatDownloads(value: number | null) {
    if (value === null) return '—'
    return new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
  }

  function formatSize(value: number) {
    if (value < 1024) return `${value} B`
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
    return `${(value / 1024 / 1024).toFixed(1)} MB`
  }

  function formatDate(value: string | null) {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value || '—'
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  }

  function healthTone(status: string) {
    const normalized = status.toLowerCase()
    if (['available', 'healthy', 'ok', 'passing', 'normal'].includes(normalized)) return 'healthy'
    if (['warning', 'degraded', 'stale', 'no-release', 'asset-missing', 'asset-ambiguous'].includes(normalized)) return 'warning'
    if (['error', 'unhealthy', 'failed', 'blocked'].includes(normalized)) return 'error'
    return 'unknown'
  }

  function healthLabel(status: string) {
    return {
      healthy: '健康',
      ok: '正常',
      passing: '正常',
      normal: '正常',
      available: '可用',
      warning: '警告',
      resolving: '识别中',
      'no-release': '无合规发布',
      'asset-missing': '缺少插件包',
      degraded: '降级',
      stale: '过期',
      error: '异常',
      unhealthy: '异常',
      failed: '失败',
      blocked: '阻止'
    }[status.toLowerCase()] ?? status
  }

  function installButtonLabel(plugin: MarketplacePlugin) {
    if (abiRejection(plugin)) return 'ABI 不兼容'
    if (!canInstallPlugin(plugin)) return plugin.deprecated ? '已弃用' : '不可安装'
    if (!plugin.installed) return '安装'
    const comparison = compareVersions(plugin.installed.version, plugin.release.version!)
    if (comparison === 0) return '重新安装'
    return comparison > 0 ? '降级安装' : '更新'
  }

  function canInstallPlugin(plugin: MarketplacePlugin) {
    return !plugin.deprecated
      && !abiRejection(plugin)
      && plugin.health.status === 'available'
      && Boolean(plugin.repository && plugin.release.version && plugin.release.asset?.url && plugin.release.asset.digest)
  }

  function formatCompatibility(plugin: MarketplacePlugin) {
    return [formatContractCompatibility(plugin.compatibility), abiRejection(plugin)].filter(Boolean).join(' · ')
  }

  onMounted(() => {
    void apiRequest<Record<string, string>>('/api/v1/plugins/contract-abi')
      .then(versions => { hostAbi.value = versions })
      .catch(() => { hostAbi.value = null })
    void loadMarketplacePlugins().then(applyDashboardRefresh)
    resolveAllDirect()
  })

  return {
    directEntries,
    addDirect,
    removeDirect,
    sources,
    activeSource,
    sourceRepository,
    selectSource,
    addSource,
    removeSource,
    keyword,
    activeCategory,
    activeSort,
    loading,
    refreshing,
    loadError,
    feedbackMessage,
    feedbackType,
    selectedPlugin,
    detailVisible,
    preparingPluginId,
    installDialogVisible,
    installPreview,
    installError,
    installConfirming,
    installReplace,
    installEnable,
    installDialogTitle,
    installedCount,
    updatableCount,
    isHealthy,
    sortOptions,
    categories,
    generatedAt,
    marketplacePlugins,
    filteredPlugins,
    refreshMarketplacePlugins,
    showPluginDetails,
    preparePluginInstall,
    updatingAll,
    updateAllPlugins,
    setInstallDialogVisible,
    confirmMarketInstall,
    formatAuthors,
    formatDownloads,
    formatSize,
    formatDate,
    healthTone,
    healthLabel,
    installButtonLabel,
    canInstallPlugin,
    formatCompatibility,
    categoryLabel
  }
}
