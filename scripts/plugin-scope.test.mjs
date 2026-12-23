import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

let server, matchesPluginModel, pluginScope

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  const mod = await server.ssrLoadModule('/src/features/plugins/marketCatalog.ts')
  matchesPluginModel = mod.matchesPluginModel
  pluginScope = mod.pluginScope
})

after(async () => {
  await server?.close()
})

const basePlugin = {
  id: 'demo',
  kind: 'plugin',
  name: 'Demo',
  description: '',
  category: 'utility',
  authors: [],
  repository: 'https://github.com/ShirokaProject/Demo',
  license: 'MIT',
  deprecated: false,
  compatibility: {
    shirobot: 'unknown',
    framework: 'net11.0',
    status: 'verified',
    abi: { 'ShiroBot.SDK': '1.6.0.0' }
  },
  release: {
    version: '1.0.0',
    prerelease: false,
    publishedAt: null,
    pageUrl: null,
    downloadCount: 0,
    asset: null
  },
  health: { status: 'available', message: '' }
}

test('declared general plugin with QQ ABI reference reports general plus QQ extension', () => {
  const plugin = {
    ...basePlugin,
    models: [],
    compatibility: {
      ...basePlugin.compatibility,
      abi: { 'ShiroBot.SDK': '1.6.0.0', 'ShiroBot.Model.QQ': '1.4.0.0' }
    }
  }
  const scope = pluginScope(plugin)
  assert.equal(scope.text, '通用（含 QQ 扩展）')
  assert.equal(scope.hint, '含 QQ 扩展')
  assert.equal(scope.platforms.length, 0)
  assert.equal(matchesPluginModel(plugin, 'general'), true)
  assert.equal(matchesPluginModel(plugin, 'model:qq'), true)
  assert.equal(matchesPluginModel(plugin, 'model:telegram'), true)
})

test('undeclared or modelsInferred plugin marks ABI-inferred platforms clearly', () => {
  const undeclared = {
    ...basePlugin,
    compatibility: {
      ...basePlugin.compatibility,
      abi: { 'ShiroBot.SDK': '1.6.0.0', 'ShiroBot.Model.QQ': '1.4.0.0' }
    }
  }
  const inferred = { ...undeclared, models: ['QQ'], modelsInferred: true }
  for (const plugin of [undeclared, inferred]) {
    const scope = pluginScope(plugin)
    assert.equal(scope.text, 'QQ（按依赖推断）')
    assert.equal(scope.hint, '按依赖推断')
    assert.equal(scope.platforms.map(p => p.id).join(','), 'qq')
    assert.equal(matchesPluginModel(plugin, 'model:qq'), true)
    assert.equal(matchesPluginModel(plugin, 'general'), false)
  }
})

test('declared platform-specific plugin has no inferred hint', () => {
  const plugin = {
    ...basePlugin,
    models: ['QQ'],
    compatibility: {
      ...basePlugin.compatibility,
      abi: { 'ShiroBot.SDK': '1.6.0.0', 'ShiroBot.Model.QQ': '1.4.0.0' }
    }
  }
  const scope = pluginScope(plugin)
  assert.equal(scope.text, 'QQ')
  assert.equal(scope.hint, undefined)
  assert.equal(scope.platforms.map(p => p.id).join(','), 'qq')
})

test('verified SDK-only plugin without models is general without hint', () => {
  const scope = pluginScope(basePlugin)
  assert.equal(scope.text, '通用')
  assert.equal(scope.hint, undefined)
  assert.equal(matchesPluginModel(basePlugin, 'general'), true)
})
