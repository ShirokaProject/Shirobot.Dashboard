import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  deleteLogRun,
  getApiErrorMessage,
  getLogRunEntries,
  getLogRuns,
  getLogSources,
  getLogStreamUrl,
  getRuntimeLogs,
  type BackendLogLevel,
  type LogEntry,
  type LogRunInfo,
  type LogSourceInfo,
  type LogSourceKind,
  type LogStreamMessage
} from '../../api'
import { isDemoMode } from '../../auth/session'
import type { LogLevel, RuntimeLog } from '../../features/logs/types'
import { createLogBuffer } from '../../features/logs/buffer'
import { formatLogMessage } from '../../features/logs/utils'
import { openLogEventStream } from '../../api/logs/stream'

export const maxLogLines = 50000

/** Level filter matching ShiroBot's real log levels (plus WARN_UP for warning-and-above triage). */
export type LevelFilter = 'ALL' | 'LOG' | 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR' | 'WARN_UP'

export const levelOptions: Array<{ value: LevelFilter; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'LOG', label: 'LOG' },
  { value: 'INFO', label: 'INFO' },
  { value: 'SUCCESS', label: 'SUCCESS' },
  { value: 'WARN', label: 'WARN' },
  { value: 'ERROR', label: 'ERROR' }
]

export type StreamState = 'connecting' | 'live' | 'reconnecting' | 'paused'

export const streamStateLabels: Record<StreamState, string> = {
  connecting: '正在连接',
  live: '实时',
  reconnecting: '连接中断，正在重连',
  paused: '已暂停'
}

export function formatLocalDate(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function extractLogDate(rawTime: string, fallback: string) {
  const match = rawTime.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  return match?.[1] ?? fallback
}

function formatLogTime(time: string) {
  const match = time.match(/\b(\d{2}:\d{2}:\d{2})\b/)
  return match?.[1] ?? time
}

function parseLogLine(raw: string, id: number): RuntimeLog {
  const match = raw.match(/^\[(?<time>[^\]]+)]\s+\[(?<source>[^\]]+)]\s*(?<message>.*)$/)
  const source = match?.groups?.source || 'system'
  const message = match?.groups?.message || raw
  const rawTime = match?.groups?.time || ''
  const today = formatLocalDate()

  return {
    id,
    kind: source.toLowerCase() === 'system' ? 'system' : 'plugin',
    level: parseLevel(raw),
    date: extractLogDate(rawTime, today),
    time: formatLogTime(rawTime),
    source,
    message,
    raw,
    traceId: '-'
  }
}

function createLogFromEntry(entry: LogEntry, id: number): RuntimeLog {
  const today = formatLocalDate()
  const date = extractLogDate(entry.time, today)
  const time = formatLogTime(entry.time)

  return {
    id,
    kind: entry.source.toLowerCase() === 'system' ? 'system' : 'plugin',
    level: mapLogLevel(entry.level),
    date,
    time,
    source: entry.source,
    message: entry.message,
    raw: `[${date} ${time}] [${entry.source}] ${entry.message}`,
    traceId: '-'
  }
}

function mapLogLevel(level: BackendLogLevel): LogLevel {
  const levelMap: Record<BackendLogLevel, LogLevel> = {
    log: 'LOG',
    info: 'INFO',
    warning: 'WARN',
    error: 'ERROR',
    success: 'SUCCESS'
  }

  return levelMap[level] ?? 'INFO'
}

function parseLevel(raw: string): LogLevel {
  if (/\b(error|fail|exception)\b/i.test(raw)) return 'ERROR'
  if (/\b(warn|warning)\b/i.test(raw)) return 'WARN'
  return 'INFO'
}

function matchesLevel(level: LogLevel, filter: LevelFilter) {
  if (filter === 'ALL') return true
  if (filter === 'WARN_UP') return level === 'ERROR' || level === 'WARN'
  return level === filter
}

