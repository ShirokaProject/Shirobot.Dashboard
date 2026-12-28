<template>
  <el-dialog
    :model-value="visible"
    class="hub-detail-dialog"
    :width="detailKind === 'instance' && selectedInstance && detailMode === 'config' ? 'min(980px, 94vw)' : 'min(560px, 92vw)'"
    align-center
    :show-close="false"
    append-to-body
    @update:model-value="emit('update:visible', Boolean($event))"
  >
    <div ref="shell" v-swap="swapKey" class="dialog-shell">
      <header class="dialog-header">
        <div v-if="detailKind === 'instance' && selectedInstance" class="dialog-head-info">
          <span
            class="dialog-head-icon"
            :class="selectedInstance.error ? 'error' : selectedInstance.restartRequired ? 'warning' : selectedInstance.loaded ? 'regular' : ''"
            aria-hidden="true"
          >
            <MdIcon :name="selectedInstance.error ? 'error' : selectedInstance.restartRequired ? 'restart_alt' : selectedInstance.loaded ? 'play_arrow' : 'pause'" />
          </span>
          <div class="dialog-head-text">
            <div class="dialog-head-title-row">
              <h2>{{ selectedInstance.name }}</h2>
              <span class="dialog-ver-chip mono">{{ selectedInstance.id }}</span>
              <span class="dialog-status-chip" :class="adapterTone(selectedInstance)">
                {{ adapterLabel(selectedInstance) }}
              </span>
            </div>
            <p>{{ selectedPackage?.name ?? selectedInstance.packageId ?? '适配器实例' }}</p>
          </div>
        </div>

        <div v-else-if="detailKind === 'package' && selectedPackage" class="dialog-head-info">
          <span class="dialog-head-icon" :class="selectedPackageUpdate ? 'update' : 'regular'" aria-hidden="true">
            <MdIcon :name="selectedPackageUpdate ? 'arrow_upward' : 'deployed_code'" />
          </span>
          <div class="dialog-head-text">
            <div class="dialog-head-title-row">
              <h2>{{ selectedPackage.name }}</h2>
              <span class="dialog-ver-chip mono">v{{ selectedPackage.version }}</span>
              <span class="dialog-status-chip">{{ selectedPackageInstanceCount }} 个实例</span>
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
            <p>{{ entryOrigin }}</p>
          </div>
        </div>
        <span v-else></span>

        <div class="dialog-head-actions">
          <el-switch
            v-if="detailKind === 'instance' && selectedInstance"
            :model-value="selectedInstance.loaded"
            :disabled="busy"
            :before-change="() => configEditor?.canToggle(!selectedInstance!.loaded) ?? true"
            :aria-label="selectedInstance.loaded ? '停止实例' : '启动实例'"
            @change="(value: string | number | boolean) => emit('runInstance', selectedInstance!.id, value ? 'start' : 'stop')"
          />
          <div v-if="detailKind === 'instance' && selectedInstance" class="dialog-mode-tabs" role="tablist" aria-label="切换视图">
            <button
              type="button"
              role="tab"
              class="dialog-mode-tab"
              :class="{ active: detailMode === 'config' }"
              :aria-selected="detailMode === 'config'"
              @click="emit('update:detailMode', 'config')"
            >配置</button>
            <button
              type="button"
              role="tab"
              class="dialog-mode-tab"
              :class="{ active: detailMode === 'detail' }"
              :aria-selected="detailMode === 'detail'"
              @click="emit('update:detailMode', 'detail')"
            >详情</button>
          </div>
          <button type="button" class="drawer-close-btn" aria-label="关闭详情" @click="emit('update:visible', false)">
            <MdIcon name="close" />
          </button>
        </div>
      </header>

      <template v-if="detailKind === 'instance' && selectedInstance">
        <div v-if="detailMode === 'config'" class="dialog-config-body" aria-label="适配器实例配置">
          <InlinePluginConfig
            ref="configEditor"
            :key="selectedInstance.id"
            target="adapter"
            :plugin-id="selectedInstance.id"
            :plugin-name="selectedInstance.name"
            :plugin-version="selectedPackage?.version ?? ''"
            @instance-saved="emit('instanceSaved', $event)"
          >
            <template v-if="selectedInstance.loaded" #side-actions>
              <AdapterActions
                :id="selectedInstance.id"
                :loaded="selectedInstance.loaded"
                :busy="busy"
                compact
              />
            </template>
          </InlinePluginConfig>
        </div>
        <div v-else class="dialog-single-body">
          <AdapterDetail
            :adapter="selectedInstance"
            :market-entry="selectedInstanceMarketEntry"
            :package-name="selectedPackage?.name ?? selectedInstance.packageId ?? ''"
            :busy="busy"
            :operation="currentOperation"
            @run="action => emit('runInstance', selectedInstance!.id, action)"
            @config="emit('update:detailMode', 'config')"
          />
        </div>
      </template>

      <div v-else-if="detailKind === 'package' && selectedPackage" class="dialog-single-body">
        <AdapterPackageDetail
          :pkg="selectedPackage"
          :market-entry="selectedPackageMarketEntry"
          :instance-count="selectedPackageInstanceCount"
          :update="selectedPackageUpdate"
          :busy="busy"
          :controls="packageControls"
          :operation="packageOperation"
          @update="emit('preparePackageUpdate', selectedPackage)"
          @run="action => emit('runPackage', selectedPackage!.id, action)"
          @remove="emit('removePackage')"
        />
      </div>

      <div v-else-if="selectedEntry && selectedEntryWithVersion" class="dialog-single-body">
        <AdapterMarketDetail
          :entry="selectedEntryWithVersion"
          :preparing="marketPreparing"
          :origin="entryOrigin"
          @install="emit('installMarketEntry', selectedEntry)"
        />
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDetailTransition } from '../../../components/hub/useDetailTransition'
import type { AdapterMarketEntry, AdapterStatus } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { vSwap } from '../../../features/motion'
import InlinePluginConfig from '../../plugins/components/InlinePluginConfig.vue'
import { adapterLabel, adapterTone } from '../adapterHubTypes'
import AdapterActions from './AdapterActions.vue'
import AdapterDetail from './AdapterDetail.vue'
import AdapterMarketDetail from './AdapterMarketDetail.vue'
import AdapterPackageDetail from './AdapterPackageDetail.vue'

