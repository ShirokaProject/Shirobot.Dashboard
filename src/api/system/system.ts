import { hostUpdateSnapshot } from '../../features/plugins/updateCounts'
import { isDemoMode } from '../../auth/session'
import { apiFileDownloadRequest, apiRequest } from '../core/http'

export type HostPowerAction = 'restart' | 'shutdown'

export interface HostPowerResponse {
  ok: boolean
  message: string
}

export function requestHostPower(action: HostPowerAction) {
  return apiRequest<HostPowerResponse>(`/api/v1/system/${action}`, { method: 'POST' })
}

export interface HostUpdateCheck {
  current_version: string
  latest_version: string | null
  update_available: boolean
  asset_name: string
  release_url: string | null
  release_notes: string | null
  can_apply: boolean
  reason: string | null
}

export async function checkHostUpdate() {
  const response = await withCurrentReleaseNotes(await apiRequest<HostUpdateCheck>('/api/v1/system/update'))
  hostUpdateSnapshot.value = response
  return response
}

// The host only returns notes for a newer release. When it is up to date, read the running version's release from
// the official repository instead, so the About page and the post-update dialog can show what this version changed.
const OFFICIAL_HOST_REPOSITORY = 'ShirokaProject/ShiroBot'
const currentNotesCache = new Map<string, { url: string | null; notes: string | null }>()

async function withCurrentReleaseNotes(check: HostUpdateCheck): Promise<HostUpdateCheck> {
  if (check.update_available || check.release_notes || !check.current_version || isDemoMode()) return check
  const version = check.current_version
  let release = currentNotesCache.get(version)
  if (!release) {
    try {
      const response = await fetch(
        `https://api.github.com/repos/${OFFICIAL_HOST_REPOSITORY}/releases/tags/v${encodeURIComponent(version)}`,
        { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) })
      if (!response.ok) return check
      const body = await response.json() as { html_url?: unknown; body?: unknown }
      release = {
        url: typeof body.html_url === 'string' ? body.html_url : null,
        notes: typeof body.body === 'string' && body.body.trim() ? body.body : null
      }
      currentNotesCache.set(version, release)
    } catch {
      // Offline or rate limited: the check itself still stands
      return check
    }
  }
  return { ...check, release_url: check.release_url ?? release.url, release_notes: release.notes }
}

export function applyHostUpdate() {
  return apiRequest<HostPowerResponse & { restarting: boolean }>('/api/v1/system/update', { method: 'POST' })
}

export function uploadHostExecutable(file: File) {
  return apiRequest<HostPowerResponse & { restarting: boolean }>('/api/v1/system/update/upload', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
  })
}

export interface RestartNoticeResponse {
  recommended: boolean
  reasons: string[]
}

export function getRestartNotice(scope: 'plugin' | 'adapter', signal?: AbortSignal) {
  return apiRequest<RestartNoticeResponse>(`/api/v1/restart-notice?scope=${scope}`, { signal })
}

export type DataImportMode = 'replace' | 'merge'

export interface PendingDataImportInfo {
  mode: DataImportMode
  preserve_api_config: boolean
  staged_at: string
  source_file: string | null
  has_config: boolean
  has_adapters: boolean
  has_plugins: boolean
  config_files: number
  adapter_files: number
  plugin_files: number
  total_files: number
  total_bytes: number
  adapters: string[]
  plugins: string[]
}

export interface MigrationFile { path: string; bytes: number }

export interface DataMigrationSummaryResponse {
  entries?: MigrationFile[]
  config: {
    exists: boolean
    bytes: number
  }
  adapters: {
    files: number
    bytes: number
    items: string[]
  }
  plugins: {
    files: number
    bytes: number
    items: string[]
  }
  total_files: number
  total_bytes: number
  pending_import: PendingDataImportInfo | null
}

export interface DataExportQuery {
  selected?: string[]
  config: boolean
  adapters: boolean
  plugins: boolean
}

export interface DataImportPreviewResponse {
  upload_id: string
  status: string
  file_name: string
  size: number
  manifest: {
    format_version: number
    host_version: string
    exported_at: string
  } | null
  contents: {
    entries?: MigrationFile[]
    partial?: boolean
    has_config: boolean
    has_adapters: boolean
    has_plugins: boolean
    config_files: number
    adapter_files: number
    plugin_files: number
    total_files: number
    total_bytes: number
    adapters: string[]
    plugins: string[]
  }
  warnings: string[]
}

export interface DataImportConfirmRequest {
  selected?: string[]
  mode: DataImportMode
  preserve_api_config: boolean
  restart: boolean
}

export interface DataImportConfirmResponse {
  ok: boolean
  staged: boolean
  restarting: boolean
  mode: DataImportMode
  preserve_api_config: boolean
  pending: PendingDataImportInfo
  message: string
}

export interface DiscardPendingDataImportResponse {
  ok: boolean
  discarded: boolean
  message: string
}

export function getDataMigrationSummary() {
  return apiRequest<DataMigrationSummaryResponse>('/api/v1/system/data/summary')
}

export function exportHostData(options: DataExportQuery) {
  const params = new URLSearchParams({
    config: String(options.config),
    adapters: String(options.adapters),
    plugins: String(options.plugins)
  })
  const pad = (value: number) => String(value).padStart(2, '0')
  const now = new Date()
  const fallback = `shirobot-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.zip`
  return apiFileDownloadRequest(`/api/v1/system/data/export?${params.toString()}`, fallback, options.selected ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.selected)
  } : undefined)
}

export function uploadDataImportArchive(file: File) {
  const form = new FormData()
  form.append('file', file, file.name)
  return apiRequest<DataImportPreviewResponse>('/api/v1/system/data/import/upload', {
    method: 'POST',
    body: form
  })
}

export function confirmDataImport(uploadId: string, request: DataImportConfirmRequest) {
  return apiRequest<DataImportConfirmResponse>(`/api/v1/system/data/import/${encodeURIComponent(uploadId)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request)
  })
}

export function discardDataImportUpload(uploadId: string) {
  return apiRequest<{ ok: boolean }>(`/api/v1/system/data/import/${encodeURIComponent(uploadId)}`, {
    method: 'DELETE'
  })
}

export function discardPendingDataImport() {
  return apiRequest<DiscardPendingDataImportResponse>('/api/v1/system/data/import/pending', {
    method: 'DELETE'
  })
}
