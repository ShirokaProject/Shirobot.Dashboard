import { builtInPlatforms, platformInfo, type PlatformFilter, type PlatformScope } from '../platforms'
import type { MarketplacePlugin } from '../../api/pluginMarket/pluginMarket'
import { isOfficialPluginRepository } from './catalogSources'

export const pluginCatalogGroups = [
  { id: 'official', label: '官方插件', description: 'ShirokaProject', icon: 'verified' },
  { id: 'third-party', label: '第三方插件', description: '社区开发者', icon: 'folder' },
  { id: 'debug', label: 'Debug 插件', description: '开发与调试工具', icon: 'code' },
  { id: 'dependency', label: '依赖插件', description: '为其他插件提供接口', icon: 'extension' }
] as const

export type PluginCatalogGroup = typeof pluginCatalogGroups[number]['id']

export function isDebugPlugin(plugin: MarketplacePlugin): boolean {
  return ['debug', 'development', '调试', '开发'].includes(plugin.category.trim().toLowerCase())
}

export function matchesCatalogGroup(plugin: MarketplacePlugin, group: PluginCatalogGroup): boolean {
  if (plugin.dependencyOnly === true) return group === 'dependency'
  if (isDebugPlugin(plugin)) return group === 'debug'
  return group === (isOfficialPluginRepository(plugin.repository) ? 'official' : 'third-party')
}

function abiModelNames(plugin: MarketplacePlugin): string[] {
  const abi = plugin.compatibility?.abi ?? {}
  return Object.keys(abi).flatMap(name => {
    const match = /^ShiroBot\.Model\.(.+)$/i.exec(name)
    return match ? [match[1]!] : []
  })
}

/** [] means general support. Keep unknown entries separate from general plugins. */
function resolvePluginModels(plugin: MarketplacePlugin): { models: string[] | null; inferred: boolean } {
  const declared = plugin.models
  if (declared !== undefined) {
    if (!Array.isArray(declared) || !declared.every(name => typeof name === 'string' && /^[A-Za-z][A-Za-z0-9_-]*$/.test(name)))
      return { models: null, inferred: false }
    return { models: declared, inferred: plugin.modelsInferred === true && declared.length > 0 }
  }

  // Older catalogs and direct repository lookups may only provide assembly references.
  const models = abiModelNames(plugin)
  if (models.length) return { models, inferred: true }
  const abi = plugin.compatibility?.abi ?? {}
  const verifiedSdkOnly = plugin.compatibility?.status === 'verified' && Object.entries(abi).some(([name, version]) =>
    name.toLowerCase() === 'shirobot.sdk' && typeof version === 'string' && Boolean(version.trim()))
  return { models: verifiedSdkOnly ? [] : null, inferred: false }
}

function pluginModels(plugin: MarketplacePlugin): string[] | null {
  return resolvePluginModels(plugin).models
}

export function pluginScope(plugin: MarketplacePlugin | null): PlatformScope {
  if (plugin?.dependencyOnly === true)
    return { label: '插件用途', text: '纯依赖，供其他插件调用', platforms: [] }
  if (!plugin) return { label: '适用平台', text: '待确认', platforms: [] }

  const { models, inferred } = resolvePluginModels(plugin)
  if (!models) return { label: '适用平台', text: '待确认', platforms: [] }

  if (!models.length) {
    const extensions = abiModelNames(plugin).map(platformInfo)
    if (extensions.length) {
      const names = extensions.map(platform => platform.label).join(' · ')
      return {
        label: '适用平台',
        text: `通用（含 ${names} 扩展）`,
        platforms: [],
        hint: `含 ${names} 扩展`,
        hintTitle: `支持所有平台，同时引用了 ${names} Model 提供额外平台能力。`
      }
    }
    return { label: '适用平台', text: '通用', platforms: [] }
  }

  const platforms = models.map(platformInfo)
  const names = platforms.map(platform => platform.label).join(' · ')
  if (inferred) {
    return {
      label: '适用平台',
      text: `${names}（按依赖推断）`,
      platforms,
      hint: '按依赖推断',
      hintTitle: `插件未显式声明适用平台，仅检测到引用了 ${names} Model，实际可能也支持其他平台。`
    }
  }
  return { label: '适用平台', text: names, platforms }
}