export function useLogsPage() {
  const keyword = ref('')
  const activeLevel = ref<LevelFilter>('ALL')
  const activeSource = ref('ALL')
  const presetMinutes = ref<number | null>(0)
  const timeStart = ref('')
  const timeEnd = ref('')

  function applyPreset(minutes: number) {
    presetMinutes.value = minutes
    if (!minutes) {
      timeStart.value = ''
      timeEnd.value = ''
      return
    }
    const now = new Date()
    const start = new Date(now.getTime() - minutes * 60_000)
    const clock = (date: Date) => date.toTimeString().slice(0, 5)
    timeStart.value = formatLocalDate(start) === formatLocalDate(now) ? clock(start) : '00:00'
    timeEnd.value = clock(now)
  }
  const autoRefresh = ref(true)

  // The live view spans all runs today. History can also target one archived file.
  const todayDate = ref(formatLocalDate())
  const selectedDate = ref(todayDate.value)
  const runs = ref<LogRunInfo[]>([])
  const selectedRunId = ref('latest')
  const viewingWholeDay = ref(false)
  const isToday = computed(() => selectedDate.value === todayDate.value)
  const isCurrentRun = computed(() => selectedRunId.value === 'latest' && !viewingWholeDay.value)
  const isLiveMode = computed(() => isToday.value && isCurrentRun.value)
  const activeRunLabel = computed(() => viewingWholeDay.value
    ? `${selectedDate.value} 全天`
    : runs.value.find(run => run.id === selectedRunId.value)?.label ?? selectedRunId.value)
  const historicalLogs = ref<RuntimeLog[]>([])
  const historyLoading = ref(false)
  const historyUnavailable = ref(false)

  const allLogs = ref<RuntimeLog[]>([])
  const loginLogs = ref<RuntimeLog[]>([])
  const logSources = ref<LogSourceInfo[]>([])

  // Login events can be much older than the last page of mixed logs.
  const loginSource = computed(() => isDemoMode() ? undefined : logSources.value.find(
    source => source.kind === 'login' && source.source === activeSource.value
  )?.source)

  const liveLogs = computed(() => loginSource.value ? loginLogs.value : allLogs.value)
  const runtimeLogs = computed(() => isLiveMode.value ? liveLogs.value : historicalLogs.value)

  // Adapter and login sources show their display name on each row.
  const namedSources = computed(() => new Map(logSources.value
    .filter(source => source.kind === 'adapter' || source.kind === 'login').map(source => [source.source, source])))
  function sourceLabel(source: string) {
    return source === 'system' ? 'System' : namedSources.value.get(source)?.plugin_name || source
  }

  const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase())
  let stopDemoStream: (() => void) | null = null
  let sourceTimer: ReturnType<typeof window.setInterval> | undefined
  let nextLogId = 1
  let historyGeneration = 0
  let disposed = false

  // Everything except the level filter, so the level counts describe what's on screen.
  const scopedLogs = computed(() => runtimeLogs.value.filter(log => {
    const matchSource = activeSource.value === 'ALL' || log.source === activeSource.value
    const adapter = namedSources.value.get(log.source)
    const matchKeyword = !normalizedKeyword.value || [log.message, log.source, sourceLabel(log.source), adapter?.description ?? '']
      .some(value => value.toLowerCase().includes(normalizedKeyword.value))
    const logClock = log.time.slice(0, 5)
    const matchStart = !timeStart.value || logClock >= timeStart.value
    const matchEnd = !timeEnd.value || logClock <= timeEnd.value
    return matchSource && matchKeyword && matchStart && matchEnd
  }))

  const filteredLogs = computed(() => scopedLogs.value.filter(log => matchesLevel(log.level, activeLevel.value)))

  const levelCounts = computed<Record<LevelFilter, number>>(() => {
    const counts: Record<LevelFilter, number> = {
      ALL: scopedLogs.value.length,
      LOG: 0,
      INFO: 0,
      SUCCESS: 0,
      WARN: 0,
      ERROR: 0,
      WARN_UP: 0
    }
    for (const log of scopedLogs.value) {
      counts[log.level] += 1
      if (log.level === 'WARN' || log.level === 'ERROR') counts.WARN_UP += 1
    }
    return counts
  })

  // The rail's red dot marks errors not looked at yet, so it clears once a source is opened.
  const seenErrorIds = ref<Record<string, number>>({})

  watch([activeSource, allLogs], () => {
    const next = { ...seenErrorIds.value }
    let changed = false
    for (const log of allLogs.value) {
      if (log.level !== 'ERROR' || (activeSource.value !== 'ALL' && log.source !== activeSource.value)) continue
      if ((next[log.source] ?? 0) < log.id) {
        next[log.source] = log.id
        changed = true
      }
    }
    if (changed) seenErrorIds.value = next
  }, { immediate: true })

  const activeDayBaseLogs = computed(() => isLiveMode.value ? allLogs.value : historicalLogs.value)

  const sourceFilters = computed(() => {
    const counts: Record<string, { total: number; errors: number }> = {}
    for (const log of activeDayBaseLogs.value) {
      const entry = counts[log.source] ??= { total: 0, errors: 0 }
      entry.total += 1
      if (isLiveMode.value && log.level === 'ERROR' && log.id > (seenErrorIds.value[log.source] ?? 0)) entry.errors += 1
    }

    const known = new Set(logSources.value.map(source => source.source))
    const extra = Object.keys(counts).filter(source => !known.has(source))
    const sourceItems = [
      ...logSources.value.map(source => ({
        key: source.source,
        label: source.source === 'system' ? 'System' : source.plugin_name || source.source,
        description: source.description,
        kind: source.kind ?? 'system' as LogSourceKind
      })),
      ...extra.map(source => ({ key: source, label: source, description: '', kind: 'system' as LogSourceKind }))
    ].map(item => ({
      ...item,
      count: isLiveMode.value && item.key === loginSource.value ? loginLogs.value.length : counts[item.key]?.total ?? 0,
      errors: counts[item.key]?.errors ?? 0
    }))

    return [
      {
        key: 'ALL',
        label: '全部来源',
        description: '主程序、登录、适配器与插件',
        count: activeDayBaseLogs.value.length,
        errors: Object.values(counts).reduce((sum, entry) => sum + entry.errors, 0)
      },
      ...sourceItems
    ]
  })

  /** The rail lists the host first, then adapters and plugins separately; empty groups are left out. */
  const sourceGroups = computed(() => {
    const items = sourceFilters.value.filter(item => item.key !== 'ALL')
    return ([
      { kind: 'system', label: '主程序' },
      { kind: 'login', label: '登录' },
      { kind: 'adapter', label: '适配器' },
      { kind: 'plugin', label: '插件' }
    ] as const)
      .map(group => ({ ...group, items: items.filter(item => 'kind' in item && item.kind === group.kind) }))
      .filter(group => group.items.length > 0)
  })

  const allSources = computed(() => sourceFilters.value.find(item => item.key === 'ALL')!)
  const activeSourceLabel = computed(() => sourceFilters.value.find(source => source.key === activeSource.value)?.label ?? activeSource.value)

  function syncDay() {
    const day = formatLocalDate()
    if (todayDate.value === day) return
    const wasLive = isLiveMode.value
    todayDate.value = day
    allLogs.value = []
    loginLogs.value = []
    seenErrorIds.value = {}
    if (wasLive) {
      selectedDate.value = day
      applyPreset(0)
    }
  }

  // Keep the main stream subscribed while browsing the dedicated login feed.
  function createFeed(rows: typeof allLogs) {
    const state = ref<StreamState>('connecting')
    const error = ref('')
    let close: (() => void) | undefined
    const buffer = createLogBuffer<LogEntry | string>(entries => {
      syncDay()
      const logs = entries.map(entry => typeof entry === 'string'
        ? parseLogLine(entry, nextLogId++)
        : createLogFromEntry(entry, nextLogId++))
        .filter(log => log.date === todayDate.value)
      if (!logs.length) return
      rows.value = rows.value.length ? [...rows.value, ...logs].slice(-maxLogLines) : logs
    }, maxLogLines)

    function opened() {
      error.value = ''
      state.value = 'live'
    }

    function message(event: LogStreamMessage) {
      if (event.type === 'connected') return opened()
      if (event.type === 'history') {
        buffer.clear()
        rows.value = []
      }
      buffer.enqueue(event.data)
      if (event.type === 'history') buffer.flush()
    }

    function stop() {
      close?.()
      close = undefined
      buffer.flush()
      state.value = 'paused'
    }

    function start(source?: string) {
      stop()
      state.value = 'connecting'
      close = openLogEventStream(getLogStreamUrl(source, 'all', 'all'), {
        message,
        open: opened,
        error: () => {
          state.value = 'reconnecting'
          error.value = '无法连接日志流 /api/v1/logs/stream'
        },
        invalid: () => { error.value = '日志流返回了无法解析的数据' }
      })
    }
    return { state, error, message, start, stop, clear: buffer.clear }
  }

  const mainFeed = createFeed(allLogs)
  const loginFeed = createFeed(loginLogs)
  const activeFeed = computed(() => isLiveMode.value && loginSource.value ? loginFeed : mainFeed)
  const streamState = computed(() => activeFeed.value.state.value)
  const loadError = computed(() => activeFeed.value.error.value)

  function closeSocket() {
    mainFeed.stop()
    loginFeed.stop()
    stopDemoStream?.()
    stopDemoStream = null
  }

  function connectStream() {
    closeSocket()
    if (!autoRefresh.value) return
    if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true') && isDemoMode()) {
      mainFeed.state.value = 'connecting'
      void import('../../api/demo').then(({ openDemoLogStream }) => {
        if (!disposed && autoRefresh.value && !stopDemoStream) stopDemoStream = openDemoLogStream(mainFeed.message)
      })
      return
    }
    mainFeed.start()
    if (isLiveMode.value && loginSource.value) loginFeed.start(loginSource.value)
  }

  async function loadHistoricalDate(date: string) {
    const gen = ++historyGeneration
    historyLoading.value = true
    historyUnavailable.value = false
    try {
      const response = await getRuntimeLogs({ date, limit: maxLogLines })
      if (gen !== historyGeneration) return
      const normalized = (response.logs ?? []).map((item, idx) => ({
        ...item,
        id: item.id || idx + 1,
        date: item.date || date,
        time: formatLogTime(item.time)
      }))
      historicalLogs.value = normalized
    } catch (cause) {
      if (gen !== historyGeneration) return
      // Graceful fallback: filter any in-memory buffered logs that match the requested date
      const buffered = liveLogs.value.filter(item => item.date === date)
      historicalLogs.value = buffered
      historyUnavailable.value = cause instanceof ApiError && cause.status === 404
    } finally {
      if (gen === historyGeneration) historyLoading.value = false
    }
  }

  async function loadRunLogs(runId: string) {
    const gen = ++historyGeneration
    historyLoading.value = true
    historyUnavailable.value = false
    try {
      const response = await getLogRunEntries(runId, undefined, maxLogLines)
      if (gen !== historyGeneration) return
      let idCounter = 1
      historicalLogs.value = (response.data ?? []).map(entry => createLogFromEntry(entry, idCounter++))
    } catch (cause) {
      if (gen !== historyGeneration) return
      historicalLogs.value = []
      historyUnavailable.value = cause instanceof ApiError && cause.status === 404
    } finally {
      if (gen === historyGeneration) historyLoading.value = false
    }
  }

  function selectRun(runId: string) {
    viewingWholeDay.value = false
    selectedRunId.value = runId
    if (runId === 'latest') {
      syncDay()
      selectedDate.value = todayDate.value
      historicalLogs.value = []
      historyUnavailable.value = false
      if (autoRefresh.value) connectStream()
      return
    }
    const targetRun = runs.value.find(run => run.id === runId)
    if (targetRun?.date) selectedDate.value = targetRun.date
    void loadRunLogs(runId)
  }

  function selectWholeDay(date = selectedDate.value) {
    if (!date) return
    if (date === todayDate.value) return selectToday()
    const reload = date === selectedDate.value
    viewingWholeDay.value = true
    selectedRunId.value = ''
    selectedDate.value = date
    if (reload) void loadHistoricalDate(date)
  }

  function selectToday() {
    viewingWholeDay.value = false
    selectedRunId.value = 'latest'
    syncDay()
    selectedDate.value = todayDate.value
    historicalLogs.value = []
    historyUnavailable.value = false
    if (autoRefresh.value) connectStream()
  }

  function clearTimeRange() {
    applyPreset(0)
  }

  async function deleteRun(run: LogRunInfo) {
    if (run.active) return
    try {
      await ElMessageBox.confirm(
        `确定删除 ${run.id}.jsonl 吗？删除后无法恢复。`,
        '删除日志文件',
        {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          confirmButtonClass: 'el-button--danger'
        }
      )
    } catch {
      return
    }

    try {
      await deleteLogRun(run.id)
      ElMessage.success(`已删除 ${run.id}.jsonl`)
      runs.value = runs.value.filter(item => item.id !== run.id)
      if (selectedRunId.value === run.id) {
        selectToday()
      } else if (viewingWholeDay.value && selectedDate.value === run.date) {
        void loadHistoricalDate(selectedDate.value)
      }
      void refreshRuns()
    } catch (cause) {
      ElMessage.error(getApiErrorMessage(cause, '删除日志文件失败'))
    }
  }

  async function refreshRuns() {
    try {
      runs.value = await getLogRuns()
    } catch {
      // Older hosts without /api/v1/logs/runs still stream live logs normally.
    }
  }

  async function refreshSources() {
    try {
      logSources.value = await getLogSources()
    } catch {
      // The stream still works without the source list; sources then come from the lines.
    }
  }

  function refreshLogs() {
    void refreshSources()
    void refreshRuns()
    if (viewingWholeDay.value) {
      void loadHistoricalDate(selectedDate.value)
    } else if (!isCurrentRun.value) {
      void loadRunLogs(selectedRunId.value)
    } else if (isToday.value) {
      connectStream()
    } else {
      void loadHistoricalDate(selectedDate.value)
    }
  }

  /** Local only: the backend keeps its own copy */
  function clearLogs() {
    mainFeed.clear()
    loginFeed.clear()
    if (isLiveMode.value) {
      allLogs.value = []
      loginLogs.value = []
    } else {
      historicalLogs.value = []
    }
  }

  function exportLogs(showIds = false) {
    const text = filteredLogs.value
      .map(log => `[${log.date || selectedDate.value} ${log.time}] [${log.level}] [${log.source}] ${formatLogMessage(log.message, showIds)}`)
      .join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    const stamp = !isCurrentRun.value
      ? selectedRunId.value
      : isToday.value
        ? new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
        : selectedDate.value
    link.href = url
    link.download = `shirobot-${activeSource.value === 'ALL' ? 'all' : activeSource.value}-${stamp}.log`
    link.click()
    URL.revokeObjectURL(url)
  }

  watch(selectedDate, date => {
    if (!date) {
      selectedDate.value = todayDate.value
      return
    }
    if (viewingWholeDay.value) {
      void loadHistoricalDate(date)
      return
    }
    if (!isCurrentRun.value && selectedRunId.value) {
      const activeRunDate = runs.value.find(run => run.id === selectedRunId.value)?.date
      if (activeRunDate === date) return
      selectedRunId.value = 'latest'
    }
    if (date === todayDate.value) {
      historicalLogs.value = []
      historyUnavailable.value = false
    } else {
      void loadHistoricalDate(date)
    }
  })

  watch(isLiveMode, live => {
    applyPreset(0)
    if (live) {
      historyGeneration++
      historyLoading.value = false
    }
  })

  watch([loginSource, isLiveMode], ([source, live]) => {
    loginFeed.stop()
    loginLogs.value = source && live ? allLogs.value.filter(log => log.source === source) : []
    if (source && live && autoRefresh.value) loginFeed.start(source)
  })

  watch(autoRefresh, enabled => {
    if (enabled) {
      connectStream()
    } else {
      closeSocket()
    }
  })

  onMounted(() => {
    void refreshSources()
    void refreshRuns()
    sourceTimer = window.setInterval(() => {
      syncDay()
      if (isLiveMode.value && presetMinutes.value) applyPreset(presetMinutes.value)
      void refreshSources()
      void refreshRuns()
    }, 5000)
    connectStream()
  })

  onBeforeUnmount(() => {
    disposed = true
    window.clearInterval(sourceTimer)
    closeSocket()
  })

  return {
    keyword,
    normalizedKeyword,
    activeLevel,
    activeSource,
    presetMinutes,
    applyPreset,
    timeStart,
    timeEnd,
    activeSourceLabel,
    sourceLabel,
    sourceGroups,
    allSources,
    autoRefresh,
    streamState,
    loadError,
    todayDate,
    selectedDate,
    runs,
    selectedRunId,
    viewingWholeDay,
    isToday,
    isCurrentRun,
    isLiveMode,
    activeRunLabel,
    historyLoading,
    historyUnavailable,
    runtimeLogs,
    filteredLogs,
    levelCounts,
    sourceFilters,
    selectRun,
    selectWholeDay,
    selectToday,
    deleteRun,
    clearTimeRange,
    refreshRuns,
    refreshLogs,
    clearLogs,
    exportLogs
  }
}
