import { apiRequest } from '../core/http'
import { getDashboardSession, getSessionBaseUrl } from '../../auth/session'
import { getStoredDeviceToken } from '../../auth/device'

export interface OverviewInfo {
  version: string
  uptime: string
}

export interface OverviewLatestError {
  source: string
  message: string
  time: string
}

export type OverviewMetricKey = 'plugins' | 'models' | 'adapters' | 'messages' | 'health'

export interface OverviewMetric {
  key: OverviewMetricKey
  label: string
  value: string
  support: string
}

export interface OverviewEvent {
  message: string
  time: string
  level?: 'info' | 'warning' | 'error'
}

export interface OverviewMessageFrequency {
  start_time: string
  end_time: string
  count: number
}

export interface OverviewChannelActivity {
  id: string
  name: string
  type: 'group' | 'direct' | 'thread' | 'other' | string
  total: number
  last_at?: string | null
}

export interface OverviewAdapterActivity {
  id: string
  user_id?: string | null
  name?: string | null
  avatar?: string | null
  platform?: string | null
  total: number
  channels: OverviewChannelActivity[]
}

export interface OverviewRecentMessage {
  id: string
  adapter_id: string
  channel_id: string
  channel_name: string
  channel_type: 'group' | 'direct' | 'thread' | 'other' | string
  sender: string
  sender_id: string
  avatar?: string | null
  time: string
  timestamp: string
  content: string
  self: boolean
}

export interface OverviewActivityResponse {
  date: string
  available_dates: string[]
  total: number
  buckets: OverviewMessageFrequency[]
  adapters: OverviewAdapterActivity[]
  messages: OverviewRecentMessage[]
}

export interface OverviewActivityQuery {
  date?: string
  adapter?: string
  channel?: string
  limit?: number
}

/** Host / process facts for the 运行环境 card. Every field is optional; missing ones are hidden. */
export interface OverviewRuntime {
  /** How Shirobot runs, e.g. `docker`, `podman`, `container`, `systemd`, `native` */
  mode?: string
  is_container?: boolean
  container_engine?: string | null
  container_runtime?: string | null
  container_host?: string | null
  orchestrator?: string | null
  /** OS name and version, e.g. `Debian GNU/Linux 12 (bookworm)` */
  os?: string
  /** CPU architecture, e.g. `x64`, `arm64` */
  arch?: string
  /** Release tag of the running build, e.g. `v0.9.3` */
  version_tag?: string
  /** .NET runtime, e.g. `.NET 10.0.0` */
  framework?: string
  /** Process working set in bytes */
  memory_bytes?: number
  /** Managed (GC) heap in bytes */
  gc_heap_bytes?: number
  /** Build time (ISO 8601), also available outside containers */
  build_time?: string
}

export interface OverviewResponse {
  runtime?: OverviewRuntime
  bot_version: string
  /** Assembly ABI of the SDK loaded by the host, independent of its release version. */
  sdk_abi_version?: string
  uptime_seconds: number
  plugins_count: number
  models_count: number
  adapter: string
  adapter_status?: 'connected' | 'disconnected' | 'unknown'
  message_count: number
  message_freq: OverviewMessageFrequency[]
  latest_error?: OverviewLatestError | null
  health_status?: string
  events: OverviewEvent[]
}

export function getOverview() {
  return apiRequest<OverviewResponse>('/api/v1/overview')
}

export function getOverviewActivity(query: OverviewActivityQuery = {}) {
  const params = new URLSearchParams()
  if (query.date) params.set('date', query.date)
  if (query.adapter && query.adapter !== 'all') params.set('adapter', query.adapter)
  if (query.channel) params.set('channel', query.channel)
  if (query.limit) params.set('limit', String(query.limit))
  const qs = params.toString()
  return apiRequest<OverviewActivityResponse>(`/api/v1/overview/activity${qs ? `?${qs}` : ''}`)
}

export function getOverviewActivityStreamUrl() {
  const session = getDashboardSession()
  const path = '/api/v1/overview/activity/stream'
  const baseUrl = getSessionBaseUrl(session)
  const url = baseUrl
    ? new URL(path, `${baseUrl.replace(/\/$/, '')}/`)
    : new URL(path, window.location.origin)

  if (session?.token.trim()) {
    url.searchParams.set('token', session.token.trim())
  }
  const deviceToken = getStoredDeviceToken(baseUrl)
  if (deviceToken) {
    url.searchParams.set('device_token', deviceToken)
  }

  return url.toString()
}
