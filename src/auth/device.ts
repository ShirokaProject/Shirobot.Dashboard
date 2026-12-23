export const DEVICE_TOKEN_HEADER = 'X-ShiroBot-Device-Token'
export const CLIENT_FINGERPRINT_HEADER = 'X-ShiroBot-Client-Fingerprint'

const CLIENT_ID_STORAGE_KEY = 'shirobot.dashboard.clientId'
const DEVICE_TOKENS_STORAGE_KEY = 'shirobot.dashboard.deviceTokens'
const TOKEN_PATTERN = /^[A-Za-z0-9._-]{16,128}$/

interface NavigatorUserAgentData {
  brands?: Array<{ brand?: string; version?: string }>
  mobile?: boolean
  platform?: string
}

interface ExtendedNavigator extends Navigator {
  userAgentData?: NavigatorUserAgentData
  deviceMemory?: number
}

let cachedFingerprint: string | null = null

function safeGetLocalStorage(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetLocalStorage(key: string, value: string) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(key, value)
  } catch {
    // Private browsing or blocked storage: fall back to in-memory fingerprint only.
  }
}

function generateRandomId(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '')
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16)
      crypto.getRandomValues(bytes)
      return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
    }
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}${Math.random().toString(16).slice(2)}`.slice(0, 32)
}

function getOrCreateInstallationId(): string {
  const existing = safeGetLocalStorage(CLIENT_ID_STORAGE_KEY)?.trim()
  if (existing && TOKEN_PATTERN.test(existing)) return existing
  const created = generateRandomId()
  safeSetLocalStorage(CLIENT_ID_STORAGE_KEY, created)
  return created
}

function describeBrowserFamily(ua: string): string {
  if (ua.includes('Edg/')) return 'Edge'
  if (ua.includes('OPR/')) return 'Opera'
  if (ua.includes('Firefox/')) return 'Firefox'
  if (ua.includes('Chrome/')) return 'Chrome'
  if (ua.includes('Safari/')) return 'Safari'
  return ''
}

function collectBrowserTraits(): string {
  const nav = (typeof navigator !== 'undefined' ? navigator : null) as ExtendedNavigator | null
  const uaData = nav?.userAgentData
  const platform = uaData?.platform || nav?.platform || ''
  const mobile = uaData ? String(Boolean(uaData.mobile)) : ''
  const brands = uaData?.brands
    ?.map(entry => entry.brand?.trim() ?? '')
    .filter(brand => brand.length > 0 && !/not.?a.?brand/i.test(brand))
    .sort((left, right) => left.localeCompare(right))
    .join(',')
    || describeBrowserFamily(nav?.userAgent ?? '')

  const hardwareConcurrency = typeof nav?.hardwareConcurrency === 'number' ? String(nav.hardwareConcurrency) : ''
  const deviceMemory = typeof nav?.deviceMemory === 'number' ? String(nav.deviceMemory) : ''
  const maxTouchPoints = typeof nav?.maxTouchPoints === 'number' ? String(nav.maxTouchPoints) : ''
  const language = nav?.language ?? ''

  const screenPart = typeof screen !== 'undefined'
    ? `${screen.width ?? 0}x${screen.height ?? 0}x${screen.colorDepth ?? 0}`
    : ''

  let timeZone = ''
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  } catch {
    timeZone = ''
  }

  return [
    platform,
    mobile,
    brands,
    hardwareConcurrency,
    deviceMemory,
    maxTouchPoints,
    screenPart,
    timeZone,
    language
  ].join('|')
}

// Pure-JS SHA-256 so LAN HTTP dashboards (where crypto.subtle is unavailable) stay deterministic.
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
])

function sha256Hex(input: string): string {
  const encoded = new TextEncoder().encode(input)
  const bitLen = encoded.length * 8
  const paddedLength = Math.ceil((encoded.length + 9) / 64) * 64
  const buffer = new Uint8Array(paddedLength)
  buffer.set(encoded)
  buffer[encoded.length] = 0x80
  const view = new DataView(buffer.buffer)
  view.setUint32(paddedLength - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(paddedLength - 4, bitLen >>> 0, false)

  let h0 = 0x6a09e667
  let h1 = 0xbb67ae85
  let h2 = 0x3c6ef372
  let h3 = 0xa54ff53a
  let h4 = 0x510e527f
  let h5 = 0x9b05688c
  let h6 = 0x1f83d9ab
  let h7 = 0x5be0cd19
  const w = new Uint32Array(64)

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false)
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3)
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7
    for (let i = 0; i < 64; i++) {
      const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0
      const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (s0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
    h5 = (h5 + f) >>> 0
    h6 = (h6 + g) >>> 0
    h7 = (h7 + h) >>> 0
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(word => word.toString(16).padStart(8, '0'))
    .join('')
}

/** Stable browser profile fingerprint; ignores Chrome minor versions so auto-updates do not trigger alerts. */
export function getBrowserFingerprint(): string {
  if (cachedFingerprint) return cachedFingerprint
  const raw = `${getOrCreateInstallationId()}|${collectBrowserTraits()}`
  cachedFingerprint = `fp1.${sha256Hex(raw).slice(0, 40)}`
  return cachedFingerprint
}

export function resetDeviceIdentityCacheForTests() {
  cachedFingerprint = null
}

export function resolveDeviceOriginKey(baseUrl?: string): string {
  const trimmed = baseUrl?.trim() ?? ''
  if (trimmed) {
    try {
      return new URL(trimmed).origin.toLowerCase()
    } catch {
      return trimmed.replace(/\/+$/, '').toLowerCase()
    }
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.toLowerCase()
  }
  return 'same-origin'
}

function readTokenMap(): Record<string, string> {
  const raw = safeGetLocalStorage(DEVICE_TOKENS_STORAGE_KEY)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && TOKEN_PATTERN.test(value)) result[key] = value
    }
    return result
  } catch {
    return {}
  }
}

export function getStoredDeviceToken(baseUrl?: string): string | null {
  const map = readTokenMap()
  return map[resolveDeviceOriginKey(baseUrl)] ?? null
}

export function saveStoredDeviceToken(token: string, baseUrl?: string) {
  const trimmed = token.trim()
  if (!TOKEN_PATTERN.test(trimmed)) return
  const map = readTokenMap()
  const key = resolveDeviceOriginKey(baseUrl)
  if (map[key] === trimmed) return
  map[key] = trimmed
  safeSetLocalStorage(DEVICE_TOKENS_STORAGE_KEY, JSON.stringify(map))
}

export function attachDeviceHeaders(headers: Headers, baseUrl?: string) {
  if (!headers.has(CLIENT_FINGERPRINT_HEADER)) {
    headers.set(CLIENT_FINGERPRINT_HEADER, getBrowserFingerprint())
  }
  const token = getStoredDeviceToken(baseUrl)
  if (token && !headers.has(DEVICE_TOKEN_HEADER)) {
    headers.set(DEVICE_TOKEN_HEADER, token)
  }
}

export function captureDeviceToken(response: Response, baseUrl?: string) {
  const issued = response.headers.get(DEVICE_TOKEN_HEADER)
  if (issued) saveStoredDeviceToken(issued, baseUrl)
}
