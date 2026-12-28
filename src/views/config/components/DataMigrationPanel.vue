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
          <p>选择要迁出的配置、适配器和插件，自动跳过缓存与临时文件。</p>
        </div>
        <span v-if="summary && !loadingSummary" class="card-badge">
          <template v-if="summary.entries">
            {{ outgoing.count + Number(exportScope.config && summary.config.exists) }} 个文件 ·
            {{ formatBytes(outgoing.bytes + (exportScope.config ? summary.config.bytes : 0)) }}
          </template>
          <template v-else>{{ summary.total_files }} 个文件 · {{ formatBytes(summary.total_bytes) }}</template>
        </span>
      </header>

      <div class="card-rows export-target">
        <div ref="targetBody">
          <div class="migration-row">
            <div class="row-copy">
              <strong>导出目标</strong>
              <p :key="mode" class="target-description">{{ target === 'data' ? '仅备份数据，适合已安装 ShiroBot 的设备。' : target === 'docker' ? '支持 Docker 和 Podman，包含 Compose 配置与导入脚本。' : '按目标设备的系统和处理器选择主程序。' }}</p>
            </div>
            <div class="target-tabs" :data-mode="mode" role="group" aria-label="导出目标">
              <button v-for="item in modes" :key="item.id" type="button" :disabled="exporting"
                :aria-pressed="mode === item.id" @click="mode = item.id">
                <MdIcon :name="item.icon" />{{ item.label }}
              </button>
            </div>
          </div>
          <div class="target-details">
            <Transition name="target-content">
              <div v-if="portable" key="portable" class="target-options">
                <div class="migration-row platform-row">
                  <div class="row-copy"><strong>目标设备</strong></div>
                  <div class="platform-fields">
                    <el-select v-model="system" aria-label="操作系统" :disabled="exporting">
                      <el-option v-for="(label, id) in systems" :key="id" :value="id" :label="label" />
                    </el-select>
                    <el-select v-model="arch" aria-label="处理器架构" :disabled="exporting">
                      <el-option value="x64" :label="system === 'osx' ? 'Intel' : 'x64'" />
                      <el-option value="arm64" :label="system === 'osx' ? 'Apple 芯片' : 'ARM64'" />
                    </el-select>
                  </div>
                </div>
                <div class="migration-row">
                  <div class="row-copy">
                    <strong>包含 .NET 运行时</strong>
                    <p>{{ bundled ? '解压后可直接运行，无需单独安装 .NET。' : '体积更小，目标设备需安装对应架构的 .NET 11 运行时。' }}</p>
                  </div>
                  <el-switch v-model="bundled" aria-label="包含 .NET 运行时" :disabled="exporting" />
                </div>
                <div
                  class="migration-row stacked host-drop"
                  @dragenter.prevent.stop="onHostDragEnter"
                  @dragover.prevent.stop="onHostDragOver"
                  @dragleave.stop="hostDragDepth = Math.max(0, hostDragDepth - 1)"
                  @drop.prevent.stop="onHostDrop"
                >
                  <div class="row-copy">
                    <strong>主程序 {{ release?.tag_name }}</strong>
                    <span v-if="hostDragDepth" class="host-drop-hint"><MdIcon name="folder" />松开以选择主程序 ZIP</span>
                    <p v-if="releaseError">{{ releaseError }} <button class="md-button outlined compact" @click="loadRelease">重试</button></p>
                    <p v-else-if="!release">正在获取 GitHub 最新稳定版…</p>
                    <p v-else-if="!asset">此版本没有对应的安装包。</p>
                    <template v-else>
                      <p>下载后将主程序 ZIP 拖到这里，或点击「选择 ZIP」。打包时将在本地校验文件。</p>
                      <div class="release-actions">
                        <a class="md-button tonal compact" :href="asset.browser_download_url" rel="noreferrer">下载主程序 · {{ formatBytes(asset.size) }}</a>
                        <button class="md-button outlined compact" :disabled="exporting" @click="hostInput?.click()">选择 ZIP</button>
                        <input ref="hostInput" hidden type="file" accept=".zip" @change="chooseHost" />
                        <small aria-live="polite">{{ hostFile ? '已选择 ' + hostFile.name : '尚未选择 ZIP' }}</small>
                      </div>
                    </template>
                  </div>
                </div>
              </div>
              <div key="docker" v-else-if="target === 'docker'" class="migration-row stacked">
                <div class="row-copy">
                  <strong>Windows 运行 <code>import.bat</code>，Linux / macOS 运行 <code>sh import.sh</code></strong>
                  <p>解压后运行脚本，优先使用 Docker Compose，也可在命令后加 <code>podman</code> 指定 Podman Compose。脚本拉取官方镜像并导入空数据卷，已有数据不会覆盖。</p>
                  <p>主机仅开放 127.0.0.1:7001，请确认容器内 API 监听 0.0.0.0:7001。</p>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </div>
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

      <div v-if="target !== 'data'" class="card-rows native-check" aria-live="polite">
        <div class="migration-row">
          <div class="row-copy">
            <div class="native-heading">
              <strong>原生依赖</strong>
              <span v-if="nativeResult && !nativePassed" class="native-badge" :class="nativeResult.type">
                <MdIcon v-if="nativeResult.type !== 'info'" name="error" />
                {{ nativeResult.title }}
              </span>
            </div>
            <p v-if="nativeResult">{{ nativePlatform }} · {{ nativeResult.message }}</p>
            <p v-if="!nativeResult || nativeProgress">{{ nativeProgress || (checkingNative ? '正在检查所选组件…' : '') ||
              (portable ? '打包时自动下载目标设备所需的原生库。' : '打包时自动下载 Alpine Linux x64 和 ARM64 的原生库。') }}</p>
            <details v-if="nativeResult?.details.length" class="native-details">
              <summary>查看组件与依赖</summary>
              <p v-for="detail in nativeResult.details" :key="detail">{{ detail }}</p>
            </details>
            <p>仅检查组件声明的原生依赖，无法判断未声明的系统库。</p>
          </div>
          <button v-if="summary?.entries" type="button" class="md-button outlined compact"
            :class="{ 'native-passed': nativePassed }"
            :title="nativePassed ? '点击重新检查' : undefined"
            :disabled="checkingNative || exporting" @click="checkNative">
            <template v-if="nativePassed"><MdIcon name="check_circle" />兼容性检查通过</template>
            <template v-else>{{ checkingNative ? '检查中…' : nativeResult ? '重新检查' : '检查兼容性' }}</template>
          </button>
        </div>
        <div v-for="warning in nativeWarnings" :key="warning" class="inline-warning">
          <MdIcon name="error" /><span>{{ warning }}</span>
        </div>
      </div>
      <footer class="card-foot">
        <input ref="exportInput" hidden type="file" accept=".zip" @change="chooseHost($event, true)" />
        <span v-if="!canExport" class="foot-hint">请至少选择一项迁出内容。</span>
        <span v-else class="foot-hint">包含凭据、会话与插件数据，请妥善保管导出的压缩包。</span>
        <button
          type="button"
          class="md-button filled"
          :disabled="exporting || checkingNative || !canExport || (portable && !asset)"
          @click="handleExport"
        >
          <MdIcon :name="needsHost ? 'folder' : 'download'" />
          {{ exporting ? '正在打包下载…' : needsHost ? '选择主程序 ZIP 并打包' : '打包并下载 (.zip)' }}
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
import { isDemoMode } from '../../../auth/session'
import { watch, computed, onMounted, onUnmounted, reactive, ref } from 'vue'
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
// Observe the natural size, not the animated box, so late release metadata
// and interrupted switches can resize the card without feedback loops.
const targetBody = ref<HTMLElement>()
let targetObserver: ResizeObserver | undefined
let resizeAnimation: Animation | undefined
onMounted(() => {
  const body = targetBody.value!
  const card = body.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let height = body.getBoundingClientRect().height
  targetObserver = new ResizeObserver(() => {
    const next = body.getBoundingClientRect().height
    if (next === height) return
    const from = resizeAnimation?.playState === 'running' ? card.getBoundingClientRect().height : height
    resizeAnimation?.cancel()
    height = next
    if (reduced.matches || !from || !next) return
    resizeAnimation = card.animate(
      [{ height: from + 'px' }, { height: next + 'px' }],
      { duration: from < next ? 340 : 280, easing: 'cubic-bezier(.2, 0, 0, 1)' }
    )
  })
  targetObserver.observe(body)
})
onUnmounted(() => {
  targetObserver?.disconnect()
  resizeAnimation?.cancel()
})

