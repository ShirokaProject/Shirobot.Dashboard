import type { MarketplacePlugin } from '../../api/pluginMarket/pluginMarket'
import { isOfficialPluginRepository } from './catalogSources'

export type PluginCatalogGroup = 'official' | 'third-party' | 'debug'

export interface PluginModelFilter {
  id: string
  label: string
  description: string
  count: number
}

const builtInModels = [
  { id: 'qq', label: 'QQ' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'discord', label: 'Discord' }
]

export function isDebugPlugin(plugin: MarketplacePlugin): boolean {
  return ['debug', 'development', '调试', '开发'].includes(plugin.category.trim().toLowerCase())
}

export function matchesCatalogGroup(plugin: MarketplacePlugin, group: PluginCatalogGroup): boolean {
  if (isDebugPlugin(plugin)) return group === 'debug'
  return group !== 'debug' && isOfficialPluginRepository(plugin.repository) === (group === 'official')
}

/** null means unknown; only a verified SDK-only release qualifies as a general plugin. */
function pluginModels(plugin: MarketplacePlugin): string[] | null {
  const abi = plugin.compatibility.abi ?? {}
  const models = Object.keys(abi).flatMap(name => {
    const match = /^ShiroBot\.Model\.(.+)$/i.exec(name)
    return match ? [match[1]!] : []
  })
  if (models.length) return models
  return plugin.compatibility.status === 'verified' && Object.entries(abi).some(([name, version]) =>
    name.toLowerCase() === 'shirobot.sdk' && Boolean(version.trim())) ? [] : null
}

export function matchesPluginModel(plugin: MarketplacePlugin, model: string): boolean {
  if (model === 'all') return true
  const models = pluginModels(plugin)
  if (model === 'unknown') return models === null
  if (model === 'general') return models?.length === 0
  return models?.some(name => `model:${name.toLowerCase()}` === model) ?? false
}

export function pluginModelFilters(plugins: MarketplacePlugin[]): PluginModelFilter[] {
  const models = new Map(builtInModels.map(model => [model.id, model.label]))
  for (const plugin of plugins)
    for (const name of pluginModels(plugin) ?? [])
      if (!models.has(name.toLowerCase())) models.set(name.toLowerCase(), name)

  const filters = [
    { id: 'all', label: '全部 Model', description: '浏览所有插件' },
    { id: 'general', label: '通用插件', description: '不依赖特定 Model' },
    ...[...models].map(([id, label]) => ({ id: `model:${id}`, label, description: `Model.${label}` }))
  ]
  if (plugins.some(plugin => pluginModels(plugin) === null))
    filters.push({ id: 'unknown', label: '待确认', description: '适用 Model 尚未识别' })

  return filters.map(filter => ({ ...filter, count: plugins.filter(plugin => matchesPluginModel(plugin, filter.id)).length }))
}
