import type { AdapterMarketEntry, AdapterStatus } from '../../api/adapters/adapters'
import { githubRepoOf } from '../plugins/catalogSources.ts'
import { platformInfo, type PlatformFilter, type PlatformScope } from '../platforms.ts'

type AdapterPlatforms = Pick<AdapterMarketEntry, 'platform' | 'platforms'>

function platformNames(adapter: AdapterPlatforms) {
  return adapter.platforms ?? (adapter.platform && adapter.platform !== '未声明' ? [adapter.platform] : [])
}

export function adapterScope(adapter: AdapterPlatforms): PlatformScope {
  const platforms = platformNames(adapter).map(platformInfo)
  return { label: '适用平台', text: platforms.map(item => item.label).join(' · ') || '待确认', platforms }
}

export function matchesAdapterPlatform(adapter: AdapterPlatforms, filter: string) {
  if (filter === 'all') return true
  const names = platformNames(adapter)
  return filter === 'unknown' ? !names.length : names.some(name => `platform:${name.toLowerCase()}` === filter)
}

export function adapterPlatformFilters(entries: AdapterPlatforms[]): PlatformFilter[] {
  const platforms = new Map<string, PlatformFilter>()
  let unknown = 0
  for (const entry of entries) {
    const names = platformNames(entry)
    if (!names.length) unknown++
    for (const name of names) {
      const { id, label, icon } = platformInfo(name)
      const filter = platforms.get(id)
      if (filter) filter.count++
      else platforms.set(id, { id: `platform:${id}`, label, icon, description: `适用于 ${label}`, count: 1 })
    }
  }
  const filters = [
    { id: 'all', label: '全部平台', icon: 'folder', description: '浏览所有适配器', count: entries.length },
    ...platforms.values()
  ]
  if (unknown)
    filters.push({ id: 'unknown', label: '待确认', icon: 'folder', description: '尚未确认适用平台', count: unknown })
  return filters
}

function repositoryKey(value: string) {
  return (githubRepoOf(value) ?? value.trim()).replace(/\/+$/, '').replace(/\.git$/i, '').toLowerCase()
}

export function findAdapterMarketEntry(adapter: AdapterStatus, entries: AdapterMarketEntry[]) {
  const repository = adapter.repository ? repositoryKey(adapter.repository) : ''
  return entries.find(entry => repository && repositoryKey(entry.repository) === repository)
    ?? entries.find(entry => (!repository || !entry.repository) && entry.id.toLowerCase() === (adapter.packageId || adapter.id).toLowerCase())
    ?? null
}

export function formatAdapterDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('zh-CN')
}
