import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getLogSources, getLogStreamUrl, type BackendLogLevel, type LogEntry, type LogSourceInfo, type LogSourceKind, type LogStreamMessage } from '../../api'
import { isDemoMode } from '../../auth/session'
import type { LogLevel, RuntimeLog } from '../../features/logs/types'
import { createLogBuffer } from '../../features/logs/buffer'
import { openLogEventStream } from '../../api/logs/stream'

const maxLogLines = 1000

/** Minimum severity shown: everything, warnings and up, or errors only */
export type LevelFilter = 'ALL' | 'WARN' | 'ERROR'

export const levelOptions: Array<{ value: LevelFilter; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'WARN', label: '警告及以上' },
  { value: 'ERROR', label: '仅错误' }
]

export type StreamState = 'connecting' | 'live' | 'reconnecting' | 'paused'

export const streamStateLabels: Record<StreamState, string> = {
  connecting: '正在连接',
  live: '实时',
  reconnecting: '连接中断，正在重连',
  paused: '已暂停'
}

function parseLogLine(raw: string, id: number): RuntimeLog {
  const match = raw.match(/^\[(?<time>[^\]]+)]\s+\[(?<source>[^\]]+)]\s*(?<message>.*)$/)
  const source = match?.groups?.source || 'system'
  const message = match?.groups?.message || raw

  return {
    id,
    kind: source.toLowerCase() === 'system' ? 'system' : 'plugin',
    level: parseLevel(raw),
    time: match?.groups?.time || '',
    source,
    message,
    raw,
    traceId: '-'
  }
}

function createLogFromEntry(entry: LogEntry, id: number): RuntimeLog {
  const time = formatLogTime(entry.time)

  return {
    id,
    kind: entry.source.toLowerCase() === 'system' ? 'system' : 'plugin',
    level: mapLogLevel(entry.level),
    time,
    source: entry.source,
    message: entry.message,
    raw: `[${time}] [${entry.source}] ${entry.message}`,
    traceId: '-'
  }
}

function formatLogTime(time: string) {
  const match = time.match(/\b(\d{2}:\d{2}:\d{2})\b/)
  return match?.[1] ?? time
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
  if (filter === 'ERROR') return level === 'ERROR'
  if (filter === 'WARN') return level === 'ERROR' || level === 'WARN'
  return true
}

