<template>
  <div class="hub">
    <RestartNotice scope="adapter" />
    <div v-if="installed.draggingAdapterFile.value" class="plugin-file-drop-hint" role="status">
      <MdIcon name="upload" />
      <strong>松开即可上传适配器</strong>
      <span>支持 .dll / .zip，解析后确认安装</span>
    </div>

    <!-- Centered 1520px M3 two-column layout matching Overview, Plugins & Logs continuity -->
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

        <!-- Secondary side-stack card: mirrors Overview & Plugins left-column rhythm -->
        <HubSideCard v-if="activeView === 'installed'" title="更新管理" icon="arrow_upward" aria-label="适配器更新管理">
          <AutoUpdateToggle
            kind="adapters"
            noun="适配器"
            compact
            :update-count="adapterUpdateCount"
            :checking="market.loading.value"
            :updating="market.updatingAll.value"
            @check="market.refresh"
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

      <!-- Right main column stack: primary panel (hugs content) + optional discover preview card -->
      <div class="hub-main-stack">
        <section v-swap="activeView" class="hub-panel panel">
        <!-- ==================== VIEW 1: 已安装 (程序集 -> 实例) ==================== -->
        <template v-if="activeView === 'installed'">
          <HubFilterChips
            group-id="adapter-installed"
            label="已安装适配器筛选"
            :items="installedFilterChips"
            :model-value="installedFilter"
            :summary="`${installed.packages.value.length} 个程序集 · ${installed.adapters.value.length} 个实例`"
            @update:model-value="installedFilter = $event as AdapterFilter"
          />

          <p v-if="installed.error.value" class="list-note">{{ installed.error.value }}</p>

          <!-- 需要处理 -->
          <Transition :css="false" @enter="rowEnter" @leave="rowLeave">
            <div v-if="visibleAttention.length" class="list-group">
              <h3 class="list-label">需要处理<span class="mono">{{ visibleAttention.length }}</span></h3>
              <TransitionGroup tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
                <li v-for="item in visibleAttention" :key="`attention-${item.adapter.id}-${item.kind}`">
                  <div class="plugin-row">
                    <button type="button" class="row-main attention-row-main" @click="selectAttention(item)">
                      <span class="row-icon" :class="item.kind" aria-hidden="true">
                        <MdIcon :name="item.kind === 'error' ? 'error' : item.kind === 'update' ? 'arrow_upward' : 'restart_alt'" />
                      </span>
                      <span class="row-identity">
                        <span class="row-title-line">
                          <strong>{{ item.kind === 'update' ? item.adapter.name : item.adapter.name }}</strong>
                          <span class="meta-chip" :class="item.kind === 'error' ? 'error' : item.kind === 'update' ? 'update' : 'warning'">
                            {{ item.kind === 'update' ? '程序集更新' : item.kind === 'error' ? '实例异常' : '待重启' }}
                          </span>
                        </span>
                        <small class="row-desc" :class="{ 'is-error': item.kind === 'error' }">{{ item.reason }}</small>
                      </span>
                      <span class="row-status">查看详情</span>
                    </button>
                  </div>
                </li>
              </TransitionGroup>
            </div>
          </Transition>

          <!-- 适配器程序集与实例 -->
          <template v-if="filteredPackageGroups.length">
            <h3 class="list-label">适配器程序集与实例<span class="mono">{{ filteredPackageGroups.length }}</span></h3>
            <div class="package-groups">
              <article
                v-for="group in filteredPackageGroups"
                :key="group.package.id"
                class="adapter-pkg-card"
                :class="{ selected: detailOpen && detailKind === 'package' && selectedPackage?.id === group.package.id }"
              >
                <div class="adapter-pkg-head">
                  <button
                    type="button"
                    class="pkg-chevron-btn"
                    :aria-expanded="isExpanded(group.package.id)"
                    :aria-label="`${isExpanded(group.package.id) ? '收起' : '展开'} ${group.package.name} 实例列表`"
                    @click="toggleExpand(group.package.id)"
                  >
                    <MdIcon name="expand_more" class="pkg-chevron-icon" :class="{ open: isExpanded(group.package.id) }" />
                  </button>

                  <button
                    type="button"
                    class="adapter-pkg-main"
                    @click="openPackageDetail(group.package)"
                  >
                    <span class="row-icon" :class="packageIconTone(group)" aria-hidden="true">
                      <MdIcon :name="updateFor(group.package) ? 'arrow_upward' : group.package.restartRequired ? 'restart_alt' : 'deployed_code'" />
                    </span>

                    <span class="row-identity">
                      <span class="row-title-line">
                        <strong>{{ group.package.name }}</strong>
                        <span class="meta-chip mono" :class="updateFor(group.package) ? 'update' : 'version'">
                          v{{ group.package.version }}<template v-if="updateFor(group.package)"> → {{ updateFor(group.package)!.version }}</template>
                        </span>
                        <span class="meta-chip category">
                          {{ group.totalInstances }} 个实例<template v-if="group.runningCount"> · {{ group.runningCount }} 运行中</template>
                        </span>
                      </span>
                      <PlatformLine :scope="adapterScope(group.package)" />
                    </span>

                    <span class="row-center-meta" aria-hidden="true">
                      <span v-if="repoOf(group.package, group.marketEntry)" class="center-repo mono" :title="repoOf(group.package, group.marketEntry)">
                        <GitHubIcon class="col-icon repo-svg" /><span>{{ repoOf(group.package, group.marketEntry) }}</span>
                      </span>
                      <span v-if="group.marketEntry?.downloadCount != null || group.marketEntry?.publishedAt" class="center-stats mono">
                        <span v-if="group.marketEntry?.downloadCount != null" class="stat-item">
                          <MdIcon name="download" class="col-icon" />{{ formatDownloads(group.marketEntry.downloadCount) }}
                        </span>
                        <span v-if="group.marketEntry?.downloadCount != null && group.marketEntry?.publishedAt" class="sep">·</span>
                        <span v-if="group.marketEntry?.publishedAt">{{ formatAdapterDate(group.marketEntry.publishedAt) }}</span>
                      </span>
                    </span>
                  </button>

                  <div class="adapter-pkg-actions">
                    <MdSplitButton
                      label="添加实例"
                      icon="add"
                      variant="tonal"
                      size="compact"
                      :title="`为 ${group.package.name} 添加实例`"
                      :menu-label="`${group.package.name} 程序集操作`"
                      :disabled="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
                      :items="packageMenuItems(group)"
                      @primary="installed.openInstance(group.package.id)"
                      @select="key => onPackageMenuSelect(group.package, key)"
                    />
                  </div>
                </div>

                <!-- Concentric nested instances list -->
                <Transition :css="false" @enter="rowEnter" @leave="rowLeave">
                  <div v-if="isExpanded(group.package.id)" class="adapter-instances-wrap">
                    <ul v-if="group.instances.length" class="instance-list">
                      <li
                        v-for="adapter in group.instances"
                        :key="adapter.id"
                        class="instance-item"
                        :class="{ selected: detailOpen && detailKind === 'instance' && installed.selectedId.value === adapter.id }"
                      >
                        <button
                          type="button"
                          class="instance-main"
                          @click="openInstanceDetail(adapter)"
                        >
                          <span class="instance-icon" :class="adapterTone(adapter)" aria-hidden="true">
                            <MdIcon :name="adapter.error ? 'error' : adapter.restartRequired ? 'restart_alt' : adapter.loaded ? 'play_arrow' : 'pause'" />
                          </span>

                          <span class="row-identity">
                            <span class="row-title-line">
                              <strong>{{ adapter.name }}</strong>
                              <span class="meta-chip version mono">{{ adapter.id }}</span>
                              <span class="meta-chip" :class="adapterTone(adapter)">{{ adapterLabel(adapter) }}</span>
                            </span>
                            <small v-if="adapter.error" class="row-desc is-error">{{ adapter.error }}</small>
                            <small v-else-if="adapter.restartRequired" class="row-desc">有待完成的更改，重启宿主后生效</small>
                          </span>
                        </button>

                        <div class="row-actions">
                          <MdSplitButton
                            label="配置"
                            icon="settings"
                            variant="outlined"
                            size="compact"
                            :title="`配置 ${adapter.name}`"
                            :menu-label="`${adapter.name} 实例操作`"
                            :disabled="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
                            :items="instanceMenuItems(adapter)"
                            @primary="openInstanceDetail(adapter)"
                            @select="key => onInstanceMenuSelect(adapter, key)"
                          />
                          <el-switch
                            class="row-switch"
                            :model-value="adapter.loaded"
                            :disabled="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
                            :aria-label="`${adapter.loaded ? '停止' : '启动'} ${adapter.name}`"
                            @change="(value: string | number | boolean) => installed.run(adapter.id, value ? 'start' : 'stop')"
                          />
                        </div>
                      </li>
                    </ul>

                    <div v-else class="instance-empty">
                      <span>此适配器程序集暂无实例，创建实例并填写配置后即可启动连接。</span>
                      <button
                        type="button"
                        class="md-button outlined compact"
                        :disabled="Boolean(installed.operation.value)"
                        @click="installed.openInstance(group.package.id)"
                      >
                        <MdIcon name="add" />添加实例
                      </button>
                    </div>
                  </div>
                </Transition>
              </article>
            </div>
          </template>

          <div v-else-if="!installed.loading.value" class="list-empty">
            <MdIcon name="deployed_code" />
            <strong>{{ keyword ? '没有匹配的适配器或实例' : installedFilter !== 'all' ? '当前筛选下没有适配器' : '还没有安装适配器' }}</strong>
            <button v-if="installedFilter !== 'all' && !keyword" type="button" class="md-button outlined compact" @click="installedFilter = 'all'">查看全部</button>
            <button v-else-if="!keyword" type="button" class="md-button filled compact" @click="selectView('market')">去发现适配器</button>
          </div>
        </template>

        <!-- ==================== VIEW 2: 适配器市场 ==================== -->
        <template v-else-if="activeView === 'market'">
          <header class="market-head">
            <LayoutGroup id="adapter-market-catalog-tabs">
              <div class="chip-strip catalog-strip" role="tablist" aria-label="适配器目录">
                <template v-for="source in market.sources.value" :key="source.id">
                  <div class="catalog-chip-wrap">
                    <button
                      type="button"
                      role="tab"
                      class="filter-chip"
                      :class="{ active: market.activeSource.value.id === source.id }"
                      :aria-selected="market.activeSource.value.id === source.id"
                      @click="selectCatalog(source.id)"
                    >
                      <motion.span
                        v-if="market.activeSource.value.id === source.id"
                        layout-id="adapter-catalog-thumb"
                        class="filter-chip-bg"
                        :transition="SPRING_PILL"
                        aria-hidden="true"
                      />
                      <span class="filter-chip-inner">
                        <MdIcon :name="source.builtIn ? 'verified' : 'folder'" class="chip-icon" />
                        <span>{{ source.name }}</span>
                        <span v-if="market.activeSource.value.id === source.id" class="chip-count mono">{{ market.entries.value.length }}</span>
                      </span>
                    </button>
                    <button
                      v-if="!source.builtIn"
                      type="button"
                      class="catalog-remove-btn"
                      :aria-label="`移除 ${source.name}`"
                      title="移除目录"
                      @click.stop="market.removeSource(source.id)"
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
              <span v-if="market.entries.value.length && market.generatedAt.value" class="list-head-time mono">
                {{ market.generatedAt.value }}
              </span>
              <button
                type="button"
                class="md-button outlined icon-only compact"
                :disabled="market.loading.value"
                aria-label="刷新目录"
                title="刷新目录"
                @click="market.refresh"
              >
                <MdIcon name="refresh" :class="{ spinning: market.loading.value }" />
              </button>
            </div>
          </header>

          <div class="market-filter-bar">
            <div v-if="market.platformFilters.value.length" class="platform-pills" role="group" aria-label="适用平台">
              <button
                v-for="filter in market.platformFilters.value"
                :key="filter.id"
                type="button"
                class="platform-pill"
                :class="{ active: market.activePlatform.value === filter.id }"
                :aria-pressed="market.activePlatform.value === filter.id"
                :title="filter.description"
                @click="market.activePlatform.value = filter.id"
              >
                <MdIcon :name="filter.icon" class="platform-pill-icon" />
                <span>{{ filter.label }}</span>
                <span class="pill-count mono">{{ filter.count }}</span>
              </button>
            </div>
            <span v-else class="market-summary-note">{{ activePlatformLabel }} · {{ discoverList.length }} 个适配器</span>

            <div class="market-selects">
              <div class="inline-select">
                <span class="inline-select-label">排序</span>
                <el-select v-model="market.activeSort.value" class="compact-select" aria-label="排序方式">
                  <el-option v-for="option in market.sortOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </div>
            </div>
          </div>

          <p v-if="market.error.value" class="list-note">{{ market.error.value }}</p>

          <!-- Unified 2-column M3 card grid matching PluginsHub -->
          <div v-if="discoverList.length" class="market-grid">
            <button
              v-for="entry in discoverList"
              :key="entry.id"
              type="button"
              class="market-card"
              :class="{ selected: detailOpen && detailKind === 'market' && selectedEntryId === entry.id }"
              @click="openMarketDetail(entry)"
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
          <div v-else-if="!market.loading.value" class="list-empty">
            <MdIcon name="search" />
            <strong>{{ discoverEmptyText }}</strong>
          </div>
        </template>

        <!-- ==================== VIEW 3: 单个仓库 ==================== -->
        <template v-else>
          <header class="direct-head">
            <div class="direct-head-text">
              <strong>单个适配器仓库</strong>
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
                @click="market.refresh"
              >
                <MdIcon name="refresh" />
              </button>
            </div>
          </header>

          <TransitionGroup v-if="directList.length" tag="ul" class="rows" :css="false" @enter="rowEnter" @leave="rowLeave">
            <li
              v-for="item in directList"
              :key="item.repo.id"
              :class="{ selected: detailOpen && detailKind === 'market' && selectedDirectId === item.repo.id }"
            >
              <div class="plugin-row">
                <button
                  type="button"
                  class="row-main direct-row-main"
                  :class="{ selected: detailOpen && detailKind === 'market' && selectedDirectId === item.repo.id }"
                  @click="openDirectDetail(item)"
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
                    @click.stop="market.removeDirect(item.repo.id)"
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

    <!-- Centered detail modal: clean Config (vertical category panel + form) or Detail view -->
    <el-dialog
      v-model="detailOpen"
      class="hub-detail-dialog"
      :width="detailKind === 'instance' && installed.selected.value && detailMode === 'config' ? 'min(980px, 94vw)' : 'min(560px, 92vw)'"
      align-center
      :show-close="false"
      append-to-body
    >
      <div v-swap="detailSwapKey" class="dialog-shell">
        <header class="dialog-header">
          <div v-if="detailKind === 'instance' && installed.selected.value" class="dialog-head-info">
            <span
              class="dialog-head-icon"
              :class="installed.selected.value.error ? 'error' : installed.selected.value.restartRequired ? 'warning' : installed.selected.value.loaded ? 'regular' : ''"
              aria-hidden="true"
            >
              <MdIcon :name="installed.selected.value.error ? 'error' : installed.selected.value.restartRequired ? 'restart_alt' : installed.selected.value.loaded ? 'play_arrow' : 'pause'" />
            </span>
            <div class="dialog-head-text">
              <div class="dialog-head-title-row">
                <h2>{{ installed.selected.value.name }}</h2>
                <span class="dialog-ver-chip mono">{{ installed.selected.value.id }}</span>
                <span class="dialog-status-chip" :class="adapterTone(installed.selected.value)">
                  {{ adapterLabel(installed.selected.value) }}
                </span>
              </div>
              <p>{{ selectedPackage?.name ?? installed.selected.value.packageId ?? '适配器实例' }}</p>
            </div>
          </div>

          <div v-else-if="detailKind === 'package' && selectedPackage" class="dialog-head-info">
            <span class="dialog-head-icon" :class="updateFor(selectedPackage) ? 'update' : 'regular'" aria-hidden="true">
              <MdIcon :name="updateFor(selectedPackage) ? 'arrow_upward' : 'deployed_code'" />
            </span>
            <div class="dialog-head-text">
              <div class="dialog-head-title-row">
                <h2>{{ selectedPackage.name }}</h2>
                <span class="dialog-ver-chip mono">v{{ selectedPackage.version }}</span>
                <span class="dialog-status-chip">{{ instancesOf(selectedPackage.id).length }} 个实例</span>
              </div>
              <p>适配器程序集 · {{ selectedPackage.id }}</p>
            </div>
          </div>

          <div v-else-if="selectedEntry" class="dialog-head-info">
            <span class="dialog-head-icon regular" aria-hidden="true"><MdIcon name="deployed_code" /></span>
            <div class="dialog-head-text">
              <div class="dialog-head-title-row">
                <h2>{{ selectedEntry.name }}</h2>
                <span v-if="selectedEntry.version && selectedEntry.version !== '—'" class="dialog-ver-chip mono">v{{ selectedEntry.version }}</span>
              </div>
              <p>{{ activeView === 'direct' ? '直接添加的仓库' : market.activeSource.value.name }}</p>
            </div>
          </div>
          <span v-else></span>

          <div class="dialog-head-actions">
            <div v-if="detailKind === 'instance' && installed.selected.value" class="dialog-mode-tabs" role="tablist" aria-label="切换视图">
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
            <el-switch
              v-if="detailKind === 'instance' && installed.selected.value"
              :model-value="installed.selected.value.loaded"
              :disabled="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
              :aria-label="installed.selected.value.loaded ? '停止实例' : '启动实例'"
              @change="(value: string | number | boolean) => installed.run(installed.selectedId.value, value ? 'start' : 'stop')"
            />
            <button type="button" class="drawer-close-btn" aria-label="关闭详情" @click="detailOpen = false">
              <MdIcon name="close" />
            </button>
          </div>
        </header>

        <!-- Instance Workspace: Config (vertical category panel + form) or Detail view -->
        <template v-if="detailKind === 'instance' && installed.selected.value">
          <div v-if="detailMode === 'config'" class="dialog-config-body" aria-label="适配器实例配置">
            <InlinePluginConfig
              :key="installed.selected.value.id"
              target="adapter"
              :plugin-id="installed.selected.value.id"
              :plugin-name="installed.selected.value.name"
              :plugin-version="selectedPackage?.version ?? ''"
              @instance-saved="followRenamedInstance"
            >
              <template v-if="installed.selected.value.loaded" #side-actions>
                <AdapterActions
                  :id="installed.selected.value.id"
                  :loaded="installed.selected.value.loaded"
                  :busy="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
                  compact
                />
              </template>
            </InlinePluginConfig>
          </div>
          <div v-else class="dialog-single-body">
            <AdapterDetail
              :adapter="installed.selected.value"
              :market-entry="selectedPackage ? marketEntryFor(selectedPackage) : marketEntryFor(installed.selected.value)"
              :package-name="selectedPackage?.name ?? installed.selected.value.packageId ?? ''"
              :busy="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
              :operation="currentOperation"
              @run="handleInstanceAction"
              @config="detailMode = 'config'"
            />
          </div>
        </template>

        <!-- Package Single Pane -->
        <div v-else-if="detailKind === 'package' && selectedPackage" class="dialog-single-body">
          <AdapterPackageDetail
            :pkg="selectedPackage"
            :market-entry="marketEntryFor(selectedPackage)"
            :instance-count="instancesOf(selectedPackage.id).length"
            :update="updateFor(selectedPackage)"
            :busy="Boolean(installed.operation.value) || Boolean(market.busyId.value)"
            :controls="installed.packageControls.value"
            :operation="packageOperation"
            @update="prepareUpdate(selectedPackage)"
            @run="action => installed.runPackage(selectedPackage!.id, action)"
            @remove="removeSelectedPackage"
          />
        </div>

        <!-- Market / Direct Single Pane -->
        <div v-else-if="selectedEntry" class="dialog-single-body">
          <AdapterMarketDetail
            :entry="withInstalledVersion(selectedEntry)"
            :preparing="Boolean(market.busyId.value)"
            :origin="activeView === 'direct' ? '直接添加的仓库' : market.activeSource.value.name"
            @install="market.prepare(selectedEntry)"
          />
        </div>
      </div>
    </el-dialog>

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

    <!-- Add Adapter Instance Dialog -->
    <el-dialog
      v-model="installed.instanceVisible.value"
      title="添加适配器实例"
      class="plugin-upload-dialog"
      append-to-body
      align-center
      :close-on-click-modal="false"
    >
      <p class="instance-intro">同一个适配器可以运行多个实例，例如同时登录两个 QQ 号。每个实例有自己的配置，可单独启动和停止；新实例创建后先停用，填好配置再启动。</p>
      <el-form label-position="top" class="instance-form" @submit.prevent="createInstance">
        <el-form-item label="实例 ID">
          <el-input v-model="installed.instanceId.value" placeholder="例如：qq-work" maxlength="64" />
          <p v-if="instanceIdError" class="field-error">{{ instanceIdError }}</p>
          <p class="field-hint">用于确定唯一的账号的场景，只能使用英文字母、数字、点、横线和下划线。</p>
        </el-form-item>
        <el-form-item label="显示名称">
          <el-input v-model="installed.instanceName.value" placeholder="例如：工作群机器人" maxlength="100" />
          <p class="field-hint">可选，在 Dashboard 和日志中代替实例 ID 显示。</p>
        </el-form-item>
      </el-form>
      <el-alert v-if="installed.instanceError.value" :title="installed.instanceError.value" type="error" :closable="false" show-icon />
      <template #footer>
        <el-button :disabled="Boolean(installed.operation.value)" @click="installed.instanceVisible.value = false">取消</el-button>
        <el-button type="primary" :loading="Boolean(installed.operation.value)" :disabled="!installed.instanceId.value.trim() || Boolean(instanceIdError)" @click="createInstance">创建实例</el-button>
      </template>
    </el-dialog>

    <!-- Full Config Workspace fallback -->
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
import MdSplitButton, { type SplitMenuItem } from '../../components/MdSplitButton.vue'
import SiteIcon from '../../components/SiteIcon.vue'
import PlatformLine from '../../components/PlatformLine.vue'
import { adapterScope, findAdapterMarketEntry, formatAdapterDate } from '../../features/adapters/market'
import type { AdapterMarketEntry, AdapterStatus } from '../../api'
import { CUSTOM_MARKET_SOURCES_ENABLED, githubRepoOf, repoHostLabel, type ParsedRepository, type SourceType } from '../../features/plugins/catalogSources'
import { isInstallableEntry, useAdapterMarketPage, type DirectAdapterEntry } from '../adapterMarket/AdapterMarket'
import PluginConfigDialog from '../pluginConfig/components/PluginConfigDialog.vue'
import AddSourceDialog from '../plugins/components/AddSourceDialog.vue'
import InlinePluginConfig from '../plugins/components/InlinePluginConfig.vue'
import { useAdaptersPage } from './Adapters'
import AdapterDetail from './components/AdapterDetail.vue'
import AdapterActions from './components/AdapterActions.vue'
import AdapterInstallDialog from './components/AdapterInstallDialog.vue'
import AdapterMarketDetail from './components/AdapterMarketDetail.vue'
import AdapterPackageDetail from './components/AdapterPackageDetail.vue'

