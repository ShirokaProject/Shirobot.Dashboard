<template>
  <div class="config-page">
    <nav class="page-nav panel" aria-label="配置分类">
      <LayoutGroup id="config-nav-tabs">
        <div class="nav-sections">
          <div v-if="groups.length" class="nav-section">
            <p class="nav-section-label">主程序配置</p>
            <div class="nav-list">
              <button
                v-for="group in groups"
                :key="group.key"
                type="button"
                class="nav-pill"
                :class="{ selected: isGroupSelected(group.key) }"
                :aria-current="isGroupSelected(group.key) ? 'true' : undefined"
                @click="activeGroup = group.key"
              >
                <motion.span
                  v-if="isGroupSelected(group.key)"
                  layout-id="config-nav-thumb"
                  class="nav-pill-thumb"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="nav-pill-inner">
                  <MdIcon :name="group.icon" />
                  <span class="nav-pill-label">{{ group.label }}</span>
                  <small class="mono">{{ group.fields.length }}</small>
                </span>
              </button>
            </div>
          </div>

          <div v-if="groups.length" class="nav-divider" aria-hidden="true" />

          <div class="nav-section">
            <p class="nav-section-label">面板与维护</p>
            <div class="nav-list">
              <button
                type="button"
                class="nav-pill"
                :class="{ selected: isAppearance }"
                :aria-current="isAppearance ? 'true' : undefined"
                @click="activeGroup = APPEARANCE_GROUP_KEY"
              >
                <motion.span
                  v-if="isAppearance"
                  layout-id="config-nav-thumb"
                  class="nav-pill-thumb"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="nav-pill-inner">
                  <MdIcon name="settings" />
                  <span class="nav-pill-label">面板设置</span>
                  <small>本地</small>
                </span>
              </button>
              <button
                type="button"
                class="nav-pill"
                :class="{ selected: isDataMigration }"
                :aria-current="isDataMigration ? 'true' : undefined"
                @click="activeGroup = DATA_MIGRATION_GROUP_KEY"
              >
                <motion.span
                  v-if="isDataMigration"
                  layout-id="config-nav-thumb"
                  class="nav-pill-thumb"
                  :transition="SPRING_PILL"
                  aria-hidden="true"
                />
                <span class="nav-pill-inner">
                  <MdIcon name="deployed_code" />
                  <span class="nav-pill-label">数据迁移</span>
                  <small>迁出/入</small>
                </span>
              </button>
            </div>
          </div>
        </div>
      </LayoutGroup>
      <p class="nav-foot">
        主程序配置保存后写入宿主配置文件；面板设置仅保存在当前浏览器。
        <a :href="DOCS_URL" target="_blank" rel="noreferrer">查看文档<MdIcon name="open_in_new" /></a>
      </p>
    </nav>

    <section class="page-editor panel">
      <header class="page-head">
        <span class="head-icon" aria-hidden="true">
          <MdIcon :name="isAppearance ? 'settings' : isDataMigration ? 'deployed_code' : (currentGroup?.icon ?? '')" />
        </span>
        <div class="head-title">
          <h2>{{ isAppearance ? '面板设置' : isDataMigration ? '数据迁移' : (currentGroup?.label ?? '主程序配置') }}</h2>
          <p>{{ isAppearance ? '管理主题色、明暗模式、字体，以及 #demo 演示入口与多后端切换开关，仅保存在当前浏览器。' : isDataMigration ? '快速迁出或迁入主程序配置、适配器与插件目录，便于备份或跨设备迁移。' : (currentGroup?.description ?? '配置字段由主程序 Schema 描述。') }}</p>
        </div>
        <template v-if="isAppearance" />
        <template v-else-if="isDataMigration">
          <div class="button-group">
            <button type="button" class="md-button tonal" @click="migrationPanel?.loadSummary()">
              <MdIcon name="refresh" />刷新概览
            </button>
          </div>
        </template>
        <template v-else>
          <!-- The reason is in the toast; repeating it here would crowd the title. -->
          <span v-if="saveError" class="head-state error" :title="saveError"><span class="status-dot error" aria-hidden="true"></span>保存失败</span>
          <span v-else-if="dirty" class="head-state"><span class="status-dot warning" aria-hidden="true"></span>有未保存的修改</span>
          <div class="button-group">
            <button type="button" class="md-button tonal" :disabled="!dirty || saving || loading || !!loadError" @click="discard">放弃修改</button>
            <button type="button" class="md-button filled" :disabled="!dirty || saving || loading || !!loadError" @click="save">保存</button>
          </div>
        </template>
      </header>

      <div class="page-body">
        <motion.div
          :key="bodySwapKey"
          class="page-body-inner"
          :initial="{ opacity: 0, y: 4 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="EASE_SWAP"
        >
          <AppearancePanel v-if="isAppearance" />
          <DataMigrationPanel v-else-if="isDataMigration" ref="migrationPanel" />
          <template v-else>
            <div v-if="loadError" class="notice">
              <MdIcon name="error" class="notice-icon error" />
              <div>
                <strong>没有读到主程序配置</strong>
                <span>{{ loadError }}</span>
              </div>
              <button type="button" class="md-button text compact" @click="loadConfig"><MdIcon name="refresh" />重试</button>
            </div>
            <div v-if="loadWarning" class="notice">
              <MdIcon name="error" class="notice-icon" />
              <div>
                <strong>配置包含空值</strong>
                <span>{{ loadWarning }}</span>
              </div>
            </div>
            <div v-if="activeGroup === 'notifications' && !loading && !loadError" class="notice">
              <MdIcon name="send" class="notice-icon" />
              <div>
                <strong>发送测试通知</strong>
                <span>先打开并保存「推送 Owner 通知」，再给所有 Owner 私聊发一条测试消息；测试不受各类通知开关影响。</span>
              </div>
              <button type="button" class="md-button tonal compact" :disabled="testing" @click="sendTest">
                <MdIcon name="send" />{{ testing ? '发送中…' : '发送测试' }}
              </button>
            </div>
            <p v-if="loading" class="page-note">正在读取配置…</p>
            <div v-else-if="currentGroup" class="group-card">
              <ConfigFieldRow
                v-for="field in currentGroup.fields"
                :key="field.path"
                :field="field"
                :id-prefix="field.path"
                :model-value="fieldValue(field.path) as PluginConfigValue | undefined"
                @update:model-value="setFieldValue(field.path, $event)"
              />
            </div>
            <p v-else class="page-note">后端没有提供可编辑的配置字段。</p>
          </template>
        </motion.div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { LayoutGroup, motion } from 'motion-v'
