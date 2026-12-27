<template>
  <div class="hub">
    <RestartNotice scope="plugin" />
    <div v-if="installed.draggingPluginFile.value" class="plugin-file-drop-hint" role="status">
      <MdIcon name="upload" />
      <strong>松开即可上传插件</strong>
      <span>支持 .dll / .zip，解析后确认安装</span>
    </div>

    <!-- Centered 1520px M3 two-column layout matching Overview & Logs continuity -->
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

        <!-- Secondary side-stack card: mirrors Overview's left-column status/update rhythm -->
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

      <!-- Right main column stack: primary panel (hugs content) + discover preview card -->
      <div class="hub-main-stack">
        <section v-swap="activeView" class="hub-panel panel">
      <!-- ==================== VIEW 1: 已安装 ==================== -->
      <template v-if="activeView === 'installed'">
        <HubFilterChips
          group-id="installed-status"
          label="已安装筛选"
          :items="installedFilterChips"
          :model-value="installedFilter"
          :summary="`${installedList.length} 个插件`"
          @update:model-value="installedFilter = $event as InstalledFilter"
        />

        <p v-if="installed.loadError.value" class="list-note">{{ installed.loadError.value }}</p>

        <Transition :css="false" @enter="rowEnter" @leave="rowLeave">
          <div v-if="attentionList.length" class="list-group">
            <h3 class="list-label">需要处理<span class="mono">{{ attentionList.length }}</span></h3>
            <TransitionGroup tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
              <li v-for="{ plugin, entry, kind, reason } in attentionList" :key="plugin.id" :class="{ selected: installed.selectedPlugin.value?.id === plugin.id && detailOpen }">
                <div class="plugin-row">
                  <button
                    type="button"
                    class="row-main"
                    :class="{ selected: installed.selectedPlugin.value?.id === plugin.id && detailOpen }"
                    @click="openInstalledDetail(plugin)"
                  >
                    <span class="row-icon" :class="kind" aria-hidden="true">
                      <MdIcon :name="kind === 'error' ? 'error' : 'arrow_upward'" />
                    </span>

                    <span class="row-identity">
                      <span class="row-title-line">
                        <strong>{{ plugin.name }}</strong>
                        <span class="meta-chip mono" :class="plugin.hasUpdate ? 'update' : 'version'">
                          v{{ plugin.version }}<template v-if="plugin.hasUpdate"> → {{ plugin.latestVersion }}</template>
                        </span>
                        <span v-if="plugin.category" class="meta-chip category">{{ plugin.category }}</span>
                      </span>
                      <small class="row-desc" :class="{ 'is-error': kind === 'error' }">{{ reason }}</small>
                      <PluginScopeLine :plugin="entry" />
                    </span>

                    <span class="row-center-meta" aria-hidden="true">
                      <span v-if="repoOf(plugin, entry)" class="center-repo mono" :title="repoOf(plugin, entry)">
                        <GitHubIcon class="col-icon repo-svg" /><span>{{ repoOf(plugin, entry) }}</span>
                      </span>
                      <span v-if="entry?.release.downloadCount || entry?.release.publishedAt" class="center-stats mono">
                        <span v-if="entry?.release.downloadCount" class="stat-item">
                          <MdIcon name="download" class="col-icon" />{{ market.formatDownloads(entry.release.downloadCount) }}
                        </span>
                        <span v-if="entry?.release.downloadCount && entry?.release.publishedAt" class="sep">·</span>
                        <span v-if="entry?.release.publishedAt">{{ market.formatDate(entry.release.publishedAt) }}</span>
                      </span>
                    </span>
                  </button>

                  <div class="row-actions">
                    <button
                      v-if="plugin.hasUpdate && entry && market.canInstallPlugin(entry)"
                      type="button"
                      class="md-button tonal compact row-update-btn"
                      :disabled="Boolean(market.preparingPluginId.value || market.updatingAll.value || market.installConfirming.value || installed.hostOperation.value)"
                      :aria-label="`更新 ${plugin.name} 到 v${plugin.latestVersion}`"
                      :title="`更新到 v${plugin.latestVersion}`"
                      @click.stop="market.preparePluginInstall(entry)"
                    >
                      <MdIcon name="arrow_upward" />
                      <span>{{ market.preparingPluginId.value === entry.id ? '准备中' : '更新' }}</span>
                    </button>
                    <button
                      type="button"
                      class="row-config-btn"
                      :aria-label="`配置 ${plugin.name}`"
                      title="配置"
                      @click.stop="openConfig(plugin)"
                    >
                      <MdIcon name="settings" />
                    </button>
                    <el-switch
                      class="row-switch"
                      :model-value="plugin.status === 'enabled'"
                      :disabled="installed.isPluginToggleLocked(plugin)"
                      :aria-label="`${plugin.status === 'enabled' ? '停用' : '启用'} ${plugin.name}`"
                      @change="(value: string | number | boolean) => installed.togglePlugin(plugin, Boolean(value))"
                    />
                  </div>
                </div>
              </li>
            </TransitionGroup>
          </div>
        </Transition>

        <template v-if="regularList.length">
          <h3 class="list-label">{{ attentionList.length ? '其他插件' : '全部插件' }}<span class="mono">{{ regularList.length }}</span></h3>
          <TransitionGroup tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
            <li v-for="{ plugin, entry } in regularList" :key="plugin.id" :class="{ selected: installed.selectedPlugin.value?.id === plugin.id && detailOpen }">
              <div class="plugin-row">
                <button
                  type="button"
                  class="row-main"
                  :class="{ selected: installed.selectedPlugin.value?.id === plugin.id && detailOpen }"
                  @click="openInstalledDetail(plugin)"
                >
                  <span class="row-icon" :class="plugin.status === 'enabled' ? 'regular' : 'muted'" aria-hidden="true">
                    <MdIcon :name="plugin.status === 'enabled' ? 'extension' : 'pause'" />
                  </span>

                  <span class="row-identity">
                    <span class="row-title-line">
                      <strong>{{ plugin.name }}</strong>
                      <span class="meta-chip mono" :class="plugin.hasUpdate ? 'update' : 'version'">
                        v{{ plugin.version }}<template v-if="plugin.hasUpdate"> → {{ plugin.latestVersion }}</template>
                      </span>
                      <span v-if="plugin.category" class="meta-chip category">{{ plugin.category }}</span>
                    </span>
                    <small class="row-desc">{{ plugin.description }}</small>
                    <PluginScopeLine :plugin="entry" />
                  </span>

                  <span class="row-center-meta" aria-hidden="true">
                    <span v-if="repoOf(plugin, entry)" class="center-repo mono" :title="repoOf(plugin, entry)">
                      <GitHubIcon class="col-icon repo-svg" /><span>{{ repoOf(plugin, entry) }}</span>
                    </span>
                    <span v-if="entry?.release.downloadCount || entry?.release.publishedAt" class="center-stats mono">
                      <span v-if="entry?.release.downloadCount" class="stat-item">
                        <MdIcon name="download" class="col-icon" />{{ market.formatDownloads(entry.release.downloadCount) }}
                      </span>
                      <span v-if="entry?.release.downloadCount && entry?.release.publishedAt" class="sep">·</span>
                      <span v-if="entry?.release.publishedAt">{{ market.formatDate(entry.release.publishedAt) }}</span>
                    </span>
                  </span>
                </button>

                <div class="row-actions">
                  <button
                    type="button"
                    class="row-config-btn"
                    :aria-label="`配置 ${plugin.name}`"
                    title="配置"
                    @click.stop="openConfig(plugin)"
                  >
                    <MdIcon name="settings" />
                  </button>
                  <el-switch
                    class="row-switch"
                    :model-value="plugin.status === 'enabled'"
                    :disabled="installed.isPluginToggleLocked(plugin)"
                    :aria-label="`${plugin.status === 'enabled' ? '停用' : '启用'} ${plugin.name}`"
                    @change="(value: string | number | boolean) => installed.togglePlugin(plugin, Boolean(value))"
                  />
                </div>
              </div>
            </li>
          </TransitionGroup>
        </template>

        <div v-else-if="!installedList.length" class="list-empty">
          <MdIcon name="extension" />
          <strong>{{ keyword ? '没有匹配的插件' : installedFilter !== 'all' ? '当前筛选下没有插件' : '还没有安装插件' }}</strong>
          <button v-if="installedFilter !== 'all' && !keyword" type="button" class="md-button outlined compact" @click="installedFilter = 'all'">查看全部</button>
          <button v-else-if="!keyword" type="button" class="md-button filled compact" @click="selectView('market')">去发现插件</button>
        </div>
      </template>

      <!-- ==================== VIEW 2: 插件市场 ==================== -->
      <template v-else-if="activeView === 'market'">
        <!-- Row 1: Catalog source tabs + repo meta & refresh -->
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
                    @click="selectCatalog(entry.sourceId, entry.groupId)"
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
                    @click.stop="market.removeSource(entry.sourceId)"
                  >
                    <MdIcon name="close" />
                  </button>
                </div>
              </template>

              <button
                v-if="CUSTOM_MARKET_SOURCES_ENABLED"
                type="button"
                class="filter-chip add-chip"
                @click="openAddSource('catalog')"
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
            <span v-if="market.marketplacePlugins.value.length && market.generatedAt.value" class="list-head-time mono">
              {{ market.generatedAt.value }}
            </span>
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
          </div>
        </header>

        <!-- Row 2: Calm single-line filter strip (Platform pills on left | Category & Sort selects on right) -->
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
              @click="modelFilter = filter.id"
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
              <el-select v-model="market.activeCategory.value" class="compact-select" aria-label="插件分类">
                <el-option
                  v-for="category in catalogCategories"
                  :key="category"
                  :label="category === '全部' ? '全部分类' : market.categoryLabel(category)"
                  :value="category"
                />
              </el-select>
            </div>
            <div class="inline-select">
              <span class="inline-select-label">排序</span>
              <el-select v-model="market.activeSort.value" class="compact-select" aria-label="排序方式">
                <el-option v-for="option in market.sortOptions" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
            </div>
          </div>
        </div>

        <p v-if="market.loadError.value" class="list-note">{{ market.loadError.value }}</p>

        <!-- Unified 2-column M3 card grid -->
        <div v-if="discoverList.length" class="market-grid">
          <button
            v-for="plugin in discoverList"
            :key="plugin.id"
            type="button"
            class="market-card"
            :class="{ selected: market.selectedPlugin.value?.id === plugin.id && detailOpen }"
            @click="openMarketDetail(plugin)"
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
                  <span v-if="plugin.category" class="meta-chip category">{{ market.categoryLabel(plugin.category) }}</span>
                </div>
                <div class="market-card-author">
                  <span>{{ market.formatAuthors(plugin) }}</span>
                </div>
              </div>

              <span v-if="plugin.installed" class="market-badge installed">已安装</span>
              <span v-else class="market-downloads mono">
                <MdIcon name="download" class="col-icon" />{{ market.formatDownloads(plugin.release.downloadCount) }}
              </span>
            </div>

            <p class="market-card-desc">{{ plugin.description }}</p>

            <div class="market-card-foot">
              <PluginScopeLine :plugin="plugin" />
              <span v-if="plugin.release.publishedAt" class="market-card-date mono">
                {{ market.formatDate(plugin.release.publishedAt) }}
              </span>
            </div>
          </button>
        </div>
        <div v-else-if="!market.loading.value" class="list-empty">
          <MdIcon name="search" />
          <strong>{{ discoverEmptyText }}</strong>
        </div>
      </template>

      <!-- ==================== VIEW 3: 单个仓库 ==================== -->
      <template v-else>
        <header class="direct-head">
          <div class="direct-head-text">
            <strong>单个插件仓库</strong>
            <small>不经过目录，按 Shirobot Release 规则直接识别 GitHub / Gitea / 自建仓库</small>
          </div>
          <div class="direct-head-actions">
            <button
              v-if="CUSTOM_MARKET_SOURCES_ENABLED"
              type="button"
              class="md-button outlined compact"
              @click="openAddSource('repo')"
            >
              <MdIcon name="add" /><span>添加仓库</span>
            </button>
            <button
              type="button"
              class="md-button outlined icon-only compact"
              aria-label="重新识别全部仓库"
              title="重新识别全部仓库"
              @click="market.refreshMarketplacePlugins"
            >
              <MdIcon name="refresh" />
            </button>
          </div>
        </header>

        <TransitionGroup v-if="directList.length" tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
          <li v-for="entry in directList" :key="entry.repo.id" :class="{ selected: market.selectedPlugin.value?.repository === entry.plugin.repository && detailOpen }">
            <div class="plugin-row">
              <button
                type="button"
                class="row-main direct-row-main"
                :class="{ selected: market.selectedPlugin.value?.repository === entry.plugin.repository && detailOpen }"
                @click="openMarketDetail(entry.plugin)"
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
                  @click.stop="market.removeDirect(entry.repo.id)"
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
          <button v-if="!keyword && CUSTOM_MARKET_SOURCES_ENABLED" type="button" class="md-button outlined compact" @click="openAddSource('repo')">
            <MdIcon name="add" />添加仓库
          </button>
        </div>
      </template>
        </section>
      </div>
    </div>

    <!-- Centered modal detail dialog: clean Config (vertical category panel + form) or Detail view -->
    <el-dialog
      v-model="detailOpen"
      class="hub-detail-dialog"
      :width="detailKind === 'installed' && selectedInstalledPlugin && detailMode === 'config' ? 'min(980px, 94vw)' : 'min(560px, 92vw)'"
      align-center
      :show-close="false"
      append-to-body
    >
      <div v-swap="detailSwapKey" class="dialog-shell">
        <header class="dialog-header">
          <div v-if="detailKind === 'installed' && selectedInstalledPlugin" class="dialog-head-info">
            <span
              class="dialog-head-icon"
              :class="selectedInstalledPlugin.status === 'error' ? 'error' : selectedInstalledPlugin.hasUpdate ? 'update' : selectedInstalledPlugin.status === 'enabled' ? 'regular' : 'muted'"
              aria-hidden="true"
            >
              <MdIcon :name="selectedInstalledPlugin.status === 'error' ? 'error' : selectedInstalledPlugin.hasUpdate ? 'arrow_upward' : selectedInstalledPlugin.status === 'enabled' ? 'extension' : 'pause'" />
            </span>
            <div class="dialog-head-text">
              <div class="dialog-head-title-row">
                <h2>{{ selectedInstalledPlugin.name }}</h2>
                <span class="dialog-ver-chip mono">v{{ selectedInstalledPlugin.version }}</span>
                <span
                  class="dialog-status-chip"
                  :class="selectedInstalledPlugin.status === 'enabled' ? 'success' : selectedInstalledPlugin.status === 'error' ? 'error' : 'neutral'"
                >
                  {{ installed.statusText(selectedInstalledPlugin.status) }}
                </span>
              </div>
              <p>{{ selectedInstalledPlugin.author }}<span class="sep">·</span>{{ selectedInstalledPlugin.category }}</p>
            </div>
          </div>
          <div v-else-if="market.selectedPlugin.value" class="dialog-head-info">
            <span class="dialog-head-icon regular" aria-hidden="true"><MdIcon name="extension" /></span>
            <div class="dialog-head-text">
              <div class="dialog-head-title-row">
                <h2>{{ market.selectedPlugin.value.name }}</h2>
              </div>
              <p>{{ activeView === 'direct' ? '直接添加的仓库' : catalogTitle }}</p>
            </div>
          </div>
          <span v-else></span>

          <div class="dialog-head-actions">
            <div v-if="detailKind === 'installed' && selectedInstalledPlugin" class="dialog-mode-tabs" role="tablist" aria-label="切换视图">
              <button
                type="button"
                role="tab"
                class="dialog-mode-tab"
                :class="{ active: detailMode === 'config' }"
                :aria-selected="detailMode === 'config'"
                @click="detailMode = 'config'"
              >配置</button>
              <button
                type="button"
                role="tab"
                class="dialog-mode-tab"
                :class="{ active: detailMode === 'detail' }"
                :aria-selected="detailMode === 'detail'"
                @click="detailMode = 'detail'"
              >详情</button>
            </div>
            <button type="button" class="drawer-close-btn" aria-label="关闭详情" @click="detailOpen = false">
              <MdIcon name="close" />
            </button>
          </div>
        </header>

        <template v-if="detailKind === 'installed' && selectedInstalledPlugin">
          <div v-if="detailMode === 'config'" class="dialog-config-body" aria-label="插件配置">
            <InlinePluginConfig
              :key="selectedInstalledPlugin.id"
              :plugin-id="selectedInstalledPlugin.id"
              :plugin-name="selectedInstalledPlugin.name"
              :plugin-version="selectedInstalledPlugin.version"
            >
              <template v-if="installed.pluginActions.value.length" #side-actions>
                <div class="inline-plugin-actions">
                  <p class="inline-plugin-actions-label">快捷操作</p>
                  <button
                    v-for="action in installed.pluginActions.value"
                    :key="action.id"
                    type="button"
                    class="md-button tonal compact"
                    :disabled="(Boolean(installed.runningPluginActionId.value) && installed.runningPluginActionId.value !== action.id) || Boolean(installed.hostOperation.value)"
                    :aria-busy="installed.runningPluginActionId.value === action.id"
                    :title="action.description || undefined"
                    @click="installed.executePluginAction(selectedInstalledPlugin, action)"
                  >
                    {{ installed.runningPluginActionId.value === action.id ? '执行中…' : action.label }}
                  </button>
                </div>
              </template>
            </InlinePluginConfig>
          </div>
          <div v-else class="dialog-single-body">
            <InstalledDetail
              :plugin="selectedInstalledPlugin"
              :market-plugin="installedMarketPlugin"
              :published-at="installedMarketPlugin ? market.formatDate(installedMarketPlugin.release.publishedAt) : ''"
              :compatibility="installedMarketPlugin ? market.formatCompatibility(installedMarketPlugin) : '—'"
              :status-text="installed.statusText"
              :toggle-locked="selectedInstalledPlugin ? installed.isPluginToggleLocked(selectedInstalledPlugin) : true"
              :actions="installed.pluginActions.value"
              :actions-loading="installed.pluginActionsLoading.value"
              :actions-error="installed.pluginActionsError.value"
              :running-action-id="installed.runningPluginActionId.value"
              :host-operation="market.preparingPluginId.value ? 'update' : installed.hostOperation.value"
              :can-update="Boolean(installedMarketPlugin && market.canInstallPlugin(installedMarketPlugin))"
              @open-config="detailMode = 'config'"
              @retry="installed.togglePlugin($event, true)"
              @action="installed.executePluginAction"
              @update="preparePluginUpdate"
              @delete="installed.deletePlugin"
            />
          </div>
        </template>
        <div v-else-if="market.selectedPlugin.value" class="dialog-single-body">
          <MarketDetail
            :plugin="market.selectedPlugin.value"
            :authors="market.formatAuthors(market.selectedPlugin.value)"
            :category="market.categoryLabel(market.selectedPlugin.value.category)"
            :published-at="market.formatDate(market.selectedPlugin.value.release.publishedAt)"
            :compatibility="market.formatCompatibility(market.selectedPlugin.value)"
            :healthy="market.isHealthy(market.selectedPlugin.value)"
            :health-label="market.healthLabel(market.selectedPlugin.value.health.status)"
            :installable="market.canInstallPlugin(market.selectedPlugin.value)"
            :install-label="market.installButtonLabel(market.selectedPlugin.value)"
            :preparing="Boolean(market.preparingPluginId.value)"
            :origin="activeView === 'direct' ? '直接添加的仓库' : catalogTitle"
            @install="market.preparePluginInstall"
          />
        </div>
        <div v-if="!detailHasContent" class="list-empty">
          <MdIcon name="extension" />
          <strong>{{ activeView !== 'installed' && !activeDiscoverPlugins.length ? '这里暂时没有可安装的插件' : '选择一个插件查看详情' }}</strong>
        </div>
      </div>
    </el-dialog>

    <!-- Local upload (installed composable) -->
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

    <!-- Install from catalog (market composable) -->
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

    <!-- Config workspace: edit in place; /plugins?config=<id> opens it for that plugin -->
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
import { LayoutGroup, motion } from 'motion-v'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { rowEnter, rowLeave, vSwap } from '../../features/motion'
import { SPRING_PILL } from '../../features/motionPresets'
import RestartNotice from '../../layout/components/RestartNotice.vue'
import AutoUpdateToggle from '../../components/AutoUpdateToggle.vue'
import GitHubIcon from '../../components/GitHubIcon.vue'
import HubFilterChips, { type HubFilterChip } from '../../components/hub/HubFilterChips.vue'
import HubNavRail, { type HubNavItem } from '../../components/hub/HubNavRail.vue'
import HubSideCard from '../../components/hub/HubSideCard.vue'
import MdIcon from '../../components/MdIcon.vue'
import SiteIcon from '../../components/SiteIcon.vue'
import type { MarketplacePlugin } from '../../api'
import {
  CUSTOM_MARKET_SOURCES_ENABLED,
  githubRepoOf,
  isOfficialPluginRepository,
  repoHostLabel,
  type ParsedRepository,
  type SourceType
} from '../../features/plugins/catalogSources'
import type { Plugin } from '../../features/plugins/types'
import { findPluginMarketEntry, withMarketRelease, withPluginUpdate } from '../../features/plugins/updates'
import {
  matchesCatalogGroup, matchesPluginModel, pluginCatalogGroups, pluginModelFilters, pluginCategories,
  type PluginCatalogGroup
} from '../../features/plugins/marketCatalog'
import PluginUploadDialog from '../plugin/components/PluginUploadDialog.vue'
import { usePluginsPage } from '../plugin/Plugins'
import { usePluginMarketPage, type DirectEntry } from '../pluginMarket/PluginMarket'
import PluginConfigDialog from '../pluginConfig/components/PluginConfigDialog.vue'
import AddSourceDialog from './components/AddSourceDialog.vue'
import InstalledDetail from './components/InstalledDetail.vue'
import InlinePluginConfig from './components/InlinePluginConfig.vue'
import MarketDetail from './components/MarketDetail.vue'
import PluginScopeLine from './components/PluginScopeLine.vue'

