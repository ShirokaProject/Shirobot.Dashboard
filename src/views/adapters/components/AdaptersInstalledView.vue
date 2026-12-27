<template>
  <HubFilterChips
    group-id="adapter-installed"
    label="已安装适配器筛选"
    :items="filterChips"
    :model-value="installedFilter"
    :summary="summary"
    @update:model-value="emit('update:installedFilter', $event as AdapterFilter)"
  />

  <p v-if="error" class="list-note">{{ error }}</p>

  <motion.div
    :key="`installed-${installedFilter}`"
    class="hub-list-stage"
    :initial="{ opacity: 0, y: 4 }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="EASE_SWAP"
  >
    <!-- 异常（独立分类；在「需要处理」视图下始终保留分类标题，无异常时显示轻量空状态） -->
    <div v-if="errorAttention.length || installedFilter === 'attention'" class="list-group">
      <h3 class="list-label">
        <span class="status-dot" :class="errorAttention.length ? 'error' : 'neutral'" aria-hidden="true" />
        异常<span class="mono">{{ errorAttention.length }}</span>
      </h3>
      <ul v-if="errorAttention.length" class="rows">
        <li v-for="item in errorAttention" :key="`error-${item.adapter.id}`">
          <div class="plugin-row">
            <button type="button" class="row-main attention-row-main" @click="emit('selectAttention', item)">
              <span class="row-icon error" aria-hidden="true">
                <MdIcon name="error" />
              </span>
              <span class="row-identity">
                <span class="row-title-line">
                  <strong>{{ item.adapter.name }}</strong>
                  <span class="meta-chip error">实例异常</span>
                </span>
                <small class="row-desc is-error">{{ item.reason }}</small>
              </span>
              <span class="row-status">查看详情</span>
            </button>
          </div>
        </li>
      </ul>
      <div v-else class="attention-empty-row">
        <MdIcon name="check_circle" class="attention-empty-icon" />
        <span>当前没有异常的适配器</span>
      </div>
    </div>

    <!-- 待重启（独立分类） -->
    <div v-if="restartAttention.length" class="list-group">
      <h3 class="list-label">
        <span class="status-dot warning" aria-hidden="true" />
        待重启<span class="mono">{{ restartAttention.length }}</span>
      </h3>
      <ul class="rows">
        <li v-for="item in restartAttention" :key="`restart-${item.adapter.id}`">
          <div class="plugin-row">
            <button type="button" class="row-main attention-row-main" @click="emit('selectAttention', item)">
              <span class="row-icon warning" aria-hidden="true">
                <MdIcon name="restart_alt" />
              </span>
              <span class="row-identity">
                <span class="row-title-line">
                  <strong>{{ item.adapter.name }}</strong>
                  <span class="meta-chip warning">待重启</span>
                </span>
                <small class="row-desc">{{ item.reason }}</small>
              </span>
              <span class="row-status">查看详情</span>
            </button>
          </div>
        </li>
      </ul>
    </div>

    <!-- 适配器程序集与实例（在「需要处理」视图下直接归类为「可更新」） -->
    <template v-if="packageGroups.length">
      <h3 class="list-label">
        <span v-if="installedFilter === 'attention'" class="status-dot primary" aria-hidden="true" />
        {{ installedFilter === 'attention' ? '可更新' : '适配器程序集与实例' }}<span class="mono">{{ packageGroups.length }}</span>
      </h3>
      <div class="package-groups">
        <article
          v-for="group in packageGroups"
          :key="group.package.id"
          class="adapter-pkg-card"
          :class="{ selected: detailOpen && detailKind === 'package' && selectedPackageId === group.package.id }"
        >
          <div class="adapter-pkg-head">
            <button
              type="button"
              class="pkg-chevron-btn"
              :aria-expanded="isExpanded(group.package.id)"
              :aria-label="`${isExpanded(group.package.id) ? '收起' : '展开'} ${group.package.name} 实例列表`"
              @click="toggleExpand(group.package.id)"
            >
              <motion.span
                class="pkg-chevron-wrap"
                :initial="false"
                :animate="{ rotate: isExpanded(group.package.id) ? 0 : -90 }"
                :transition="FOLD_CHEVRON_TRANSITION"
              >
                <MdIcon name="expand_more" />
              </motion.span>
            </button>

            <button
              type="button"
              class="adapter-pkg-main"
              @click="emit('openPackage', group.package)"
            >
              <span class="row-icon pkg-icon" :class="packageIconTone(group)" aria-hidden="true">
                <MdIcon :name="group.package.error ? 'error' : group.package.restartRequired ? 'restart_alt' : 'deployed_code'" />
              </span>

              <span class="pkg-identity">
                <span class="row-title-line">
                  <strong>{{ group.package.name }}</strong>
                  <span v-if="group.update" class="meta-chip mono update">
                    v{{ group.package.version }} → {{ group.update.version }}
                  </span>
                  <span v-else class="row-version mono">v{{ group.package.version }}</span>
                </span>

                <span class="row-meta-line">
                  <PlatformLine :scope="adapterScope(group.package)" />
                  <span class="row-meta-sep" aria-hidden="true">·</span>
                  <span class="row-meta-item">
                    {{ group.totalInstances }} 个实例<template v-if="group.runningCount"> · {{ group.runningCount }} 运行中</template>
                  </span>
                  <span v-if="repoOf(group.package, group.marketEntry)" class="row-meta-item row-meta-repo mono" :title="repoOf(group.package, group.marketEntry)">
                    <span class="row-meta-sep" aria-hidden="true">·</span>
                    <GitHubIcon class="col-icon repo-svg" />
                    <span class="row-repo-text">{{ repoOf(group.package, group.marketEntry) }}</span>
                  </span>
                  <span v-if="group.marketEntry?.downloadCount != null" class="row-meta-item row-meta-stat mono">
                    <span class="row-meta-sep" aria-hidden="true">·</span>
                    <MdIcon name="download" class="col-icon" />{{ formatDownloads(group.marketEntry.downloadCount) }}
                  </span>
                </span>
              </span>
            </button>

            <div class="adapter-pkg-actions">
              <button
                v-if="group.update"
                type="button"
                class="md-button tonal compact row-update-btn"
                :disabled="busy || updatingAll"
                :aria-label="`更新 ${group.package.name} 到 v${group.update.version}`"
                :title="`更新到 v${group.update.version}`"
                @click.stop="emit('prepareUpdate', group.update)"
              >
                <MdIcon name="arrow_upward" />
                <span>{{ busyMarketId === group.update.id ? '准备中' : '更新' }}</span>
              </button>
              <MdSplitButton
                label="添加实例"
                icon="add"
                :variant="group.update ? 'outlined' : 'tonal'"
                size="compact"
                :title="`为 ${group.package.name} 添加实例`"
                :menu-label="`${group.package.name} 程序集操作`"
                :disabled="busy"
                :items="packageMenuItems(group)"
                @primary="emit('openInstanceCreate', group.package.id)"
                @select="key => onPackageMenuSelect(group.package, key)"
              />
            </div>
          </div>

          <motion.div
            class="adapter-instances-fold"
            :class="{ 'is-folding': !isExpanded(group.package.id) || foldingPackages.includes(group.package.id) }"
            :inert="!isExpanded(group.package.id) || undefined"
            :aria-hidden="!isExpanded(group.package.id) || undefined"
            :initial="false"
            :variants="FOLD_VARIANTS"
            :animate="isExpanded(group.package.id) ? 'open' : 'collapsed'"
            @animation-complete="finishFold(group.package.id)"
          >
            <div class="adapter-instances-wrap">
              <ul v-if="group.instances.length" class="instance-list">
                <li
                  v-for="adapter in group.instances"
                  :key="adapter.id"
                  class="instance-item"
                  :class="{ selected: detailOpen && detailKind === 'instance' && selectedInstanceId === adapter.id }"
                >
                  <button
                    type="button"
                    class="instance-main"
                    @click="emit('openInstance', adapter)"
                  >
                    <span class="instance-icon" :class="adapterTone(adapter)" aria-hidden="true">
                      <MdIcon :name="adapter.error ? 'error' : adapter.restartRequired ? 'restart_alt' : adapter.loaded ? 'play_arrow' : 'pause'" />
                    </span>

                    <span class="row-identity">
                      <span class="row-title-line">
                        <strong>{{ adapter.name }}</strong>
                        <span class="instance-state" :class="adapterTone(adapter)">
                          <span class="instance-state-dot" aria-hidden="true" />
                          {{ adapterLabel(adapter) }}
                        </span>
                      </span>
                      <small v-if="adapter.error" class="row-desc is-error">{{ adapter.error }}</small>
                      <small v-else-if="adapter.restartRequired" class="row-desc">有待完成的更改，重启宿主后生效</small>
                      <small v-else-if="adapter.id.toLowerCase() !== adapter.name.toLowerCase()" class="row-desc mono">{{ adapter.id }}</small>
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
                      :disabled="busy"
                      :items="instanceMenuItems(adapter)"
                      @primary="emit('openInstance', adapter)"
                      @select="key => onInstanceMenuSelect(adapter, key)"
                    />
                    <el-switch
                      class="row-switch"
                      :model-value="adapter.loaded"
                      :disabled="busy"
                      :aria-label="`${adapter.loaded ? '停止' : '启动'} ${adapter.name}`"
                      @change="(value: string | number | boolean) => emit('runInstance', adapter.id, value ? 'start' : 'stop')"
                    />
                  </div>
                </li>
              </ul>

              <div v-else class="instance-empty">
                <span>此适配器程序集暂无实例，创建实例并填写配置后即可启动连接。</span>
                <button
                  type="button"
                  class="md-button outlined compact"
                  :disabled="busy"
                  @click="emit('openInstanceCreate', group.package.id)"
                >
                  <MdIcon name="add" />添加实例
                </button>
              </div>
            </div>
          </motion.div>
        </article>
      </div>
    </template>

    <div v-else-if="!loading && !visibleAttention.length" class="list-empty">
      <MdIcon name="deployed_code" />
      <strong>{{ keyword ? '没有匹配的适配器或实例' : installedFilter !== 'all' ? '当前筛选下没有需要处理的适配器' : '还没有安装适配器' }}</strong>
      <button v-if="installedFilter !== 'all' && !keyword" type="button" class="md-button outlined compact" @click="emit('update:installedFilter', 'all')">查看全部</button>
      <button v-else-if="!keyword" type="button" class="md-button filled compact" @click="emit('goMarket')">去发现适配器</button>
    </div>
  </motion.div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { motion } from 'motion-v'
