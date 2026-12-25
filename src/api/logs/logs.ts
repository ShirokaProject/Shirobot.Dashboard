import type { KindFilter, RuntimeLog } from '../../features/logs/types'
import { getStoredDeviceToken } from '../../auth/device'
import { getDashboardSession, getSessionBaseUrl } from '../../auth/session'
import { apiRequest } from '../core/http'

export type LogSourceKind = 'system' | 'login' | 'adapter' | 'plugin'

export interface LogSourceInfo {
  source: string
  description: string
  plugin_name?: string
  /** What produced the source; older hosts omit it. */
  kind?: LogSourceKind
}

export type BackendLogLevel = 'log' | 'info' | 'warning' | 'error' | 'success'

export interface LogEntry {
  time: string
  source: string
  level: BackendLogLevel
  message: string
}

export interface LogRunInfo {
  id: string
  active: boolean
  date: string
  sequence: number | null
  started_at: string | null
  last_at: string | null
  bytes: number
  label: string
}

export interface LogRunEntriesResponse {
  id: string
  source: string
  data: LogEntry[]
}

export interface LogStreamConnectedMessage {
  type: 'connected'
  source: string
  tail: number
}

export interface LogStreamDataMessage {
  type: 'history' | 'logs'
  data: Array<LogEntry | string>
}

export type LogStreamMessage = LogStreamConnectedMessage | LogStreamDataMessage

export interface RuntimeLogsQuery {
  source?: string
  kind?: KindFilter
  date?: string
  cursor?: string
  limit?: number
}

export interface RuntimeLogsResponse {
  logs: RuntimeLog[]
  nextCursor?: string
}

export function getRuntimeLogs(query: RuntimeLogsQuery = {}) {
  const params = new URLSearchParams()

  if (query.source && query.source !== 'ALL') params.set('source', query.source)
  if (query.kind && query.kind !== 'ALL') params.set('kind', query.kind)
  if (query.date) params.set('date', query.date)
  if (query.cursor) params.set('cursor', query.cursor)
  if (query.limit) params.set('limit', String(query.limit))

  const search = params.toString()
  return apiRequest<RuntimeLogsResponse>(`/api/v1/runtime/logs${search ? `?${search}` : ''}`)
}

export function getLogSources() {
  return apiRequest<LogSourceInfo[]>('/api/v1/logs/sources')
}

export function getLogRuns() {
  return apiRequest<LogRunInfo[]>('/api/v1/logs/runs')
}

export function getLogRunEntries(runId: string, source?: string, limit?: number) {
  const params = new URLSearchParams()
  if (source && source !== 'ALL') params.set('source', source)
  if (limit !== undefined) params.set('limit', String(limit))
  const search = params.toString()
  return apiRequest<LogRunEntriesResponse>(`/api/v1/logs/runs/${encodeURIComponent(runId)}${search ? `?${search}` : ''}`)
}

export function deleteLogRun(runId: string) {
  return apiRequest<{ ok: boolean; id: string }>(`/api/v1/logs/runs/${encodeURIComponent(runId)}`, {
    method: 'DELETE'
  })
}

export function getLogStreamUrl(source?: string, tail?: number | 'all', scope?: 'run' | 'all') {
  const session = getDashboardSession()
  const path = '/api/v1/logs/stream'

  const baseUrl = getSessionBaseUrl(session)
  const url = baseUrl
    ? new URL(path, `${baseUrl.replace(/\/$/, '')}/`)
    : new URL(path, window.location.origin)

  if (source) url.searchParams.set('source', source)
  if (tail !== undefined) url.searchParams.set('tail', String(tail))
  if (scope) url.searchParams.set('scope', scope)
  if (session?.token.trim()) {
    url.searchParams.set('token', session.token.trim())
  }
  const deviceToken = getStoredDeviceToken(baseUrl)
  if (deviceToken) {
    url.searchParams.set('device_token', deviceToken)
  }

  return url.toString()
}
