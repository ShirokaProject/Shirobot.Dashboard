<template>
  <div class="migration-panel">
    <MigrationFilePicker v-if="picker && currentGroup" v-model="pickerOpen"
      :title="`${picker.importing ? '迁入' : '迁出'} · 选择${names[picker.scope]}文件`"
      :scope="picker.scope" :files="currentGroup.files"
      :initial="!picker.importing && !exportScope[picker.scope] ? [] : currentGroup.paths"
      @apply="applySelection" />
    <div v-if="summaryError" class="migration-notice error">
      <MdIcon name="error" class="notice-icon error" />
      <div class="notice-copy">
        <strong>无法读取本机数据概览</strong>
        <span>{{ summaryError }}</span>
      </div>
      <button type="button" class="md-button text compact" @click="loadSummary">
        <MdIcon name="refresh" />重试
      </button>
    </div>

    <div v-if="summary?.pending_import" class="migration-notice pending">
      <MdIcon name="restart_alt" class="notice-icon" />
      <div class="notice-copy">
        <strong>已有待应用的数据迁移包（重启宿主后生效）</strong>
        <span>
          模式：{{ formatModeLabel(summary.pending_import.mode) }}
          · 共 {{ summary.pending_import.total_files }} 个文件（{{ formatBytes(summary.pending_import.total_bytes) }}）
          <template v-if="summary.pending_import.preserve_api_config"> · 保留本机 [api] 配置</template>
          <template v-if="summary.pending_import.source_file"> · 来源 {{ summary.pending_import.source_file }}</template>
          <template v-if="summary.pending_import.staged_at"> · {{ formatTime(summary.pending_import.staged_at) }}</template>
        </span>
      </div>
      <div class="notice-actions">
        <button type="button" class="md-button text compact" :disabled="discardingPending || restartingHost" @click="cancelPending">
          {{ discardingPending ? '取消中…' : '取消暂存' }}
        </button>
        <button type="button" class="md-button filled compact" :disabled="discardingPending || restartingHost" @click="restartNow">
          <MdIcon name="restart_alt" />{{ restartingHost ? '重启中…' : '立即重启应用' }}
        </button>
      </div>
    </div>

    <!-- Quick Export -->
    <section class="migration-card">
      <header class="card-head">
        <div>
          <h3>快速迁出</h3>
          <p>将主程序配置、适配器与插件目录打包为 .zip 下载，自动排除 .shirobot/native、.update、.tmp 等可重建缓存与临时文件。</p>
        </div>
        <span v-if="summary && !loadingSummary" class="card-badge">
          <template v-if="summary.entries">
            {{ outgoing.count + Number(exportScope.config && summary.config.exists) }} 个文件 ·
            {{ formatBytes(outgoing.bytes + (exportScope.config ? summary.config.bytes : 0)) }}
          </template>
          <template v-else>{{ summary.total_files }} 个文件 · {{ formatBytes(summary.total_bytes) }}</template>
        </span>
      </header>

      <div class="card-rows">
        <div class="migration-row">
          <div class="row-copy">
            <strong>主程序配置 <code>config.toml</code></strong>
            <p v-if="summary">
              {{ summary.config.exists ? `已就绪 · ${formatBytes(summary.config.bytes)}` : '当前目录尚未生成 config.toml' }}
            </p>
            <p v-else>正在统计…</p>
          </div>
          <el-switch v-model="exportScope.config" :disabled="exporting || (summary !== null && !summary.config.exists)" />
        </div>

        <div v-for="scope in scopes" :key="scope" class="migration-row">
          <div class="row-copy">
            <strong>{{ names[scope] }}目录 <code>{{ scope }}/</code></strong>
            <p v-if="outgoing[scope].partial">
              已选 {{ outgoing[scope].paths.length }} / {{ outgoing[scope].files.length }} 个文件 · {{ formatBytes(outgoing[scope].bytes) }}
            </p>
            <p v-else-if="summary">
              {{ summary.entries ? outgoing[scope].files.length : summary[scope].files }} 个文件 · {{ formatBytes(summary[scope].bytes) }}
              <template v-if="summary[scope].items.length"> · 包含 {{ formatItemList(summary[scope].items) }}</template>
            </p>
            <p v-else>正在统计…</p>
          </div>
          <div class="scope-actions">
            <button v-if="outgoing[scope].files.length" type="button" class="md-button outlined compact"
              :disabled="exporting" @click="picker = { scope, importing: false }">
              <MdIcon name="folder" />选择文件
            </button>
            <el-switch v-model="exportScope[scope]" :aria-label="`迁出${names[scope]}`" :disabled="exporting" />
          </div>
        </div>
      </div>

      <footer class="card-foot">
        <span class="foot-hint">包含凭据、会话与插件数据，请妥善保管导出的压缩包。</span>
        <button
          type="button"
          class="md-button filled"
          :disabled="exporting || !canExport"
          @click="handleExport"
        >
          <MdIcon name="download" />{{ exporting ? '正在打包下载…' : '打包并下载 (.zip)' }}
        </button>
      </footer>
    </section>

    <!-- Quick Import -->
    <section class="migration-card">
      <header class="card-head">
        <div>
          <h3>快速迁入</h3>
          <p>上传另一台电脑导出的迁移压缩包；校验预览后暂存并在宿主重启时原子替换，避免运行中文件占用冲突。</p>
        </div>
      </header>

      <div v-if="!preview" class="import-drop-wrap">
        <input
          ref="fileInput"
          type="file"
          accept=".zip"
          class="sr-only"
          @change="handleFileInputChange"
        />
        <div
          class="import-dropzone"
          :class="{ hovering: dragHovering, busy: uploading }"
          role="button"
          tabindex="0"
          :aria-disabled="uploading ? 'true' : undefined"
          @click="openFilePicker"
          @keydown.enter.prevent="openFilePicker"
          @keydown.space.prevent="openFilePicker"
          @dragenter.prevent="onDragEnter"
          @dragover.prevent="onDragOver"
          @dragleave.prevent="onDragLeave"
          @drop.prevent="onDrop"
        >
          <span class="drop-icon" aria-hidden="true"><MdIcon name="upload" /></span>
          <strong>{{ uploading ? '正在上传并校验迁移包…' : '拖拽 .zip 迁移包到这里，或点击选择文件' }}</strong>
          <span>支持 ShiroBot 导出的 .zip 迁移包（最大 512 MiB），导入前会先校验结构与配置语法。</span>
        </div>
        <div v-if="importError" class="inline-error">
          <MdIcon name="error" /><span>{{ importError }}</span>
        </div>
      </div>

      <div v-else class="import-preview">
        <div class="preview-head">
          <span class="preview-badge"><MdIcon name="check_circle" />校验通过</span>
          <strong>{{ preview.file_name }}</strong>
          <small>{{ formatBytes(preview.size) }}</small>
          <small v-if="preview.manifest">
            · 来源 ShiroBot {{ preview.manifest.host_version }}
            · {{ formatTime(preview.manifest.exported_at) }}
          </small>
        </div>

        <div v-for="(warning, idx) in preview.warnings" :key="idx" class="inline-warning">
          <MdIcon name="error" /><span>{{ warning }}</span>
        </div>

        <dl class="preview-facts">
          <div>
            <dt>主程序配置</dt>
            <dd>{{ preview.contents.has_config ? '包含 config.toml' : '不包含' }}</dd>
          </div>
          <div v-for="scope in scopes" :key="scope">
            <dt>{{ names[scope] }}目录</dt>
            <dd v-if="incoming[scope].files.length">
              已选 {{ incoming[scope].paths.length }} / {{ incoming[scope].files.length }} 个文件
              <button type="button" class="md-button text compact" :disabled="confirming"
                @click="picker = { scope, importing: true }">选择文件</button>
            </dd>
            <dd v-else>
              {{ preview.contents.entries ? 0 : (scope === 'adapters' ? preview.contents.adapter_files : preview.contents.plugin_files) }} 个文件
              <span v-if="preview.contents[scope].length" class="fact-sub">{{ formatItemList(preview.contents[scope]) }}</span>
            </dd>
          </div>
          <div>
            <dt>预计写入</dt>
            <dd>共 {{ preview.contents.entries ? incoming.count + preview.contents.config_files : preview.contents.total_files }} 个文件 · 解压约 {{ formatBytes(importBytes) }}</dd>
          </div>
        </dl>

        <div class="card-rows preview-options">
          <div class="migration-row stacked">
            <div class="row-copy">
              <strong>导入方式</strong>
              <p v-if="mergeOnly">部分迁入仅合并同名文件，保留本机其他文件。</p>
              <p v-else>只影响压缩包中实际包含的目录；不包含的目录不会被改动。</p>
            </div>
            <div class="mode-grid" role="radiogroup" aria-label="导入方式">
              <button
                type="button"
                class="mode-option"
                :class="{ selected: importMode === 'replace' }"
                :aria-checked="importMode === 'replace'"
                role="radio"
                :disabled="mergeOnly"
                @click="importMode = 'replace'"
              >
                <strong>清空替换（replace）</strong>
                <span>先清空本机对应目录，再完整还原迁移包内容；适合迁入到新电脑。</span>
              </button>
              <button
                type="button"
                class="mode-option"
                :class="{ selected: importMode === 'merge' }"
                :aria-checked="importMode === 'merge'"
                role="radio"
                @click="importMode = 'merge'"
              >
                <strong>覆盖合并（merge）</strong>
                <span>覆盖同名文件，保留本机原有的其他适配器与插件。</span>
              </button>
            </div>
          </div>

          <div v-if="preview.contents.has_config" class="migration-row">
            <div class="row-copy">
              <strong>保留本机 <code>[api]</code> 配置</strong>
              <p>导入 <code>config.toml</code> 时保留当前机器的监听地址与 API 密钥，避免重启后断连或需要重新登录。</p>
            </div>
            <el-switch v-model="preserveApiConfig" :disabled="confirming" />
          </div>

          <div v-if="preview.contents.has_config && !preserveApiConfig" class="inline-warning">
            <MdIcon name="error" />
            <span>关闭后将用迁移包覆盖本机 <code>[api]</code> 配置，重启后访问地址或 API 密钥可能变化，需要使用导入后的密钥重新登录。</span>
          </div>

          <div class="migration-row">
            <div class="row-copy">
              <strong>暂存后立即重启宿主</strong>
              <p>重启后在加载适配器与插件前完成文件替换；关闭则先暂存，待下次手动重启时应用。</p>
            </div>
            <el-switch v-model="restartAfterImport" :disabled="confirming" />
          </div>
        </div>

        <div v-if="importError" class="inline-error">
          <MdIcon name="error" /><span>{{ importError }}</span>
        </div>

        <footer class="card-foot">
          <button type="button" class="md-button tonal" :disabled="confirming" @click="cancelPreview">
            取消
          </button>
          <button type="button" class="md-button filled" :disabled="confirming || (!preview.contents.has_config && incoming.selected?.length === 0)" @click="handleConfirmImport">
            <MdIcon :name="restartAfterImport ? 'restart_alt' : 'upload'" />
            {{ confirming ? '正在暂存…' : (restartAfterImport ? '确认迁入并重启' : '确认暂存迁移包') }}
          </button>
        </footer>
      </div>
    </section>

    <div class="cli-tip">
      <MdIcon name="code" class="cli-tip-icon" />
      <div class="cli-tip-copy">
        <strong>CLI 控制台同样支持迁出与迁入</strong>
        <span>
          交互控制台：<code>export [路径]</code> / <code>import &lt;zip&gt; [--replace|--merge] [--preserve-api]</code>；
          离线命令行：<code>ShiroBot export</code> / <code>ShiroBot import &lt;zip&gt;</code>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import MigrationFilePicker from './MigrationFilePicker.vue'