type HubTab = 'installed' | 'discover'
type HubView = 'installed' | 'market' | 'direct'
type AdapterFilter = 'all' | 'attention' | 'running' | 'stopped'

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

// Instance ID validation
const instanceIdError = computed(() => {
  const id = installed.instanceId.value.trim()
  const invalid = [...new Set(id.replace(/[A-Za-z0-9._-]/g, ''))].map(character => character === ' ' ? '空格' : character)
  return invalid.length ? `不能包含：${invalid.join(' ')}` : ''
})

function createInstance() {
  if (!instanceIdError.value) void installed.createInstance()
}

// Package -> Instance expansion (default expanded so instances are immediately actionable)
const selectedPackageId = ref('')
const collapsedPackages = ref<string[]>([])
const installedFilter = ref<AdapterFilter>('all')
const detailOpen = ref(false)
const detailMode = ref<'config' | 'detail'>('config')
const detailKind = ref<'instance' | 'package' | 'market'>('instance')

const packageOf = (adapter: AdapterStatus) => adapter.packageId || adapter.id
const instancesOf = (packageId: string) => installed.adapters.value.filter(item => packageOf(item) === packageId)
const isExpanded = (id: string) => Boolean(keyword.value) || installedFilter.value !== 'all' || !collapsedPackages.value.includes(id)