export function matchesPluginModel(plugin: MarketplacePlugin, model: string): boolean {
  if (model === 'all') return true
  if (plugin.dependencyOnly === true) return false
  const models = pluginModels(plugin)
  if (model === 'unknown') return models === null
  if (model === 'general') return models?.length === 0
  if (!models || !model.startsWith('model:')) return false
  return models.length === 0 || models.some(name => `model:${name.toLowerCase()}` === model)
}

export function pluginModelFilters(plugins: MarketplacePlugin[]): PlatformFilter[] {
  const candidates = plugins.filter(plugin => plugin.dependencyOnly !== true)
  if (plugins.length && !candidates.length) return []
  const models = new Map(builtInPlatforms.map(model => [model.id, model]))
  for (const plugin of candidates) {
    for (const name of pluginModels(plugin) ?? []) {
      const id = name.toLowerCase()
      if (!models.has(id)) models.set(id, platformInfo(name))
    }
  }

  const filters = [
    { id: 'all', label: '全部平台', icon: 'folder', description: '浏览所有插件' },
    { id: 'general', label: '通用插件', icon: 'extension', description: '仅显示适用于所有平台的插件' },
    ...Array.from(models.values(), ({ id, label, icon }) => ({
      id: `model:${id}`, label, icon, description: `适用于 ${label}，包含通用插件`
    }))
  ]
  if (candidates.some(plugin => pluginModels(plugin) === null))
    filters.push({ id: 'unknown', label: '待确认', icon: 'folder', description: '尚未确认适用平台' })

  return filters.map(filter => ({ ...filter, count: candidates.filter(plugin => matchesPluginModel(plugin, filter.id)).length }))
}

const nativeCategory = '包含 Native'

export function pluginCategories(plugins: MarketplacePlugin[]) {
  const categories = ['全部', ...new Set(plugins.map(plugin => plugin.category).filter(Boolean))]
  if (plugins.some(plugin => plugin.native)) categories.push(nativeCategory)
  return categories
}

export function matchesPluginCategory(plugin: MarketplacePlugin, category: string) {
  if (category === nativeCategory) return Boolean(plugin.native)
  return category === '全部' || category === plugin.category
}

const nativeSystems: Record<string, { name: string; detail?: string }> = {
  win: { name: 'Windows' },
  linux: { name: 'Linux', detail: 'Linux (glibc)' },
  'linux-musl': { name: 'Alpine', detail: 'Alpine (musl)' },
  osx: { name: 'macOS' }
}
const sourceNames = { nuget: 'NuGet 按需下载', bundled: '插件自带', attachment: '独立附件 native.zip' }

export function nativeInfo(plugin: MarketplacePlugin | null) {
  const native = plugin?.native
  if (!native) return null
  const systems = new Map<string, string[]>()
  for (const rid of native.rids) {
    const split = rid.lastIndexOf('-')
    const os = rid.slice(0, split)
    const arch = rid.slice(split + 1)
    const names = systems.get(os) ?? []
    names.push(arch === 'arm64' ? 'ARM64' : arch)
    systems.set(os, names)
  }
  return {
    rids: native.rids,
    summary: [...systems.keys()].map(os => nativeSystems[os]?.name ?? os).join('、'),
    systems: Array.from(systems, ([os, names]) => {
      const system = nativeSystems[os]
      return (system?.detail ?? system?.name ?? os) + ' ' + names.join(' / ')
    }),
    sources: native.sources?.map(key => sourceNames[key]).join('、') || '插件声明',
    packages: native.packages?.join('、') ?? ''
  }
}