type HubTab = 'installed' | 'discover'
type HubView = 'installed' | 'market' | 'direct'
type InstalledFilter = 'all' | 'attention' | 'enabled' | 'disabled'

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

function formatRepoShort(repository?: string) {
  if (!repository) return ''
  return repository.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')
}

function repoOf(plugin: Plugin, entry?: { repository?: string } | null) {
  return formatRepoShort(entry?.repository || plugin.repo)
}

function isOfficialPlugin(plugin: MarketplacePlugin) {
  return isOfficialPluginRepository(plugin.repository)
}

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

const installedList = computed(() => installed.filteredInstalled.value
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

const catalogTabEntries = computed(() => market.sources.value.flatMap(source => {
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
  if (!market.keyword.value && market.activeCategory.value === '全部')
    return '当前平台下暂无插件'
  return '没有匹配的插件'
})

type AttentionPluginItem = {
  plugin: Plugin
  entry: (typeof installedList.value)[number]['entry']
  kind: 'error' | 'update'
  reason: string
}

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
const regularList = computed(() => installedList.value.filter(item => !attentionIds.value.has(item.plugin.id)))

// ---------- 已安装: config workspace ----------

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

// ---------- 发现: catalog & direct repo actions ----------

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

function directTone(entry: DirectEntry) {
  if (entry.loading) return 'neutral'
  if (entry.plugin.installed) return 'primary'
  return market.isHealthy(entry.plugin) ? 'success' : entry.plugin.health.status === 'error' ? 'error' : 'warning'
}

function directStatus(entry: DirectEntry) {
  if (entry.loading) return '识别中'
  if (entry.plugin.installed) return '已安装'
  return market.isHealthy(entry.plugin) ? '可安装' : market.healthLabel(entry.plugin.health.status)
}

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

<style scoped src="./PluginsHub.css"></style>