function toggleExpand(id: string) {
  if (collapsedPackages.value.includes(id)) {
    collapsedPackages.value = collapsedPackages.value.filter(item => item !== id)
  } else {
    collapsedPackages.value = [...collapsedPackages.value, id]
  }
}

watch(installed.selectedId, id => {
  const adapter = installed.adapters.value.find(item => item.id === id)
  if (!adapter) return
  selectedPackageId.value = packageOf(adapter)
})

const selectedPackage = computed(() => installed.packages.value.find(item => item.id === selectedPackageId.value) ?? installed.packages.value[0] ?? null)

const marketEntries = computed(() => [...market.entries.value, ...market.directEntries.value.map(item => item.entry)])
const marketEntryFor = (adapter: AdapterStatus) => findAdapterMarketEntry(adapter, marketEntries.value)

function updateFor(adapter: AdapterStatus): AdapterMarketEntry | null {
  const entry = marketEntryFor(adapter)
  return entry && isInstallableEntry({ ...entry, installedVersion: adapter.version }) ? entry : null
}

function formatRepoShort(repository?: string) {
  if (!repository) return ''
  return repository.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')
}

function repoOf(pkg: AdapterStatus, entry?: AdapterMarketEntry | null) {
  return formatRepoShort(entry?.repository || pkg.repository)
}