const props = defineProps<{
  visible: boolean
  detailKind: 'instance' | 'package' | 'market'
  detailMode: 'config' | 'detail'
  swapKey: string
  selectedInstance: AdapterStatus | null
  selectedInstanceMarketEntry: AdapterMarketEntry | null
  selectedPackage: AdapterStatus | null
  selectedPackageMarketEntry: AdapterMarketEntry | null
  selectedPackageUpdate: AdapterMarketEntry | null
  selectedPackageInstanceCount: number
  selectedEntry: AdapterMarketEntry | null
  selectedEntryWithVersion: AdapterMarketEntry | null
  entryOrigin: string
  busy: boolean
  marketPreparing: boolean
  packageControls: boolean
  packageOperation: string
  currentOperation: string
}>()

useDetailTransition(props)
const configEditor = useTemplateRef<InstanceType<typeof InlinePluginConfig>>('configEditor')

const emit = defineEmits<{
  'update:visible': [value: boolean]
  'update:detailMode': [value: 'config' | 'detail']
  instanceSaved: [id: string]
  runInstance: [id: string, action: 'start' | 'stop' | 'reload' | 'delete']
  runPackage: [id: string, action: 'start' | 'stop' | 'reload']
  preparePackageUpdate: [pkg: AdapterStatus]
  removePackage: []
  installMarketEntry: [entry: AdapterMarketEntry]
}>()
</script>