import type { AdapterMarketEntry, AdapterStatus } from '../../../api'
import GitHubIcon from '../../../components/GitHubIcon.vue'
import HubFilterChips, { type HubFilterChip } from '../../../components/hub/HubFilterChips.vue'
import MdIcon from '../../../components/MdIcon.vue'
import MdSplitButton, { type SplitMenuItem } from '../../../components/MdSplitButton.vue'
import PlatformLine from '../../../components/PlatformLine.vue'
import { adapterScope } from '../../../features/adapters/market'
import { EASE_SWAP, FOLD_CHEVRON_TRANSITION, FOLD_VARIANTS } from '../../../features/motionPresets'
import {
  adapterLabel,
  adapterTone,
  formatDownloads,
  repoOf,
  type AdapterFilter,
  type AttentionItem,
  type PackageGroup
} from '../adapterHubTypes'

const props = defineProps<{
  filterChips: HubFilterChip[]
  installedFilter: AdapterFilter
  summary: string
  error: string
  loading: boolean
  keyword: string
  visibleAttention: AttentionItem[]
  packageGroups: PackageGroup[]
  detailOpen: boolean
  detailKind: 'instance' | 'package' | 'market'
  selectedPackageId: string
  selectedInstanceId: string
  busy: boolean
  busyMarketId: string
  updatingAll: boolean
  packageControls: boolean
}>()