export function useLogsPage() {
  const keyword = ref('')
  const activeLevel = ref<LevelFilter>('ALL')
  const activeSource = ref('ALL')
  const autoRefresh = ref(true)
  const streamState = ref<StreamState>('connecting')
  const loadError = ref('')

  const allLogs = ref<RuntimeLog[]>([])
  const loginLogs = ref<RuntimeLog[]>([])
  const logSources = ref<LogSourceInfo[]>([])
  // Login events can be much older than the last page of mixed logs.
  const loginSource = computed(() => isDemoMode() ? undefined : logSources.value.find(
    source => source.kind === 'login' && source.source === activeSource.value
  )?.source)
  const runtimeLogs = computed(() => loginSource.value ? loginLogs.value : allLogs.value)
  // Adapter and login sources show their display name on each row.
  const namedSources = computed(() => new Map(logSources.value
    .filter(source => source.kind === 'adapter' || source.kind === 'login').map(source => [source.source, source])))
  function sourceLabel(source: string) {
    return source === 'system' ? 'System' : namedSources.value.get(source)?.plugin_name || source
  }
  const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase())
  let stopStream: (() => void) | null = null
  let stopDemoStream: (() => void) | null = null
  let sourceTimer: ReturnType<typeof window.setInterval> | undefined
  let nextLogId = 1
  let disposed = false

  // Everything except the level filter, so the level counts describe what's on screen.
  const scopedLogs = computed(() => runtimeLogs.value.filter(log => {
    const matchSource = activeSource.value === 'ALL' || log.source === activeSource.value
    const adapter = namedSources.value.get(log.source)
    const matchKeyword = !normalizedKeyword.value || [log.message, log.source, sourceLabel(log.source), adapter?.description ?? '']
      .some(value => value.toLowerCase().includes(normalizedKeyword.value))
    return matchSource && matchKeyword
  }))

  const filteredLogs = computed(() => scopedLogs.value.filter(log => matchesLevel(log.level, activeLevel.value)))

  const levelCounts = computed(() => ({
    ALL: scopedLogs.value.length,
    WARN: scopedLogs.value.filter(log => matchesLevel(log.level, 'WARN')).length,
    ERROR: scopedLogs.value.filter(log => log.level === 'ERROR').length
  }))

  // The rail's red dot marks errors not looked at yet, so it clears once a source is opened.
  // Per source: the id of the last error already seen. Viewing a source (or all of them) marks its
  // current errors seen, including new ones that arrive while it is on screen.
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

  const sourceFilters = computed(() => {
    const counts: Record<string, { total: number; errors: number }> = {}
    for (const log of allLogs.value) {
      const entry = counts[log.source] ??= { total: 0, errors: 0 }
      entry.total += 1
      if (log.level === 'ERROR' && log.id > (seenErrorIds.value[log.source] ?? 0)) entry.errors += 1
    }

    // Sources the backend lists, plus any that only show up in the stream
    const known = new Set(logSources.value.map(source => source.source))
    const extra = Object.keys(counts).filter(source => !known.has(source))
    const sourceItems = [
      ...logSources.value.map(source => ({
        key: source.source,
        // Older hosts register the host source as lower-case "system".
        label: source.source === 'system' ? 'System' : source.plugin_name || source.source,
        description: source.description,
        kind: source.kind ?? 'system' as LogSourceKind
      })),
      ...extra.map(source => ({ key: source, label: source, description: '', kind: 'system' as LogSourceKind }))
    ].map(item => ({
      ...item,
      count: item.key === loginSource.value ? loginLogs.value.length : counts[item.key]?.total ?? 0,
      errors: counts[item.key]?.errors ?? 0
    }))

    return [
      {
        key: 'ALL',
        label: '全部来源',
        description: '主程序、登录、适配器与插件',
        count: allLogs.value.length,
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

  // Only one EventSource is active. Flush its buffer before switching the destination.
  let streamLogs = allLogs
  const pendingLogs = createLogBuffer<LogEntry | string>(entries => {
    const logs = entries.map(entry => typeof entry === 'string'
      ? parseLogLine(entry, nextLogId++)
      : createLogFromEntry(entry, nextLogId++))
    streamLogs.value = [...streamLogs.value, ...logs].slice(-maxLogLines)
  }, maxLogLines)

  function handleStreamMessage(message: LogStreamMessage) {
    if (message.type === 'connected') {
      loadError.value = ''
      streamState.value = 'live'
      return
    }

    if (message.type === 'history') {
      pendingLogs.clear()
      streamLogs.value = []
      pendingLogs.enqueue(message.data)
      pendingLogs.flush()
      return
    }

    pendingLogs.enqueue(message.data)
  }

  function closeSocket() {
    stopStream?.()
    stopStream = null
    pendingLogs.flush()
    stopDemoStream?.()
    stopDemoStream = null
  }

  function connectStream() {
    closeSocket()

    if (!autoRefresh.value) {
      streamState.value = 'paused'
      return
    }

    if (streamState.value !== 'reconnecting') streamState.value = 'connecting'

    // Dev-only demo feed; dynamic so the demo dataset stays out of production builds.
    if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true') && isDemoMode()) {
      void import('../../api/demo').then(({ openDemoLogStream }) => {
        if (!disposed && autoRefresh.value && !stopDemoStream) stopDemoStream = openDemoLogStream(handleStreamMessage)
      })
      return
    }

    const source = loginSource.value
    streamLogs = source ? loginLogs : allLogs
    const tail = source ? maxLogLines : Math.max(100, allLogs.value.length)
    stopStream = openLogEventStream(getLogStreamUrl(source, tail), {
      message: handleStreamMessage,
      open: () => {
        loadError.value = ''
        streamState.value = 'live'
      },
      error: () => {
        streamState.value = 'reconnecting'
        loadError.value = '无法连接日志流 /api/v1/logs/stream'
      },
      invalid: () => { loadError.value = '日志流返回了无法解析的数据' }
    })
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
    connectStream()
  }

  /** Local only: the backend keeps its own copy */
  function clearLogs() {
    pendingLogs.clear()
    allLogs.value = []
    loginLogs.value = []
  }

  function exportLogs() {
    const text = filteredLogs.value.map(log => `[${log.time}] [${log.level}] [${log.source}] ${log.message}`).join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
    link.href = url
    link.download = `shirobot-${activeSource.value === 'ALL' ? 'all' : activeSource.value}-${stamp}.log`
    link.click()
    URL.revokeObjectURL(url)
  }

  watch(loginSource, source => {
    loginLogs.value = source ? allLogs.value.filter(log => log.source === source) : []
    if (autoRefresh.value) connectStream()
  })

  watch(autoRefresh, enabled => {
    if (enabled) {
      connectStream()
    } else {
      closeSocket()
      streamState.value = 'paused'
    }
  })

  onMounted(() => {
    void refreshSources()
    sourceTimer = window.setInterval(() => void refreshSources(), 5000)
    connectStream()
  })

  onBeforeUnmount(() => {
    disposed = true
    window.clearInterval(sourceTimer)
    closeSocket()
    pendingLogs.clear()
  })

  return {
    keyword,
    normalizedKeyword,
    activeLevel,
    activeSource,
    activeSourceLabel,
    sourceLabel,
    sourceGroups,
    allSources,
    autoRefresh,
    streamState,
    loadError,
    runtimeLogs,
    filteredLogs,
    levelCounts,
    sourceFilters,
    refreshLogs,
    clearLogs,
    exportLogs
  }
}
