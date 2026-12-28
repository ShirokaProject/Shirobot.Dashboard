import { BlobReader, BlobWriter, ZipReader } from '@zip.js/zip.js'

type Asset = { rid: string; path: string }
type Package = { id: string; version: string; sha512: string; assets: Asset[] }
type Manifest = { schemaVersion: number; source: string; packages: Package[] }
type Job = { pkg: Package; url: string; owners: Set<string>; paths: Map<string, Set<string>> }
export type NativePlan = { jobs: Map<string, Job>; warnings: string[]; components: number }
export const isAssembly = (name: string) => /^(plugins|adapters)\/([^.\/][^/]*\/)?[^/]+\.dll$/i.test(name)
const normalize = (path: string) => path.replaceAll('\\', '/').replace(/^\/+/, '').toLowerCase()
const official = 'https://api.nuget.org/v3-flatcontainer'
const encoder = new TextEncoder()

// SDK/buildTransitive/ShiroBot.SDK.targets embeds compact UTF-8 JSON as a
// length-prefixed managed resource. Never load or execute the assembly.
function findBytes(bytes: Uint8Array, text: string) {
  const pattern = encoder.encode(text)
  for (let i = bytes.indexOf(pattern[0]!); i >= 0; i = bytes.indexOf(pattern[0]!, i + 1))
    if (pattern.every((value, j) => bytes[i + j] === value)) return i
  return -1
}

export function readManifest(bytes: Uint8Array): Manifest | undefined {
  if (findBytes(bytes, 'ShiroBot.PluginRuntimeManifest.json') < 0) return
  const start = findBytes(bytes, '{"schemaVersion":')
  if (start < 4) throw new Error('未找到 SDK 依赖清单')
  const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(start - 4, true)
  if (!size || size > 4 * 1024 * 1024 || size > bytes.length - start) throw new Error('清单长度异常')
  const parsed: Manifest = JSON.parse(new TextDecoder().decode(bytes.subarray(start, start + size)))
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.packages)) throw new Error('清单版本不受支持')
  return parsed
}

function select(pkg: Package, target: string) {
  const family = target.startsWith('linux-musl-') ? 'linux-musl' : target.split('-')[0]
  for (const rid of [target, family, 'any']) {
    const assets = pkg.assets.filter(a => a.rid.toLowerCase() === rid)
    if (assets.length) return assets
  }
  return []
}