import { selection, formatBytes, type Scope, type Picks } from './migrationFiles'
import MdIcon from '../../../components/MdIcon.vue'
import {
  confirmDataImport,
  discardDataImportUpload,
  discardPendingDataImport,
  exportHostData,
  getApiErrorMessage,
  getDataMigrationSummary,
  requestHostPower,
  uploadDataImportArchive,
  type DataImportMode,
  type DataImportPreviewResponse,
  type DataMigrationSummaryResponse
} from '../../../api'

const MAX_ARCHIVE_BYTES = 512 * 1024 * 1024

const summary = ref<DataMigrationSummaryResponse | null>(null)
const loadingSummary = ref(false)
const summaryError = ref('')

const exportScope = reactive({
  config: true,
  adapters: true,
  plugins: true
})
const exporting = ref(false)

const fileInput = ref<HTMLInputElement | null>(null)
const dragHovering = ref(false)
const uploading = ref(false)
const confirming = ref(false)
const discardingPending = ref(false)
const restartingHost = ref(false)
const importError = ref('')
const preview = ref<DataImportPreviewResponse | null>(null)
const importMode = ref<DataImportMode>('replace')
const preserveApiConfig = ref(true)
const restartAfterImport = ref(true)

const scopes = ['adapters', 'plugins'] as const
const names = { adapters: '适配器', plugins: '插件' }
const exportingPicks = ref<Picks>({})
const importingPicks = ref<Picks>({})
const outgoing = computed(() => selection(summary.value?.entries, exportingPicks.value, exportScope))
const incoming = computed(() => selection(preview.value?.contents.entries, importingPicks.value))
const mergeOnly = computed(() => !!(preview.value?.contents.partial || incoming.value.selected))
const importBytes = computed(() => {
  const data = preview.value?.contents
  return (data?.total_bytes ?? 0) - (data?.entries ?? []).reduce((n, f) => n + f.bytes, 0) + incoming.value.bytes
})
const picker = ref<{ scope: Scope; importing: boolean }>()
const pickerOpen = computed({
  get: () => !!picker.value,
  set: (value: boolean) => { if (!value) picker.value = undefined }
})
const currentGroup = computed(() => picker.value && (picker.value.importing ? incoming : outgoing).value[picker.value.scope])
function applySelection(paths: string[]) {
  const { scope, importing } = picker.value!
  const picks = importing ? importingPicks.value : exportingPicks.value
  if (!importing) exportScope[scope] = paths.length > 0
  if (paths.length === currentGroup.value!.files.length || (!importing && !paths.length)) delete picks[scope]
  else picks[scope] = paths
  if (importing && mergeOnly.value) importMode.value = 'merge'
}

