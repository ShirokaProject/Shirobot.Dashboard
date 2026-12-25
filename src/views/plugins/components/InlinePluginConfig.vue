<template>
  <div class="inline-cfg" :class="{ 'has-sidebar': showSidebar }">
    <aside v-if="showSidebar" class="inline-cfg-side" aria-label="配置分组">
      <div v-if="hasNavContent" class="inline-cfg-side-scroll">
        <LayoutGroup :id="`inline-cfg-tabs-${target}-${pluginId}`">
          <div class="inline-cfg-sections">
            <div v-if="state.groups.value.length" class="inline-cfg-section">
              <p class="inline-cfg-side-label">配置</p>
              <div class="inline-cfg-tabs" role="tablist" aria-label="配置分组" aria-orientation="vertical">
                <button
                  v-for="group in state.groups.value"
                  :key="group.key"
                  type="button"
                  role="tab"
                  class="inline-cfg-tab"
                  :class="{ active: !rawMode && activeView === group.key }"
                  :aria-selected="!rawMode && activeView === group.key"
                  @click="selectView(group.key)"
                >
                  <motion.span
                    v-if="!rawMode && activeView === group.key"
                    :layout-id="`inline-cfg-tab-pill-${target}-${pluginId}`"
                    class="inline-cfg-tab-thumb"
                    :transition="SPRING_PILL"
                    aria-hidden="true"
                  />
                  <span class="inline-cfg-tab-inner">
                    <span class="inline-cfg-tab-label">{{ group.label }}</span>
                    <span class="inline-cfg-tab-count mono">{{ group.fields.length }}</span>
                  </span>
                </button>
              </div>
            </div>

            <div
              v-if="pageNavigation.pages.value.length || pageNavigation.loading.value || pageNavigation.error.value"
              class="inline-cfg-section"
            >
              <p class="inline-cfg-side-label">{{ target === 'adapter' ? '扩展页面' : '插件页面' }}</p>
              <p v-if="pageNavigation.loading.value" class="inline-cfg-side-note">页面加载中…</p>
              <div v-else-if="pageNavigation.error.value" class="inline-cfg-side-note is-error">
                <span>{{ pageNavigation.error.value }}</span>
                <button type="button" class="md-button text compact" @click="pageNavigation.load">重试</button>
              </div>
              <div v-else class="inline-cfg-tabs" role="tablist" aria-label="自定义页面" aria-orientation="vertical">
                <button
                  v-for="page in pageNavigation.pages.value"
                  :key="page.id"
                  type="button"
                  role="tab"
                  class="inline-cfg-tab"
                  :class="{ active: !rawMode && activeView === pluginPageView(page.id) }"
                  :aria-selected="!rawMode && activeView === pluginPageView(page.id)"
                  @click="selectView(pluginPageView(page.id))"
                >
                  <motion.span
                    v-if="!rawMode && activeView === pluginPageView(page.id)"
                    :layout-id="`inline-cfg-tab-pill-${target}-${pluginId}`"
                    class="inline-cfg-tab-thumb"
                    :transition="SPRING_PILL"
                    aria-hidden="true"
                  />
                  <span class="inline-cfg-tab-inner">
                    <MdIcon :name="pageNavIcon(page.icon)" class="inline-cfg-tab-icon" />
                    <span class="inline-cfg-tab-label">{{ page.title }}</span>
                  </span>
                </button>
              </div>
            </div>

            <div v-if="metaNavItems.length" class="inline-cfg-section">
              <p class="inline-cfg-side-label">{{ target === 'adapter' ? '实例与路由' : '路由与监听' }}</p>
              <div class="inline-cfg-tabs" role="tablist" aria-label="实例与路由" aria-orientation="vertical">
                <button
                  v-for="item in metaNavItems"
                  :key="item.key"
                  type="button"
                  role="tab"
                  class="inline-cfg-tab"
                  :class="{ active: !rawMode && activeView === item.key }"
                  :aria-selected="!rawMode && activeView === item.key"
                  @click="selectView(item.key)"
                >
                  <motion.span
                    v-if="!rawMode && activeView === item.key"
                    :layout-id="`inline-cfg-tab-pill-${target}-${pluginId}`"
                    class="inline-cfg-tab-thumb"
                    :transition="SPRING_PILL"
                    aria-hidden="true"
                  />
                  <span class="inline-cfg-tab-inner">
                    <MdIcon :name="item.icon" class="inline-cfg-tab-icon" />
                    <span class="inline-cfg-tab-label">{{ item.label }}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </LayoutGroup>
      </div>
      <div v-else class="inline-cfg-title">
        <span class="inline-cfg-icon" aria-hidden="true"><MdIcon :name="rawMode ? 'code' : 'settings'" /></span>
        <strong>{{ rawMode ? 'config.toml' : target === 'adapter' ? '实例配置' : '插件配置' }}</strong>
      </div>

      <div v-if="$slots['side-actions']" class="inline-cfg-side-actions">
        <slot name="side-actions" />
      </div>

      <div v-if="!activePage && (state.rawConfigAvailable.value || rawMode)" class="inline-cfg-side-foot">
        <button
          type="button"
          class="md-button outlined compact raw-toggle-btn"
          @click="toggleRawMode"
        >
          <MdIcon :name="rawMode ? 'settings' : 'code'" />
          <span>{{ rawMode ? '表单编辑' : 'config.toml' }}</span>
        </button>
      </div>
    </aside>

    <div class="inline-cfg-main">
      <div v-if="!showSidebar" class="inline-cfg-head">
        <div class="inline-cfg-title">
          <span class="inline-cfg-icon" aria-hidden="true"><MdIcon :name="rawMode ? 'code' : 'settings'" /></span>
          <strong>{{ rawMode ? 'config.toml' : target === 'adapter' ? '实例配置' : '插件配置' }}</strong>
        </div>

        <button
          v-if="!activePage && (state.rawConfigAvailable.value || rawMode)"
          type="button"
          class="md-button outlined compact raw-toggle-btn"
          @click="toggleRawMode"
        >
          <MdIcon :name="rawMode ? 'settings' : 'code'" />
          <span>{{ rawMode ? '表单编辑' : 'config.toml' }}</span>
        </button>
      </div>

      <div v-if="rawMode" class="inline-cfg-raw">
        <p v-if="raw.loading.value && !raw.content.value" class="inline-cfg-note">正在读取 config.toml…</p>
        <RawConfigEditor v-else v-model="raw.content.value" :error="raw.error.value" :readonly="raw.saving.value" />
      </div>
      <p v-else-if="state.loadError.value" class="inline-cfg-note error">{{ state.loadError.value }}</p>
      <p v-else-if="state.loading.value" class="inline-cfg-note">正在读取配置…</p>
      <div v-else class="inline-cfg-body" :class="{ 'is-page': Boolean(activePage) }">
        <PluginPagePanel
          v-if="activePage"
          :key="`${target}:${pluginId}:${activePage.id}`"
          :plugin-id="pluginId"
          :definition="activePage"
          :owner-kind="target === 'adapter' ? 'adapters' : 'plugins'"
        />
        <PluginConfigForm
          v-else
          v-model:instance="instanceDraft"
          :instance-error="instanceDirty ? idError : ''"
          v-model:route-groups="state.routeGroups.value"
          :view="activeView"
          :groups="state.groups.value"
          :config="state.config"
          :routes="state.routes"
          :listeners="state.listeners.value"
        />
      </div>

      <div v-if="!activePage" class="inline-cfg-foot">
        <span v-if="!rawMode && state.saveMessage.value && !dirty" class="inline-cfg-saved">
          {{ state.saveMessage.value }}
        </span>
        <span v-else-if="dirty" class="inline-cfg-dirty">有未保存的修改</span>
        <span v-else class="inline-cfg-hint">
          {{ pluginName }}<template v-if="pluginVersion"> · v{{ pluginVersion }}</template>
        </span>
        <button
          type="button"
          class="md-button filled compact"
          :disabled="!dirty || state.saving.value || raw.saving.value || instanceSaving || Boolean(!rawMode && instanceDirty && idError)"
          @click="handleSave"
        >
          {{ (state.saving.value || raw.saving.value || instanceSaving) ? '保存中…' : '保存更改' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'
import { LayoutGroup, motion } from 'motion-v'
import { ElMessage } from 'element-plus'
import { getApiErrorMessage, updateAdapterInstance } from '../../../api'
import MdIcon from '../../../components/MdIcon.vue'
import { SPRING_PILL } from '../../../features/motionPresets'
import {
  INSTANCE_VIEW,
  LISTENERS_VIEW,
  ROUTES_VIEW,
  applyStatusMessage,
  usePluginConfig,
  type ConfigTarget
} from '../../pluginConfig/usePluginConfig'
import { useRawConfig } from '../../pluginConfig/useRawConfig'
import PluginConfigForm from '../../pluginConfig/components/PluginConfigForm.vue'
import RawConfigEditor from '../../pluginConfig/components/RawConfigEditor.vue'
import PluginPagePanel from '../../pluginPages/PluginPagePanel.vue'
import { pluginPageView, selectedPluginPage, usePluginPages } from '../../pluginPages/usePluginPages'

const props = withDefaults(defineProps<{
  pluginId: string
  pluginName: string
  pluginVersion?: string
  target?: ConfigTarget
}>(), {
  pluginVersion: '',
  target: 'plugin'
})

const emit = defineEmits<{
  'instance-saved': [id: string]
}>()

const pluginIdRef = toRef(props, 'pluginId')
const state = usePluginConfig(pluginIdRef, () => props.target)
const raw = useRawConfig(pluginIdRef, () => props.target)
const pageNavigation = usePluginPages(pluginIdRef, () => Boolean(props.pluginId), () => props.target)
const rawMode = ref(false)
const activeView = ref('')

// Instance name / ID drafts (adapters only)
const instanceDraft = ref<{ id: string; name: string } | null>(null)
const instanceSaving = ref(false)
watch(() => [props.pluginId, props.pluginName, props.target], () => {
  rawMode.value = false
  instanceDraft.value = props.target === 'adapter' ? { id: props.pluginId, name: props.pluginName } : null
}, { immediate: true })

const draftId = computed(() => instanceDraft.value?.id ?? '')
const draftName = computed(() => instanceDraft.value?.name ?? '')
const instanceDirty = computed(() => props.target === 'adapter'
  && (draftId.value.trim() !== props.pluginId || draftName.value.trim() !== props.pluginName))

const idError = computed(() => {
  const id = draftId.value.trim()
  if (!id) return '实例 ID 不能为空。'
  return /^[A-Za-z0-9._-]{1,64}$/.test(id) ? '' : '实例 ID 最多 64 个字符，只能使用英文字母、数字、点、横线和下划线。'
})

const metaNavItems = computed(() => {
  const items: Array<{ key: string; label: string; icon: string }> = []
  if (props.target === 'adapter') {
    items.push({ key: INSTANCE_VIEW, label: '实例', icon: 'code' })
  }
  if (state.hasRoutes.value) {
    items.push({ key: ROUTES_VIEW, label: '路由', icon: 'link' })
    if (state.listeners.value !== undefined) {
      items.push({ key: LISTENERS_VIEW, label: '监听', icon: 'hearing' })
    }
  }
  return items
})

const navItems = computed(() => [
  ...state.groups.value.map(g => ({ key: g.key, label: g.label })),
  ...pageNavigation.pages.value.map(page => ({ key: pluginPageView(page.id), label: page.title })),
  ...metaNavItems.value.map(item => ({ key: item.key, label: item.label }))
])

const hasNavContent = computed(() =>
  navItems.value.length > 0 || pageNavigation.loading.value || Boolean(pageNavigation.error.value))

const activePage = computed(() => selectedPluginPage(pageNavigation.pages.value, activeView.value))
const showSidebar = computed(() =>
  hasNavContent.value || (!activePage.value && (state.rawConfigAvailable.value || rawMode.value)))
const dirty = computed(() => rawMode.value ? raw.dirty.value : state.dirty.value || instanceDirty.value)

function selectView(view: string) {
  rawMode.value = false
  activeView.value = view
}

function pageNavIcon(icon?: string | null) {
  const key = (icon ?? '').toLowerCase()
  if (key.includes('qr') || key.includes('key') || key.includes('lock') || key.includes('shield')) return 'shield'
  if (key.includes('folder')) return 'folder'
  return 'description'
}

watch(navItems, items => {
  if (!items.length) {
    activeView.value = ''
  } else if (!items.some(i => i.key === activeView.value)) {
    activeView.value = items[0].key
  }
}, { immediate: true })

async function toggleRawMode() {
  rawMode.value = !rawMode.value
  if (rawMode.value) {
    await raw.load()
  }
}

async function handleSave() {
  if (rawMode.value) {
    const result = await raw.save()
    if (result) {
      ElMessage.success(applyStatusMessage(result === 'saved' ? undefined : result) || 'config.toml 已保存')
      await state.load()
    }
    return
  }
  if (state.dirty.value) {
    const ok = await state.save()
    if (!ok) return
  }
  if (instanceDirty.value) {
    if (idError.value) {
      activeView.value = INSTANCE_VIEW
      return
    }
    instanceSaving.value = true
    try {
      const response = await updateAdapterInstance(props.pluginId, draftId.value.trim(), draftName.value.trim())
      emit('instance-saved', response.adapter?.id || draftId.value.trim())
      if (!response.ok) {
        ElMessage.warning(response.message)
        return
      }
    } catch (cause) {
      ElMessage.error(getApiErrorMessage(cause, '保存实例失败。'))
      return
    } finally {
      instanceSaving.value = false
    }
  }
  ElMessage.success(state.saveMessage.value || '配置已保存')
}
</script>

<style scoped>
.inline-cfg {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.inline-cfg.has-sidebar {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr);
}

.inline-cfg-side {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--md-space-2);
  padding: var(--md-space-3);
  border-right: 1px solid var(--app-card-outline);
  background: var(--md-sys-color-surface-container-low);
}

.inline-cfg-side-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant) transparent;
}

