<template>
  <div class="config-page">
    <nav v-indicator class="page-nav panel" aria-label="配置分类">
      <button
        v-for="group in groups"
        :key="group.key"
        type="button"
        class="nav-pill"
        :class="{ selected: activeGroup === group.key }"
        :aria-current="activeGroup === group.key ? 'true' : undefined"
        @click="activeGroup = group.key"
      >
        <MdIcon :name="group.icon" />
        <span>{{ group.label }}</span>
        <small>{{ group.fields.length }}</small>
      </button>
      <button
        type="button"
        class="nav-pill"
        :class="{ selected: isDataMigration }"
        :aria-current="isDataMigration ? 'true' : undefined"
        @click="activeGroup = DATA_MIGRATION_GROUP_KEY"
      >
        <MdIcon name="deployed_code" />
        <span>数据迁移</span>
        <small>迁出/入</small>
      </button>
      <p class="nav-foot">
        配置项和分类由主程序提供，保存后写入主程序配置文件。
        <a :href="DOCS_URL" target="_blank" rel="noreferrer">查看文档<MdIcon name="open_in_new" /></a>
      </p>
    </nav>

    <section class="page-editor panel">
      <header class="page-head">
        <span class="head-icon" aria-hidden="true">
          <MdIcon :name="isDataMigration ? 'deployed_code' : (currentGroup?.icon ?? '')" />
        </span>
        <div class="head-title">
          <h2>{{ isDataMigration ? '数据迁移' : (currentGroup?.label ?? '主程序配置') }}</h2>
          <p>{{ isDataMigration ? '快速迁出或迁入主程序配置、适配器与插件目录，便于备份或跨设备迁移。' : (currentGroup?.description ?? '配置字段由主程序 Schema 描述。') }}</p>
        </div>
        <template v-if="isDataMigration">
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

      <div v-swap="activeGroup" class="page-body">
        <DataMigrationPanel v-if="isDataMigration" ref="migrationPanel" />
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
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { vIndicator, vSwap } from '../../features/motion'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import MdIcon from '../../components/MdIcon.vue'
import { DOCS_URL } from '../../features/docs'
import { computed, ref } from 'vue'
import { getApiErrorMessage, sendTestNotification, type PluginConfigValue } from '../../api'
import ConfigFieldRow from '../pluginConfig/components/ConfigFieldRow.vue'
import DataMigrationPanel from './components/DataMigrationPanel.vue'
import { DATA_MIGRATION_GROUP_KEY, useConfigPage } from './Config'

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

const isDataMigration = computed(() => activeGroup.value === DATA_MIGRATION_GROUP_KEY)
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