const canExport = computed(() => {
  const hasConfig = exportScope.config && (summary.value?.config.exists ?? true)
  return hasConfig || (summary.value?.entries ? outgoing.value.count > 0 : exportScope.adapters || exportScope.plugins)
})

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
}

function formatModeLabel(mode: DataImportMode): string {
  return mode === 'merge' ? '覆盖合并（merge）' : '清空替换（replace）'
}

function formatItemList(items: string[]): string {
  if (items.length <= 6) return items.join('、')
  return `${items.slice(0, 6).join('、')} 等 ${items.length} 项`
}

async function loadSummary() {
  loadingSummary.value = true
  summaryError.value = ''
  try {
    summary.value = await getDataMigrationSummary()
    if (!summary.value.config.exists) exportScope.config = false
  } catch (error) {
    summaryError.value = getApiErrorMessage(error, '读取数据迁移概览失败')
  } finally {
    loadingSummary.value = false
  }
}

async function handleExport() {
  if (exporting.value || !canExport.value) return
  exporting.value = true
  try {
    const { blob, fileName } = await exportHostData({
      config: exportScope.config,
      adapters: exportScope.adapters,
      selected: outgoing.value.selected,
      plugins: exportScope.plugins
    })
    const url = URL.createObjectURL(blob)
    try {
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = fileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    ElMessage.success(`已导出 ${fileName}（${formatBytes(blob.size)}）`)
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '导出数据失败'))
  } finally {
    exporting.value = false
  }
}

