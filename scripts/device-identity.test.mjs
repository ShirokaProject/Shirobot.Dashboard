import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

let server, deviceMod

function installBrowserGlobals({ userAgent, uaData, origin = 'http://192.168.1.5:7002' } = {}) {
  const storage = new Map()
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
    clear: () => storage.clear()
  }
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true })
  Object.defineProperty(globalThis, 'window', { value: { location: { origin } }, configurable: true })
  Object.defineProperty(globalThis, 'screen', { value: { width: 1440, height: 900, colorDepth: 24 }, configurable: true })
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      userAgent: userAgent ?? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      platform: 'MacIntel',
      language: 'zh-CN',
      hardwareConcurrency: 10,
      deviceMemory: 8,
      maxTouchPoints: 0,
      userAgentData: uaData ?? {
        platform: 'macOS',
        mobile: false,
        brands: [
          { brand: 'Not A(Brand', version: '99' },
          { brand: 'Google Chrome', version: '131' },
          { brand: 'Chromium', version: '131' }
        ]
      }
    },
    configurable: true
  })
  return { storage }
}

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  deviceMod = await server.ssrLoadModule('/src/auth/device.ts')
})

after(async () => {
  await server?.close()
})

test('browser fingerprint stays stable across Chrome version upgrades and works on plain HTTP origins', () => {
  const { storage } = installBrowserGlobals()
  deviceMod.resetDeviceIdentityCacheForTests()
  const fp1 = deviceMod.getBrowserFingerprint()
  assert.match(fp1, /^fp1\.[0-9a-f]{40}$/)

  // Simulate Chrome auto-updating from 131 to 135 with the same localStorage profile.
  deviceMod.resetDeviceIdentityCacheForTests()
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      ...globalThis.navigator,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36',
      userAgentData: {
        platform: 'macOS',
        mobile: false,
        brands: [
          { brand: 'Not/A)Brand', version: '8' },
          { brand: 'Google Chrome', version: '135' },
          { brand: 'Chromium', version: '135' }
        ]
      }
    },
    configurable: true
  })
  const fp2 = deviceMod.getBrowserFingerprint()
  assert.equal(fp2, fp1)
  assert.ok(storage.get('shirobot.dashboard.clientId'))
})

test('negotiated device tokens are captured and scoped per backend origin', () => {
  installBrowserGlobals({ origin: 'http://127.0.0.1:7002' })
  deviceMod.resetDeviceIdentityCacheForTests()

  const headersBefore = new Headers()
  deviceMod.attachDeviceHeaders(headersBefore, '')
  assert.match(headersBefore.get(deviceMod.CLIENT_FINGERPRINT_HEADER) ?? '', /^fp1\.[0-9a-f]{40}$/)
  assert.equal(headersBefore.get(deviceMod.DEVICE_TOKEN_HEADER), null)

  const responseA = new Response(null, {
    headers: { [deviceMod.DEVICE_TOKEN_HEADER]: 'negotiated-token-origin-a-0123456789' }
  })
  deviceMod.captureDeviceToken(responseA, '')

  const responseB = new Response(null, {
    headers: { [deviceMod.DEVICE_TOKEN_HEADER]: 'negotiated-token-origin-b-9876543210' }
  })
  deviceMod.captureDeviceToken(responseB, 'https://bot.example.com:7002/')

  const headersA = new Headers()
  deviceMod.attachDeviceHeaders(headersA, '')
  assert.equal(headersA.get(deviceMod.DEVICE_TOKEN_HEADER), 'negotiated-token-origin-a-0123456789')

  const headersB = new Headers()
  deviceMod.attachDeviceHeaders(headersB, 'https://bot.example.com:7002')
  assert.equal(headersB.get(deviceMod.DEVICE_TOKEN_HEADER), 'negotiated-token-origin-b-9876543210')
})
