import { installedPluginSnapshot } from '../../features/plugins/updateCounts'
import type { PluginMarketReleaseAsset } from '../pluginMarket/pluginMarket'
import type { Plugin } from '../../features/plugins/types'
import { apiRequest } from '../core/http'

export interface PluginUploadPackageInfo {
  file_name: string
  type: 'dll' | 'zip' | string
  size: number
}

export interface PluginUploadConflictInfo {
  exists: boolean
  installed_version?: string
  /** Whether the installed copy is enabled; a disabled plugin stays disabled by default when replaced. */
  installed_enabled?: boolean | null
  uploaded_version?: string
  action?: 'replace' | string
}

export interface PluginUploadParsedResponse {
  upload_id: string
  status: 'parsed'
  source?: {
    type: string
    repository: string
    release_name: string
    release_version: string
    release_url: string
    asset_name: string
    asset_type: string
  }
  plugin: BackendPlugin
  package: PluginUploadPackageInfo
  conflict?: PluginUploadConflictInfo | null
}

export interface PluginUploadErrorResponse {
  error: string
  message: string
}

export type PluginUploadResponse = PluginUploadParsedResponse | PluginUploadErrorResponse

export interface PluginUploadConfirmRequest {
  replace: boolean
  enable: boolean
}

export interface PluginUploadConfirmResponse {
  success: boolean
  plugin: Pick<BackendPlugin, 'id'> & { enable: boolean }
  /** The running version could not be hot-swapped; the new one is staged for the next start. */
  pending_restart?: boolean
  message?: string
}

export interface PluginUploadCancelResponse {
  success: boolean
}

export interface PluginStateChangeResponse {
  ok: boolean
  message: string
  /** A staged update or deletion will apply at the next start. */
  pending_restart?: boolean
  pending_delete?: boolean
}

export interface PluginActionDefinition {
  id: string
  label: string
  description: string | null
  tone: string
  requires_confirmation: boolean
  confirmation_text: string | null
}

export interface PluginActionsResponse {
  actions: PluginActionDefinition[]
}

export interface PluginActionResponse {
  ok: boolean
  message: string
  refresh: boolean
  /** Heading for details; the action's label unless the plugin set one. Absent on older hosts. */
  title?: string
  /** Longer text the plugin wants read, shown in a centred dialog instead of a toast */
  details?: string | null
}

export interface GithubPluginInstallRequest {
  repository: string
  includePrerelease: false
  assetUrl: string
  assetName: string
  assetSha256: string
  nativeAsset?: Pick<PluginMarketReleaseAsset, 'url' | 'digest'>
}

export interface BackendPlugin {
  id: string
  name: string
  version: string
  enable?: boolean
  author?: string
  repo?: string
  description?: string
  category?: string
  status?: Plugin['status']
  latestVersion?: string
  hasUpdate?: boolean
  errorMessage?: string
  priority?: number
  permissions?: string[]
  history?: Array<{ version: string; date: string }>
}

function normalizePlugin(plugin: BackendPlugin): Plugin {
  const status = plugin.status ?? (plugin.enable ? 'enabled' : 'disabled')

  return {
    id: plugin.id,
    name: plugin.name,
    author: plugin.author || 'Unknown',
    repo: plugin.repo,
    version: plugin.version,
    latestVersion: plugin.latestVersion ?? plugin.version,
    status,
    hasUpdate: plugin.hasUpdate ?? false,
    category: plugin.category || 'Other',
    description: plugin.description || '',
    errorMessage: plugin.errorMessage,
    priority: plugin.priority ?? undefined,
    permissions: plugin.permissions ?? [],
    history: plugin.history ?? [{ version: plugin.version, date: '-' }]
  }
}

export async function getInstalledPlugins() {
  const plugins = await apiRequest<BackendPlugin[]>('/api/v1/plugins/list')
  const normalized = plugins.map(normalizePlugin)
  installedPluginSnapshot.value = normalized
  return normalized
}

export function setPluginEnabled(pluginId: string, enabled: boolean) {
  return apiRequest<PluginStateChangeResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}/${enabled ? 'enable' : 'disable'}`, {
    method: 'POST'
  })
}

export type PluginRouteMatch = 'exact' | 'prefix' | 'mention' | 'mention_all' | 'reply' | 'all' | 'custom'

export interface PluginMessageRoute {
  match: PluginRouteMatch | string
  pattern: string | null
  /** Mentioned user ID or replied message ID the route is limited to */
  argument: string | null
  description: string | null
}

export interface PluginEventRoute {
  type: string
  full_type: string | null
  platform_kind: string | null
  filtered: boolean
  description: string | null
}

/** What a loaded plugin listens to; reported by hosts with SDK ABI 1.3 or newer. */
export interface PluginListeners {
  group: PluginMessageRoute[]
  direct: PluginMessageRoute[]
  group_all_messages: boolean
  direct_all_messages: boolean
  events: PluginEventRoute[]
}

export interface PluginDetailResponse {
  id: string
  name: string
  version: string
  /** Null while the plugin is not loaded; absent on older hosts */
  listeners?: PluginListeners | null
}

export function getPluginDetail(pluginId: string) {
  return apiRequest<PluginDetailResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}`)
}

export function getPluginActions(pluginId: string) {
  return apiRequest<PluginActionsResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}/actions`)
}

export function runPluginAction(pluginId: string, actionId: string) {
  return apiRequest<PluginActionResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}/actions/${encodeURIComponent(actionId)}`, {
    method: 'POST'
  })
}

export function updateInstalledPlugin(pluginId: string) {
  return apiRequest<PluginStateChangeResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}/update`, {
    method: 'POST'
  })
}

export function deleteInstalledPlugin(pluginId: string) {
  return apiRequest<PluginStateChangeResponse>(`/api/v1/plugins/${encodeURIComponent(pluginId)}/delete`, {
    method: 'POST'
  })
}

export function uploadPluginPackage(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  return apiRequest<PluginUploadResponse>('/api/v1/plugins/upload', {
    method: 'POST',
    body: formData
  })
}

export function prepareGithubPluginInstall(
  repository: string,
  asset: Pick<PluginMarketReleaseAsset, 'url' | 'name' | 'digest'>,
  nativeAsset?: PluginMarketReleaseAsset
) {
  const request: GithubPluginInstallRequest = {
    repository,
    includePrerelease: false,
    assetUrl: asset.url,
    assetName: asset.name,
    assetSha256: asset.digest,
    nativeAsset: nativeAsset && { url: nativeAsset.url, digest: nativeAsset.digest }
  }

  return apiRequest<PluginUploadParsedResponse>('/api/v1/plugins/install/github', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request)
  })
}

export function confirmPluginUpload(uploadId: string, request: PluginUploadConfirmRequest) {
  return apiRequest<PluginUploadConfirmResponse>(`/api/v1/plugins/upload/${encodeURIComponent(uploadId)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request)
  })
}

export function cancelPluginUpload(uploadId: string) {
  return apiRequest<PluginUploadCancelResponse>(`/api/v1/plugins/upload/${encodeURIComponent(uploadId)}`, {
    method: 'DELETE'
  })
}