function openFilePicker() {
  if (uploading.value) return
  fileInput.value?.click()
}

function handleFileInputChange(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void uploadArchive(file)
}

function onDragEnter() {
  if (!uploading.value) dragHovering.value = true
}

function onDragOver() {
  if (!uploading.value) dragHovering.value = true
}

function onDragLeave(event: DragEvent) {
  const current = event.currentTarget as HTMLElement | null
  const related = event.relatedTarget as Node | null
  if (current && related && current.contains(related)) return
  dragHovering.value = false
}

function onDrop(event: DragEvent) {
  dragHovering.value = false
  if (uploading.value) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length !== 1) {
    importError.value = '请一次拖拽一个 .zip 迁移压缩包。'
    return
  }
  void uploadArchive(files[0]!)
}

async function uploadArchive(file: File) {
  importError.value = ''
  if (!/\.zip$/i.test(file.name)) {
    importError.value = '仅支持上传 .zip 格式的迁移压缩包。'
    return
  }
  if (file.size === 0) {
    importError.value = '所选迁移压缩包为空。'
    return
  }
  if (file.size > MAX_ARCHIVE_BYTES) {
    importError.value = '迁移压缩包不能超过 512 MiB。'
    return
  }

  uploading.value = true
  try {
    const parsed = await uploadDataImportArchive(file)
    preview.value = parsed
    importingPicks.value = {}
    importMode.value = parsed.contents.partial ? 'merge' : 'replace'
    preserveApiConfig.value = parsed.contents.has_config
    restartAfterImport.value = true
  } catch (error) {
    importError.value = getApiErrorMessage(error, '上传或校验迁移压缩包失败')
  } finally {
    uploading.value = false
  }
}

