import { createStatusCache } from '../../features/hostState/statusCache'
import { attachDeviceHeaders, captureDeviceToken } from '../../auth/device'
import { getDashboardSession, getSessionBaseUrl, isDemoMode, sessionRevision } from '../../auth/session'
import { ApiError } from './errors'

export { ApiError, describeUnhandledError, getApiErrorMessage } from './errors'

export const HOST_STATE_CHANGED_EVENT = 'shirobot-host-state-changed'

let unauthorizedHandler: (() => void) | undefined

/** Called once the backend rejects the session's key (HTTP 401) on a regular request. */
export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler
}

/** Resolve an API path against a backend origin ('' = same origin); defaults to the session's backend. */
export function buildApiUrl(path: string, baseUrl = getSessionBaseUrl()) {
  if (/^https?:\/\//i.test(path)) return path
  if (!baseUrl) return path

  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}

function buildRequestInit(init?: RequestInit, baseUrl = getSessionBaseUrl()): RequestInit | undefined {
  const token = getDashboardSession()?.token.trim()
  if (!token) return init

  const headers = new Headers(init?.headers)
  if (!headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  attachDeviceHeaders(headers, baseUrl)

  return {
    ...init,
    headers
  }
}

async function readResponseBody(response: Response) {
  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    const text = await response.text()
    throw new ApiError('API response is not JSON', response.status, text || null)
  }

  return response.json()
}

// Requests that change the host and have not finished; background refreshes wait for them.
const statusCache = createStatusCache()
const statusPaths = new Set(['/api/v1/plugins/list', '/api/v1/adapters', '/api/v1/adapter-packages', '/api/v1/adapter'])
let pendingHostChanges = 0

/** Whether a request that changes the host is still running. */
export function hasPendingHostChange() {
  return pendingHostChanges > 0
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method?.toUpperCase() ?? 'GET'
  const changesHost = method !== 'GET' && method !== 'HEAD'
  if (!init && statusPaths.has(path)) {
    return statusCache.read(sessionRevision, path, () => performRequest<T>(path))
  }
  if (changesHost) pendingHostChanges++
  try {
    return await performRequest<T>(path, init)
  } finally {
    if (changesHost) {
      pendingHostChanges--
      statusCache.clear()
    }
    if (typeof window !== 'undefined' && changesHost) {
      window.dispatchEvent(new Event(HOST_STATE_CHANGED_EVENT))
    }
  }
}

async function performRequest<T>(path: string, init?: RequestInit): Promise<T> {
  // Dev-only: the demo dataset is dropped from production builds.
  // Spelled out (not DEMO_ENABLED) so regular builds drop the demo chunk entirely
  if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true') && isDemoMode()) {
    const { getDemoApiResponse } = await import('../demo')
    return getDemoApiResponse<T>(path, init)
  }

  const response = await authenticatedResponse(path, init)

  return await readResponseBody(response) as T
}

/** Binary data uses the same session backend and Bearer authentication as JSON requests. */
export async function apiBlobRequest(path: string, init?: RequestInit): Promise<Blob> {
  return (await authenticatedResponse(path, init)).blob()
}

export async function apiFileDownloadRequest(
  path: string,
  fallbackFileName: string,
  init?: RequestInit
): Promise<{ blob: Blob; fileName: string }> {
  if ((import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === 'true') && isDemoMode()) {
    return { blob: new Blob(['demo-archive'], { type: 'application/zip' }), fileName: fallbackFileName }
  }

  const response = await authenticatedResponse(path, init)
  const disposition = response.headers.get('content-disposition') ?? ''
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;\s]+)/i)
  const plainMatch = disposition.match(/filename="?([^";\s]+)"?/i)
  let fileName = fallbackFileName
  if (utf8Match?.[1]) {
    try {
      fileName = decodeURIComponent(utf8Match[1])
    } catch {
      fileName = utf8Match[1]
    }
  } else if (plainMatch?.[1]) {
    fileName = plainMatch[1]
  }
  return { blob: await response.blob(), fileName }
}

async function authenticatedResponse(path: string, init?: RequestInit) {
  const baseUrl = getSessionBaseUrl()
  const response = await fetch(buildApiUrl(path, baseUrl), buildRequestInit(init, baseUrl))

  if (!response.ok) {
    let body: unknown = null
    try {
      body = await readResponseBody(response)
    } catch (error) {
      body = error instanceof ApiError ? error.body : null
    }
    if (response.status === 401 && getDashboardSession()?.mode === 'api') unauthorizedHandler?.()
    throw new ApiError(response.statusText || 'API request failed', response.status, body)
  }

  captureDeviceToken(response, baseUrl)
  return response
}

/** Scoped plugin HTTP responses preserve business error statuses instead of treating them as session failures. */
export async function apiPluginResponse(path: string, init?: RequestInit): Promise<Response> {
  return fetch(buildApiUrl(path), buildRequestInit({ ...init, credentials: 'omit', redirect: 'error' }))
}