const modes = [
  { id: 'data', label: '仅数据', icon: 'folder' },
  { id: 'portable', label: '便携包', icon: 'computer' },
  { id: 'docker', label: '容器', icon: 'deployed_code' }
] as const
const systems = { win: 'Windows', osx: 'macOS', linux: 'Linux', 'linux-musl': 'Alpine Linux' }
const mode = ref<typeof modes[number]['id']>('data')
const system = ref('win')
const arch = ref('x64')
const portable = computed(() => mode.value === 'portable')
const target = computed(() => portable.value ? system.value + '-' + arch.value : mode.value)
const bundled = ref(true)
const hostInput = ref<HTMLInputElement>()
const hostFile = ref<File>()
type Asset = { name: string; digest: string; browser_download_url: string; size: number }
const release = ref<{ tag_name: string; assets: Asset[] }>()
const releaseError = ref('')
const kind = computed(() => bundled.value ? 'self-contained' : 'framework-dependent')
const asset = computed(() => release.value?.assets.find(a =>
  a.name === `shirobot-host-${target.value}-${kind.value}.zip`))

async function loadRelease() {
  releaseError.value = ''
  try {
    const response = await fetch('https://api.github.com/repos/ShirokaProject/ShiroBot/releases/latest', { credentials: 'omit' })
    if (!response.ok) throw new Error()
    release.value = await response.json()
  } catch {
    releaseError.value = '无法读取 GitHub Release，请检查网络或 API 限额。'
  }
}
watch(portable, active => { if (active && !release.value) void loadRelease() })
const hostDragDepth = ref(0)
watch([target, bundled], () => {
  hostFile.value = undefined
  hostDragDepth.value = 0
})
const exportInput = ref<HTMLInputElement>()
const needsHost = computed(() => portable.value && !hostFile.value)
function chooseHost(event: Event, packNow = false) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) selectHost(file, packNow)
}