async function cancelPreview() {
  const current = preview.value
  preview.value = null
  importError.value = ''
  if (!current) return
  try {
    await discardDataImportUpload(current.upload_id)
  } catch {
    // Upload expires automatically on the server.
  }
}

async function handleConfirmImport() {
  if (!preview.value || confirming.value) return
  importError.value = ''

  const modeDesc = importMode.value === 'replace'
    ? '清空替换本机对应目录中的现有文件'
    : '覆盖合并本机对应目录中的同名文件'
  const apiDesc = preview.value.contents.has_config
    ? (preserveApiConfig.value ? '并保留本机 [api] 监听地址与密钥' : '同时覆盖本机 [api] 配置（重启后可能需要新密钥登录）')
    : ''
  const actionDesc = restartAfterImport.value ? '并立即重启宿主生效' : '并暂存等待下次重启生效'

  try {
    await ElMessageBox.confirm(
      `将使用「${preview.value.file_name}」${modeDesc}${apiDesc ? `，${apiDesc}` : ''}，${actionDesc}。确定继续吗？`,
      '确认迁入程序数据',
      {
        confirmButtonText: restartAfterImport.value ? '确认迁入并重启' : '确认暂存',
        cancelButtonText: '取消',
        type: 'warning',
        closeOnClickModal: false
      }
    )
  } catch {
    return
  }

  confirming.value = true
  try {
    const result = await confirmDataImport(preview.value.upload_id, {
      selected: incoming.value.selected,
      mode: importMode.value,
      preserve_api_config: preview.value.contents.has_config ? preserveApiConfig.value : false,
      restart: restartAfterImport.value
    })
    preview.value = null
    ElMessage.success(result.message)
    if (!result.restarting) {
      await loadSummary()
    }
  } catch (error) {
    importError.value = getApiErrorMessage(error, '迁入数据失败')
    ElMessage.error(importError.value)
  } finally {
    confirming.value = false
  }
}

async function cancelPending() {
  if (discardingPending.value) return
  discardingPending.value = true
  try {
    const result = await discardPendingDataImport()
    ElMessage.success(result.message)
    await loadSummary()
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '取消暂存迁移任务失败'))
  } finally {
    discardingPending.value = false
  }
}

async function restartNow() {
  if (restartingHost.value) return
  try {
    await ElMessageBox.confirm(
      '将立即重启 ShiroBot 并应用暂存的数据迁移包，期间连接会短暂中断。',
      '立即重启应用迁移数据',
      {
        confirmButtonText: '现在重启',
        cancelButtonText: '取消',
        type: 'warning',
        closeOnClickModal: false
      }
    )
  } catch {
    return
  }

  restartingHost.value = true
  try {
    const result = await requestHostPower('restart')
    ElMessage.success(result.message || '宿主正在重启')
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '重启宿主失败'))
  } finally {
    restartingHost.value = false
  }
}

defineExpose({ loadSummary })
onMounted(() => { void loadSummary() })
</script>

<style scoped src="./DataMigrationPanel.css"></style>