function cacheKey(pkg: Package) {
  const hash = atob(pkg.sha512)
  if (hash.length !== 64 || ![pkg.id, pkg.version].every(v => /^[a-z0-9_][a-z0-9_.+-]*$/i.test(v)))
    throw new Error('无效的包标识或校验值')
  const prefix = Array.from(hash.slice(0, 8), c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  return [pkg.id.toLowerCase(), pkg.version.toLowerCase(), prefix].join('/')
}

export function addManifest(plan: NativePlan, owner: string, manifest: Manifest, target: string) {
  if (!manifest.packages.length) return
  plan.components++
  const targets = target === 'docker' ? ['linux-musl-x64', 'linux-musl-arm64'] : [target]
  for (const rid of targets) {
    const matched = manifest.packages.map(pkg => ({ pkg, assets: select(pkg, rid) })).filter(p => p.assets.length)
    if (!matched.length) {
      const supported = new Set(manifest.packages.flatMap(p => p.assets.map(a => a.rid)))
      plan.warnings.push(`${owner} 无法在 ${rid} 加载。清单支持 ${[...supported].join('、') || '无'}。`)
      continue
    }
    for (const { pkg, assets } of matched) {
      // A DLL is not allowed to direct the browser to an arbitrary private endpoint.
      if (manifest.source.replace(/\/+$/, '') !== official) {
        plan.warnings.push(`${owner} 的 ${pkg.id} 使用自定义源，需由宿主联网获取。`)
        continue
      }
      const key = cacheKey(pkg)
      const id = pkg.id.toLowerCase()
      const version = pkg.version.toLowerCase()
      const job: Job = plan.jobs.get(key) ?? {
        pkg, owners: new Set(), paths: new Map(),
        url: `${official}/${id}/${version}/${id}.${version}.nupkg`
      }
      if (pkg.sha512 !== job.pkg.sha512) throw new Error('包校验值冲突')
      job.owners.add(owner)
      const paths = job.paths.get(rid) ?? new Set<string>()
      for (const asset of assets) paths.add(asset.path)
      job.paths.set(rid, paths)
      plan.jobs.set(key, job)
    }
  }
}

export async function inspectNative(data: Blob, target: string) {
  const plan: NativePlan = { jobs: new Map(), warnings: [], components: 0 }
  const reader = new ZipReader(new BlobReader(data))
  try {
    for (const entry of await reader.getEntries()) {
      if (entry.directory || !isAssembly(entry.filename)) continue
      const owner = entry.filename
      try {
        const dll = await entry.getData(new BlobWriter(), { checkSignature: true })
        const manifest = readManifest(new Uint8Array(await dll.arrayBuffer()))
        if (manifest) addManifest(plan, owner, manifest, target)
      } catch {
        plan.warnings.push(`${owner} 的原生依赖清单无法解析，兼容性未知。`)
      }
    }
  } finally { await reader.close() }
  plan.warnings = [...new Set(plan.warnings)]
  return plan
}

export async function downloadNative(plan: NativePlan, progress: (label: string) => void) {
  const files = new Map<string, Blob>()
  for (const [key, job] of plan.jobs) {
    const { pkg } = job
    progress(`正在准备 ${pkg.id} ${pkg.version}`)
    try {
      if (!globalThis.crypto?.subtle) throw new Error('需要 HTTPS 或 localhost')
      const response = await fetch(job.url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(120000) })
      if (!response.ok) throw new Error('NuGet HTTP ' + response.status)
      const bytes = await response.arrayBuffer()
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-512', bytes))
      if (btoa(String.fromCharCode(...hash)) !== pkg.sha512) throw new Error('SHA-512 校验失败')
      const reader = new ZipReader(new BlobReader(new Blob([bytes])))
      const pending = new Map<string, Blob>()
      try {
        const entries = new Map((await reader.getEntries()).map(e => [normalize(e.filename), e]))
        for (const [rid, paths] of job.paths) {
          const dir = `cache/native/${key}/${rid}/`
          for (const path of paths) {
            const name = path.replaceAll('\\', '/').split('/').pop()
            const file = entries.get(normalize(path))
            if (!name || !/^[a-z0-9_+.-]+$/i.test(name) || /^\.+$|^\.complete$/i.test(name) ||
                !file || file.directory || pending.has(dir + name)) throw new Error('包内文件异常')
            pending.set(dir + name, await file.getData(new BlobWriter(), { checkSignature: true }))
          }
          pending.set(dir + '.complete', new Blob([pkg.sha512]))
        }
      } finally { await reader.close() }
      for (const [name, blob] of pending) files.set(name, blob)
    } catch (error) {
      plan.warnings.push(`${[...job.owners].join('、')} 的 ${pkg.id} 未缓存（${error instanceof Error ? error.message : '下载失败'}）。首次启动需联网重试。`)
    }
  }
  return files
}

export function nativeReport(plan: NativePlan) {
  const details = [...plan.jobs.values()].map(({ pkg, owners }) =>
    `${[...owners].join('、')} → ${pkg.id} ${pkg.version}`)
  if (plan.warnings.length) return {
    type: 'warning' as const, title: '需要处理',
    message: `发现 ${plan.warnings.length} 项问题，请查看下方详情。`, details
  }
  if (!plan.jobs.size) return {
    type: 'info' as const, title: '无可检查项',
    message: '所选组件没有声明原生依赖。', details
  }
  return {
    type: 'success' as const, title: '兼容性检查通过',
    message: `${plan.components} 个组件声明的原生依赖均匹配目标平台，共 ${plan.jobs.size} 个 NuGet 包。`, details
  }
}