function formatDownloads(count: number) {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  return String(count)
}

function adapterTone(adapter: AdapterStatus) {
  if (adapter.error) return 'error'
  if (adapter.restartRequired) return 'warning'
  return adapter.loaded ? 'success' : 'neutral'
}

function adapterLabel(adapter: AdapterStatus) {
  if (adapter.error) return '异常'
  if (adapter.restartRequired) return '待重启'
  return adapter.loaded ? '运行中' : '已停止'
}

const adapterUpdateCount = computed(() => installed.packages.value.filter(pkg => updateFor(pkg)).length)

const attention = computed(() => {
  const items: Array<{ adapter: AdapterStatus; kind: 'error' | 'update' | 'restart'; reason: string }> = []
  const packages = new Set<string>()
  for (const adapter of [...installed.adapters.value, ...installed.packages.value.filter(pkg => !installed.adapters.value.some(item => (item.packageId || item.id) === pkg.id))]) {
    if (adapter.error) items.push({ adapter, kind: 'error', reason: adapter.error })
    const update = updateFor(adapter)
    const packageId = adapter.packageId || adapter.id
    if (update && !packages.has(packageId)) {
      packages.add(packageId)
      items.push({ adapter, kind: 'update', reason: `更新程序集至 v${update.version} · 所有同包实例生效` })
    }
    if (adapter.restartRequired) items.push({ adapter, kind: 'restart', reason: '需要重启宿主后生效' })
  }
  return items
})