.inline-cfg-side-label {
  margin: 0 0 var(--md-space-2);
  padding: 0 var(--md-space-3);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-label-small);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
}

.inline-cfg-sections {
  display: flex;
  flex-direction: column;
  gap: var(--md-space-3);
}

.inline-cfg-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.inline-cfg-side-note {
  margin: 0;
  padding: 2px var(--md-space-3);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
}

.inline-cfg-side-note.is-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-2);
  color: var(--md-sys-color-error);
}

.inline-cfg-side-actions {
  flex: 0 0 auto;
  padding-top: var(--md-space-2);
  border-top: 1px solid var(--app-card-outline);
}

.inline-cfg-side-foot {
  flex: 0 0 auto;
  padding-top: var(--md-space-2);
  border-top: 1px solid var(--app-card-outline);
}

.inline-cfg-side-foot .raw-toggle-btn {
  width: 100%;
  justify-content: center;
}

.inline-cfg-main {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--app-card);
}

.inline-cfg-head {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-5);
  border-bottom: 1px solid var(--app-card-outline);
}

.inline-cfg-title {
  display: inline-flex;
  align-items: center;
  gap: var(--md-space-2);
}

.inline-cfg-icon {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--app-inset);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 16px;
}

.inline-cfg-title strong {
  color: var(--md-sys-color-on-surface);
  font: var(--md-sys-typescale-title-small);
  font-weight: 600;
}

