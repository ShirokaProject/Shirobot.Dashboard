import type { AdapterMarketEntry, AdapterStatus } from '../../api'

export type HubTab = 'installed' | 'discover'
export type HubView = 'installed' | 'market' | 'direct'
export type AttentionKind = 'error' | 'update' | 'restart'
export type AdapterFilter = 'all' | 'attention' | 'running' | 'stopped'

export interface AttentionItem {
  adapter: AdapterStatus
  kind: AttentionKind
  reason: string
}

export interface PackageGroup {
  package: AdapterStatus
  update: AdapterMarketEntry | null
  marketEntry: AdapterMarketEntry | null
  totalInstances: number
  runningCount: number
  instances: AdapterStatus[]
  pkgMatchesQuery: boolean
  hasAttention: boolean
}

export const packageOf = (adapter: AdapterStatus) => adapter.packageId || adapter.id

export function formatRepoShort(repository?: string) {
  if (!repository) return ''
  return repository.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')
}

export function repoOf(pkg: AdapterStatus, entry?: AdapterMarketEntry | null) {
  return formatRepoShort(entry?.repository || pkg.repository)
}

export function formatDownloads(count: number) {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  return String(count)
}

export function adapterTone(adapter: AdapterStatus) {
  if (adapter.error) return 'error'
  if (adapter.restartRequired) return 'warning'
  return adapter.loaded ? 'success' : 'neutral'
}

export function adapterLabel(adapter: AdapterStatus) {
  if (adapter.error) return '异常'
  if (adapter.restartRequired) return '待重启'
  return adapter.loaded ? '运行中' : '已停止'
}
