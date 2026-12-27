import type { MarketplacePlugin } from '../../api'
import type { PluginCatalogGroup } from '../../features/plugins/marketCatalog'
import type { Plugin } from '../../features/plugins/types'

export type HubTab = 'installed' | 'discover'
export type HubView = 'installed' | 'market' | 'direct'
export type InstalledFilter = 'all' | 'attention' | 'enabled' | 'disabled'

export interface InstalledPluginEntry {
  plugin: Plugin
  entry: MarketplacePlugin | null
}

export interface AttentionPluginItem extends InstalledPluginEntry {
  kind: 'error' | 'update'
  reason: string
}

export interface CatalogTabEntry {
  key: string
  sourceId: string
  groupId: PluginCatalogGroup | undefined
  label: string
  icon: string
  count: number | null
  builtIn: boolean
  selected: boolean
}

export function formatRepoShort(repository?: string) {
  if (!repository) return ''
  return repository.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')
}

export function repoOf(plugin: Plugin, entry?: { repository?: string } | null) {
  return formatRepoShort(entry?.repository || plugin.repo)
}