import { EASE_SWAP, SPRING_PILL } from '../../features/motionPresets'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import MdIcon from '../../components/MdIcon.vue'
import { DOCS_URL } from '../../features/docs'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getApiErrorMessage, sendTestNotification, type PluginConfigValue } from '../../api'
import ConfigFieldRow from '../pluginConfig/components/ConfigFieldRow.vue'
import AppearancePanel from './components/AppearancePanel.vue'
import DataMigrationPanel from './components/DataMigrationPanel.vue'
import { APPEARANCE_GROUP_KEY, DATA_MIGRATION_GROUP_KEY, useConfigPage } from './Config'

const {
  activeGroup,
  currentGroup,
  groups,
  loading,
  saving,
  loadError,
  loadWarning,
  saveError,
  dirty,
  loadConfig,
  saveConfig,
  discard,
  setFieldValue,
  fieldValue
} = useConfigPage()

const isAppearance = computed(() => activeGroup.value === APPEARANCE_GROUP_KEY)
const isDataMigration = computed(() => activeGroup.value === DATA_MIGRATION_GROUP_KEY)
const bodySwapKey = computed(() => activeGroup.value || (loading.value ? 'loading' : 'empty'))
function isGroupSelected(key: string) {
  return !isAppearance.value && !isDataMigration.value && activeGroup.value === key
}
const route = useRoute()
watch(() => route.query.group, group => {
  if (group === APPEARANCE_GROUP_KEY || group === DATA_MIGRATION_GROUP_KEY) activeGroup.value = group
}, { immediate: true })
const migrationPanel = ref<InstanceType<typeof DataMigrationPanel> | null>(null)
const testing = ref(false)

async function sendTest() {
  testing.value = true
  try {
    const result = await sendTestNotification()
    if (result.ok && result.failures.length === 0) ElMessage.success(result.message)
    else ElMessage.warning(result.failures.length ? `${result.message}\n${result.failures.join('\n')}` : result.message)
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '发送测试通知失败'))
  } finally {
    testing.value = false
  }
}

async function save() {
  if (await saveConfig()) ElMessage.success('配置已保存')
}

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  try {
    await ElMessageBox.confirm('修改还没有保存，离开后会丢失。', '放弃修改？', {
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑',
      confirmButtonClass: 'el-button--danger'
    })
    return true
  } catch {
    return false
  }
})
</script>

<style scoped src="./Config.css"></style>