function onHostDragEnter(event: DragEvent) {
  if (!exporting.value && asset.value && event.dataTransfer?.types.includes('Files')) hostDragDepth.value++
}

function onHostDragOver(event: DragEvent) {
  if (event.dataTransfer) event.dataTransfer.dropEffect = asset.value && !exporting.value ? 'copy' : 'none'
}

function onHostDrop(event: DragEvent) {
  hostDragDepth.value = 0
  if (exporting.value || !asset.value) return
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length !== 1) return ElMessage.warning('请一次拖入一个主程序 ZIP。')
  selectHost(files[0]!)
}

function selectHost(file: File, packNow = false) {
  if (!/\.zip$/i.test(file.name) || file.size !== asset.value?.size) {
    ElMessage.warning('请选择当前平台和运行时对应的主程序 ZIP。')
    return
  }
  hostFile.value = file
  if (packNow) void handleExport()
}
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

const nativeProgress = ref('')
type NativeResult = {
  type: 'success' | 'warning' | 'error' | 'info'
  title: string
  message: string
  details: string[]
}
const nativeResult = ref<NativeResult>()
const nativePassed = computed(() => nativeResult.value?.type === 'success' && Boolean(summary.value?.entries))
const nativePlatform = computed(() => target.value === 'docker'
  ? 'Alpine Linux x64 / ARM64'
  : systems[system.value as keyof typeof systems] + ' ' + (arch.value === 'arm64' ? 'ARM64' : 'x64'))
const nativeWarnings = ref<string[]>([])
const checkingNative = ref(false)
let inspectionId = 0
watch([target, outgoing, summary], () => {
  inspectionId++
  checkingNative.value = false
  nativeResult.value = undefined
  nativeWarnings.value = []
})