const hasErrorAttention = computed(() => attention.value.some(item => item.kind === 'error'))

const visibleAttention = computed(() => {
  if (installedFilter.value === 'running' || installedFilter.value === 'stopped') return []
  const query = installedKeyword.value.trim().toLowerCase()
  if (!query) return attention.value
  return attention.value.filter(item =>
    [item.adapter.name, item.adapter.id, item.adapter.packageId ?? '', item.reason].some(v => v.toLowerCase().includes(query))
  )
})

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
      dotTone: attention.value.length > 0 ? (hasErrorAttention.value ? 'error' : 'primary') : ''
    },
    { key: 'running', label: '运行中', count: running },
    { key: 'stopped', label: '已停止', count: stopped }
  ]
})

const filteredPackageGroups = computed(() => {
  const query = installedKeyword.value.trim().toLowerCase()
  return installed.packages.value
    .map(pkg => {
      const allInstances = instancesOf(pkg.id)
      const pkgMatchesQuery = !query || [pkg.name, pkg.id, pkg.platform ?? ''].some(v => v.toLowerCase().includes(query))
      const matchedInstances = allInstances.filter(inst => {
        if (installedFilter.value === 'running' && !inst.loaded) return false
        if (installedFilter.value === 'stopped' && inst.loaded) return false
        if (installedFilter.value === 'attention' && !inst.error && !inst.restartRequired && !updateFor(pkg)) return false
        if (!query) return true
        return pkgMatchesQuery || [inst.name, inst.id].some(v => v.toLowerCase().includes(query))
      })
      const hasAttention = Boolean(updateFor(pkg) || pkg.restartRequired || pkg.error || allInstances.some(i => i.error || i.restartRequired))
      return {
        package: pkg,
        marketEntry: marketEntryFor(pkg),
        totalInstances: allInstances.length,
        runningCount: allInstances.filter(i => i.loaded).length,
        instances: matchedInstances,
        pkgMatchesQuery,
        hasAttention
      }
    })
    .filter(group => {
      if (installedFilter.value === 'attention') return group.hasAttention && (group.pkgMatchesQuery || group.instances.length > 0)
      if (installedFilter.value === 'running' || installedFilter.value === 'stopped') return group.instances.length > 0
      return group.pkgMatchesQuery || group.instances.length > 0
    })
})

