import type { MigrationFile } from '../../../api'

export type Scope = 'adapters' | 'plugins'
export type Picks = Partial<Record<Scope, string[]>>

export function selection(entries: MigrationFile[] | undefined, picks: Picks, enabled = { adapters: true, plugins: true }) {
  function group(scope: Scope) {
    const all = entries?.filter(f => f.path.toLowerCase().startsWith(scope + '/')) ?? []
    const manifests = new Map<string, MigrationFile>()
    const files = all.filter(file => {
      const match = /^(.*\/)\.shirobot-package-files$/i.exec(file.path)
      if (!match) return true
      manifests.set(match[1]!, file)
      return false
    })
    const keys = picks[scope] && new Set(picks[scope])
    const chosen = files.filter(f => enabled[scope] && (!keys || keys.has(f.path)))
    // Only a complete folder can carry its updater inventory. A config-only
    // restore must not overwrite the installed version's inventory.
    const complete = new Set<string>()
    const incomplete = new Set<string>()
    for (const { path } of files) {
      const folders = enabled[scope] && (!keys || keys.has(path)) ? complete : incomplete
      for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) {
        folders.add(path.slice(0, i + 1))
      }
    }
    const payload = [...chosen]
    for (const [folder, manifest] of manifests) {
      if (complete.has(folder) && !incomplete.has(folder)) payload.push(manifest)
    }
    return { files, paths: chosen.map(f => f.path), payload: payload.map(f => f.path),
      bytes: payload.reduce((n, f) => n + f.bytes, 0),
      partial: enabled[scope] && payload.length < all.length }
  }
  const adapters = group('adapters')
  const plugins = group('plugins')
  const paths = [...adapters.payload, ...plugins.payload]
  return { adapters, plugins, selected: adapters.partial || plugins.partial ? paths : undefined,
    count: adapters.paths.length + plugins.paths.length, bytes: adapters.bytes + plugins.bytes }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return unit === 0 ? `${Math.round(value)} B` : `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]}`
}
