<template>
  <div class="overview-page">
    <el-alert
      v-if="loadError"
      class="page-alert"
      :title="loadError"
      type="warning"
      show-icon
      :closable="false"
    />

    <OverviewErrorPopover
      :error="visibleLatestError"
      @dismiss="dismissLatestError"
    />

    <!-- Hero Card: greeting + inline health status + Arc/M3 controls + 5-tile KPI strip -->
    <header class="surface-card hero-card">
      <div class="hero-top">
        <div class="hero-text">
          <h2>{{ greeting }}!<span class="hero-face" aria-hidden="true">{{ greetingFace }}</span></h2>
          <div class="hero-meta">
            <span class="hero-status-chip" :class="health.tone">
              <MdIcon :name="health.tone === 'error' ? 'error' : 'check_circle'" class="hero-status-icon" />
              <span>{{ health.label }}</span>
            </span>
            <span class="hero-meta-sep" aria-hidden="true">·</span>
            <p class="hero-date">{{ dateLabel }}</p>
          </div>
        </div>

        <div class="hero-controls">
          <div class="host-toolbar-updates">
            <router-link
              v-if="hostUpdateSnapshot?.update_available"
              class="md-button accent compact host-update-pill"
              to="/about"
              :title="`发现新版本 ${hostUpdateSnapshot.latest_version}`"
            >
              <MdIcon name="arrow_upward" />
              <span>有新版本 {{ hostUpdateSnapshot.latest_version }}</span>
            </router-link>
            <span v-else-if="hostUpdateSnapshot" class="host-latest-label">宿主已是最新</span>
            <button
              type="button"
              class="md-button outlined compact host-check-btn"
              :disabled="checkingHostUpdate"
              :aria-busy="checkingHostUpdate"
              @click="handleCheckHostUpdate"
            >
              <MdIcon name="refresh" :class="{ spinning: checkingHostUpdate }" />
              <span>检查更新</span>
            </button>
          </div>
          <div class="power-group button-group" role="group" aria-label="电源">
            <button
              type="button"
              class="md-button outlined compact"
              :disabled="powerPending !== null && powerPending !== 'restart'"
              :aria-busy="powerPending === 'restart'"
              @click="confirmPower('restart')"
            >
              <MdIcon name="restart_alt" />
              <span>重启</span>
            </button>
            <button
              type="button"
              class="md-button outlined danger compact"
              :disabled="powerPending !== null && powerPending !== 'shutdown'"
              :aria-busy="powerPending === 'shutdown'"
              @click="confirmPower('shutdown')"
            >
              <MdIcon name="power_settings_new" />
              <span>关机</span>
            </button>
          </div>
        </div>
      </div>

      <dl class="hero-facts">
        <template v-for="fact in heroFacts" :key="fact.key">
          <router-link
            v-if="kpiRoute(fact.key)"
            :to="kpiRoute(fact.key)!"
            class="hero-fact kpi-link"
          >
            <dt>{{ fact.label }}<MdIcon name="open_in_new" class="kpi-link-icon" /></dt>
            <dd>{{ fact.value }}</dd>
          </router-link>
          <div v-else class="hero-fact">
            <dt>{{ fact.label }}</dt>
            <dd>{{ fact.value }}</dd>
          </div>
        </template>
      </dl>
    </header>

    <!-- Main 2-column Overview layout: vertical status stack on the left | Adapter & Messages on the right -->
    <div class="overview-main-grid">
      <aside class="overview-side-stack">
        <div class="surface-card status-card runtime-side-card">
          <OverviewRuntimeStrip :facts="runtimeFacts" :memory="memory" compact />
        </div>
        <div class="surface-card status-card">
          <OverviewAdapterUpdatesCard
            :adapters="adapters"
            :online-count="onlineAdapterCount"
            :market-entries="adapterMarketSnapshot"
            :error="adaptersError"
            @retry="loadAdapters"
          />
        </div>
        <div class="surface-card status-card status-card-fill">
          <OverviewPluginsCard
            :summary="pluginSummary"
            :error="pluginsError"
            @retry="loadPlugins"
          />
        </div>
      </aside>

      <div class="overview-primary-col">
        <OverviewFrequencyChart
          :bars="bars"
          :peak-bar="peakBar"
          :total="messageTotal"
          :adapters="adapters"
          :busy-id="busyAdapterId"
          @toggle="toggleAdapter"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { checkHostUpdate, getApiErrorMessage } from '../../api'
import { adapterMarketSnapshot, hostUpdateSnapshot } from '../../features/plugins/updateCounts'
import MdIcon from '../../components/MdIcon.vue'
import { useOverviewPage } from './Overview'
import OverviewAdapterUpdatesCard from './components/OverviewAdapterUpdatesCard.vue'
import OverviewErrorPopover from './components/OverviewErrorPopover.vue'
import OverviewFrequencyChart from './components/OverviewFrequencyChart.vue'
import OverviewPluginsCard from './components/OverviewPluginsCard.vue'
import OverviewRuntimeStrip from './components/OverviewRuntimeStrip.vue'

const {
  greeting,
  greetingFace,
  dateLabel,
  heroFacts,
  runtimeFacts,
  memory,
  messageTotal,
  loadAdapters,
  loadPlugins,
  health,
  latestError,
  adapters,
  onlineAdapterCount,
  pluginSummary,
  pluginsError,
  bars,
  peakBar,
  loadError,
  adaptersError,
  busyAdapterId,
  powerPending,
  toggleAdapter,
  confirmPower
} = useOverviewPage()

function kpiRoute(key: string) {
  if (key === 'plugins') return '/plugins'
  if (key === 'adapters') return '/adapters'
  return null
}

const dismissedErrorKey = ref('')
const latestErrorKey = computed(() => {
  const error = latestError.value
  return error ? `${error.source ?? ''}|${error.message ?? ''}|${error.time ?? ''}` : ''
})
const visibleLatestError = computed(() => (
  latestError.value && latestErrorKey.value !== dismissedErrorKey.value ? latestError.value : null
))
function dismissLatestError() {
  dismissedErrorKey.value = latestErrorKey.value
}

const checkingHostUpdate = ref(false)
async function handleCheckHostUpdate() {
  if (checkingHostUpdate.value) return
  checkingHostUpdate.value = true
  try {
    const result = await checkHostUpdate()
    hostUpdateSnapshot.value = result
    if (result.update_available) {
      ElMessage.info(`发现宿主新版本 ${result.latest_version}`)
    } else {
      ElMessage.success('宿主已是最新版本')
    }
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '检查宿主更新失败'))
  } finally {
    checkingHostUpdate.value = false
  }
}
</script>

<style scoped src="./Overview.css"></style>