const emit = defineEmits<{
  'update:installedFilter': [value: AdapterFilter]
  selectAttention: [item: AttentionItem]
  openPackage: [pkg: AdapterStatus]
  openInstance: [adapter: AdapterStatus]
  openInstanceCreate: [packageId: string]
  prepareUpdate: [entry: AdapterMarketEntry]
  runPackage: [id: string, action: 'reload']
  removePackage: [id: string]
  runInstance: [id: string, action: 'start' | 'stop' | 'reload' | 'delete']
  goMarket: []
}>()

const errorAttention = computed(() => props.visibleAttention.filter(item => item.kind === 'error'))
const restartAttention = computed(() => props.visibleAttention.filter(item => item.kind === 'restart'))

const collapsedPackages = ref<string[]>([])
const foldingPackages = ref<string[]>([])

const isExpanded = (id: string) => Boolean(props.keyword) || props.installedFilter !== 'all' || !collapsedPackages.value.includes(id)

function finishFold(id: string) {
  foldingPackages.value = foldingPackages.value.filter(item => item !== id)
}

function toggleExpand(id: string) {
  if (!foldingPackages.value.includes(id)) {
    foldingPackages.value = [...foldingPackages.value, id]
  }
  if (collapsedPackages.value.includes(id)) {
    collapsedPackages.value = collapsedPackages.value.filter(item => item !== id)
  } else {
    collapsedPackages.value = [...collapsedPackages.value, id]
  }
}