function packageIconTone(group: (typeof filteredPackageGroups.value)[number]) {
  if (group.package.error) return 'error'
  if (updateFor(group.package)) return 'update'
  if (group.package.restartRequired) return 'warning'
  return group.runningCount > 0 ? 'regular' : 'muted'
}

function packageMenuItems(group: (typeof filteredPackageGroups.value)[number]): SplitMenuItem[] {
  const pkg = group.package
  const update = updateFor(pkg)
  const items: SplitMenuItem[] = [
    { key: 'detail', label: '程序集详情', icon: 'description', hint: `v${pkg.version} · ${group.totalInstances} 个实例` }
  ]
  if (update) {
    items.push({ key: 'update', label: `更新至 v${update.version}`, icon: 'arrow_upward', hint: '所有同包实例生效' })
  }
  if (installed.packageControls.value) {
    items.push({ key: 'reload', label: '重载程序集', icon: 'refresh' })
  }
  items.push({
    key: 'toggle',
    label: isExpanded(pkg.id) ? '收起实例列表' : '展开实例列表',
    icon: 'expand_more'
  })
  items.push({
    key: 'remove',
    label: '删除适配器包',
    icon: 'delete',
    danger: true,
    dividerBefore: true
  })
  return items
}

function onPackageMenuSelect(pkg: AdapterStatus, key: string) {
  if (key === 'detail') openPackageDetail(pkg)
  else if (key === 'update') prepareUpdate(pkg)
  else if (key === 'reload') void installed.runPackage(pkg.id, 'reload')
  else if (key === 'toggle') toggleExpand(pkg.id)
  else if (key === 'remove') void installed.removePackage(pkg.id)
}