.inline-cfg-tabs {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.inline-cfg-tab {
  position: relative;
  width: 100%;
  height: 34px;
  display: flex;
  align-items: center;
  padding: 0 var(--md-space-3);
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font: var(--md-sys-typescale-label-medium);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

@media (hover: hover) and (pointer: fine) {
  .inline-cfg-tab:not(.active):hover {
    background: color-mix(in srgb, var(--md-sys-color-on-surface) var(--md-sys-state-hover-opacity), transparent);
    color: var(--md-sys-color-on-surface);
  }
}

.inline-cfg-tab.active {
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}

.inline-cfg-tab-thumb {
  position: absolute;
  inset: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  pointer-events: none;
}

.inline-cfg-tab-inner {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
}

.inline-cfg-tab-icon {
  font-size: 15px;
  opacity: 0.82;
}

.inline-cfg-tab-label {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
}

.inline-cfg-tab-count {
  flex: 0 0 auto;
  font-size: 11px;
  opacity: 0.65;
  font-variant-numeric: tabular-nums;
}

.inline-cfg-body.is-page {
  display: flex;
  flex-direction: column;
  padding: var(--md-space-4);
}

.inline-cfg-body.is-page :deep(.web-page) {
  flex: 1 1 auto;
  min-height: 0;
}

.inline-cfg-body.is-page :deep(.web-page iframe) {
  flex: 1 1 auto;
  min-height: 520px;
}

.raw-toggle-btn {
  height: 32px;
  padding: 0 var(--md-space-3);
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 12px;
}

.raw-toggle-btn .md-icon {
  font-size: 15px;
}

.inline-cfg-body,
.inline-cfg-raw {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: var(--md-space-5);
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant) transparent;
}

.inline-cfg-note {
  flex: 1;
  margin: 0;
  padding: var(--md-space-8) var(--md-space-5);
  color: var(--app-text-muted);
  font: var(--md-sys-typescale-body-small);
  text-align: center;
}

.inline-cfg-note.error {
  color: var(--md-sys-color-error);
}

.inline-cfg-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--md-space-3);
  padding: var(--md-space-3) var(--md-space-5);
  border-top: 1px solid var(--app-card-outline);
  background: var(--app-card);
}