function packageIconTone(group: PackageGroup) {
  if (group.package.error) return 'error'
  if (group.update) return 'update'
  if (group.package.restartRequired) return 'warning'
  return group.runningCount > 0 ? 'regular' : 'muted'
}

function packageMenuItems(group: PackageGroup): SplitMenuItem[] {
  const pkg = group.package
  const items: SplitMenuItem[] = [
    { key: 'detail', label: '程序集详情', icon: 'description', hint: `v${pkg.version} · ${group.totalInstances} 个实例` }
  ]
  if (group.update) {
    items.push({ key: 'update', label: `更新至 v${group.update.version}`, icon: 'arrow_upward', hint: '所有同包实例生效' })
  }
  if (props.packageControls) {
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
  const group = props.packageGroups.find(item => item.package.id === pkg.id)
  if (key === 'detail') emit('openPackage', pkg)
  else if (key === 'update' && group?.update) emit('prepareUpdate', group.update)
  else if (key === 'reload') emit('runPackage', pkg.id, 'reload')
  else if (key === 'toggle') toggleExpand(pkg.id)
  else if (key === 'remove') emit('removePackage', pkg.id)
}

function instanceMenuItems(adapter: AdapterStatus): SplitMenuItem[] {
  return [
    { key: 'toggle', label: adapter.loaded ? '停止实例' : '启动实例', icon: adapter.loaded ? 'pause' : 'play_arrow' },
    { key: 'reload', label: '重载实例', icon: 'refresh', disabled: !adapter.loaded },
    { key: 'delete', label: '删除实例', icon: 'delete', danger: true, dividerBefore: true }
  ]
}

function onInstanceMenuSelect(adapter: AdapterStatus, key: string) {
  if (key === 'toggle') emit('runInstance', adapter.id, adapter.loaded ? 'stop' : 'start')
  else if (key === 'reload') emit('runInstance', adapter.id, 'reload')
  else if (key === 'delete') emit('runInstance', adapter.id, 'delete')
}
</script>

<style scoped src="../AdaptersHub.css"></style>