function instanceMenuItems(adapter: AdapterStatus): SplitMenuItem[] {
  return [
    { key: 'toggle', label: adapter.loaded ? '停止实例' : '启动实例', icon: adapter.loaded ? 'pause' : 'play_arrow' },
    { key: 'reload', label: '重载实例', icon: 'refresh', disabled: !adapter.loaded },
    { key: 'delete', label: '删除实例', icon: 'delete', danger: true, dividerBefore: true }
  ]
}

function onInstanceMenuSelect(adapter: AdapterStatus, key: string) {
  if (key === 'toggle') void installed.run(adapter.id, adapter.loaded ? 'stop' : 'start')
  else if (key === 'reload') void installed.run(adapter.id, 'reload')
  else if (key === 'delete') void installed.run(adapter.id, 'delete')
}

// Modal triggers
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

function selectAttention(item: { adapter: AdapterStatus; kind: string }) {
  if (item.kind === 'update' || !installed.adapters.value.some(adapter => adapter.id === item.adapter.id)) {
    const pkg = installed.packages.value.find(p => p.id === packageOf(item.adapter))
    if (pkg) openPackageDetail(pkg)
  } else {
    openInstanceDetail(item.adapter)
  }
}

async function handleInstanceAction(action: 'start' | 'stop' | 'reload' | 'delete') {
  const id = installed.selectedId.value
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
  if (target) {
    openInstanceDetail(target)
  }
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

function directTone(item: DirectAdapterEntry) {
  if (item.loading) return 'neutral'
  if (withInstalledVersion(item.entry).installedVersion) return 'primary'
  return isInstallableEntry(item.entry) ? 'success' : item.entry.health === 'error' ? 'error' : 'warning'
}

function directStatus(item: DirectAdapterEntry) {
  if (item.loading) return '识别中'
  if (withInstalledVersion(item.entry).installedVersion) return '已安装'
  if (isInstallableEntry(item.entry)) return '可安装'
  return item.entry.health === 'error' ? '无法访问' : '无合规发布'
}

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

<style scoped src="./AdaptersHub.css"></style>
<style scoped src="../plugin/components/PluginUploadDialog.css"></style>