.inline-cfg-saved,
.inline-cfg-dirty,
.inline-cfg-hint {
  margin-right: auto;
  font: var(--md-sys-typescale-label-small);
  color: var(--app-text-muted);
}

.inline-cfg-dirty {
  color: var(--md-sys-color-warning);
  font-weight: 500;
}

@media (max-width: 820px) {
  .inline-cfg,
  .inline-cfg.has-sidebar {
    display: flex;
    flex-direction: column;
    height: auto;
    overflow: visible;
  }

  .inline-cfg-side {
    flex-direction: column;
    gap: var(--md-space-2);
    padding: var(--md-space-2) var(--md-space-3);
    border-right: 0;
    border-bottom: 1px solid var(--app-card-outline);
  }

  .inline-cfg-side-label {
    display: none;
  }

  .inline-cfg-side-scroll {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .inline-cfg-side-scroll::-webkit-scrollbar {
    display: none;
  }

  .inline-cfg-sections {
    flex-direction: row;
    align-items: center;
    gap: 6px;
  }

  .inline-cfg-section {
    flex: 0 0 auto;
  }

  .inline-cfg-tabs {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    min-width: 0;
    padding: 3px;
    border-radius: var(--md-sys-shape-corner-full);
    background: var(--md-sys-color-surface-container-high);
  }

  .inline-cfg-tabs::-webkit-scrollbar {
    display: none;
  }

  .inline-cfg-tab {
    flex: 0 0 auto;
    width: auto;
    height: 28px;
    padding: 0 12px;
  }

  .inline-cfg-tab.active {
    color: var(--md-sys-color-on-surface);
  }

  .inline-cfg-tab-thumb {
    background: var(--md-sys-color-surface-bright);
    box-shadow: var(--md-sys-elevation-soft);
  }

  .inline-cfg-side-foot {
    padding-top: 0;
    border-top: 0;
  }

  .inline-cfg-side-foot .raw-toggle-btn {
    width: auto;
  }

  .inline-cfg-main {
    overflow: visible;
  }

  .inline-cfg-body,
  .inline-cfg-raw {
    overflow-y: visible;
    padding: var(--md-space-4) var(--md-space-3);
  }

  .inline-cfg-foot {
    padding: var(--md-space-3);
  }
}
</style>