function notifyNative(result: NativeResult) {
  nativeResult.value = result
  if (result.type === 'error' || result.type === 'warning') {
    ElMessage({ type: result.type, message: [nativePlatform.value, result.title, result.message].join(' · ') })
  }
}

// The optional preview only needs the selected assemblies, never config or session data.
async function checkNative() {
  const id = ++inspectionId
  nativeResult.value = undefined
  checkingNative.value = true
  nativeWarnings.value = []
  try {
    const { inspectNative, isAssembly, nativeReport } = await import('./nativeDependencies')
    const paths = [...outgoing.value.adapters.paths, ...outgoing.value.plugins.paths].filter(isAssembly)
    if (!paths.length || isDemoMode()) {
      if (id === inspectionId) notifyNative({
        type: 'info', title: '无可检查项', message: '没有可检查的组件 DLL。', details: []
      })
      return
    }
    const { blob } = await exportHostData({ config: false, plugins: exportScope.plugins,
      adapters: exportScope.adapters, selected: paths })
    const plan = await inspectNative(blob, target.value)
    if (id !== inspectionId) return
    nativeWarnings.value = plan.warnings
    notifyNative(nativeReport(plan))
  } catch (error) {
    if (id === inspectionId) notifyNative({
      type: 'error', title: '检查失败', message: getApiErrorMessage(error, '无法读取组件清单。'), details: []
    })
  } finally {
    if (id === inspectionId) checkingNative.value = false
  }
}

async function handleExport() {
  if (exporting.value || !canExport.value) return
  if (needsHost.value) {
    exportInput.value?.click()
    return
  }
  exporting.value = true
  try {
    const tools = target.value !== 'data' || isDemoMode() ? await import('./portable') : null
    if (portable.value && tools) {
      try {
        if (!hostFile.value || !asset.value || hostFile.value.size !== asset.value.size)
          throw new Error('请选择与目标平台和运行时对应的主程序 ZIP。')
        await tools.verifyHost(hostFile.value, asset.value.digest)
      } catch (error) {
        hostFile.value = undefined
        throw error
      }
    }
    const demoPaths = [...outgoing.value.adapters.paths, ...outgoing.value.plugins.paths]
    if (exportScope.config) demoPaths.push('config.toml')
    let { blob, fileName } = isDemoMode() && tools ? {
      blob: await tools.exampleData(demoPaths), fileName: 'shirobot-demo.zip'
    } : await exportHostData({
      config: exportScope.config,
      adapters: exportScope.adapters,
      selected: outgoing.value.selected,
      plugins: exportScope.plugins
    })
    if (target.value !== 'data' && tools) {
      const { inspectNative, downloadNative, nativeReport } = await import('./nativeDependencies')
      nativeProgress.value = '正在检查所选组件的原生依赖…'
      const plan = await inspectNative(blob, target.value)
      const files = await downloadNative(plan, label => { nativeProgress.value = label })
      nativeWarnings.value = plan.warnings
      nativeResult.value = nativeReport(plan)
      if (plan.warnings.length) {
        nativeProgress.value = ''
        const proceed = await ElMessageBox.confirm(plan.warnings.join('\n'), '部分原生依赖无法随包使用', {
          type: 'warning', confirmButtonText: '仍然打包', cancelButtonText: '返回调整',
          customClass: 'native-export-warning'
        }).then(() => true, () => false)
        if (!proceed) return
      }
      nativeProgress.value = '正在合并主程序与数据…'
      blob = await tools.pack(blob, target.value, hostFile.value, files)
      if (files.size && nativeResult.value) {
        const bytes = Array.from(files.values()).reduce((sum, f) => sum + f.size, 0)
        nativeResult.value.message += ` 已打包原生依赖 ${formatBytes(bytes)}。`
      }
      const suffix = portable.value ? [release.value?.tag_name, target.value, kind.value].join('-') : 'docker'
      fileName = fileName.replace(/\.zip$/i, '-' + suffix + '.zip')
    }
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
    nativeProgress.value = ''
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
    const { migrationData } = await import('./portable')
    const parsed = await uploadDataImportArchive(await migrationData(file))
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
