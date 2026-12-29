import assert from 'node:assert/strict'
import test from 'node:test'
import { createRenderer, nextTick } from 'vue'
import { createServer } from 'vite'

test('login history does not restart or truncate the current run on return to System', async t => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  t.after(() => server.close())
  const { useLogsPage } = await server.ssrLoadModule('/src/views/logs/Logs.ts')
  const connections = []
  const original = { sessionStorage: globalThis.sessionStorage, window: globalThis.window, EventSource: globalThis.EventSource, fetch: globalThis.fetch }
  globalThis.sessionStorage = { getItem: () => JSON.stringify({ mode: "api", token: "test", baseUrl: "https://example.org" }) }
  let tick
  globalThis.window = { location: { origin: 'https://example.org' }, setInterval: fn => { tick = fn; return 0 }, clearInterval }
  globalThis.fetch = async url => String(url).includes('/runtime/logs?')
    ? Response.json({ logs: [{ id: 1, time: '23:59:59', source: 'system', level: 'INFO', message: 'archived' }] })
    : Response.json(String(url).endsWith('/sources')
    ? [{ source: 'login', kind: 'login', plugin_name: 'API 登录' }] : [])
  globalThis.EventSource = class {
    constructor(url) { this.url = url; connections.push(this) }
    close() { this.closed = true }
    history(source, count) {
      const time = new Date().toTimeString().slice(0, 8)
      const data = Array.from({ length: count }, () => ({ source, time, level: 'info', message: 'test' }))
      this.onmessage({ data: JSON.stringify({ type: 'history', data }) })
    }
  }
  const renderer = createRenderer({ createComment: () => ({}), insert() {}, remove() {} })
  let page
  const app = renderer.createApp({ setup() { page = useLogsPage(); return () => null } })
  app.mount({})
  t.after(() => { app.unmount(); Object.assign(globalThis, original) })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page.presetMinutes.value, 0)
  assert.equal(page.timeStart.value, '')
  assert.equal(page.timeEnd.value, '')
  assert.equal(new URL(connections[0].url).searchParams.get('scope'), 'all')
  connections[0].onmessage({ data: JSON.stringify({ type: 'history', data: [
    { source: 'system', time: '2000-01-01 23:59:59', level: 'info', message: 'old' },
    { source: 'system', time: page.todayDate.value + ' 00:00:01', level: 'info', message: 'today' }
  ] }) })
  assert.deepEqual(page.filteredLogs.value.map(log => log.message), ['today'])
  connections[0].history('system', 2396)
  page.activeSource.value = 'login'
  await nextTick()
  assert.equal(connections.length, 2)
  connections[1].history('login', 23)
  assert.equal(page.filteredLogs.value.length, 23)
  page.activeSource.value = 'system'
  await nextTick()
  assert.equal(connections[1].closed, true)
  assert.ok(!connections[0].closed)
  assert.equal(connections.length, 2)
  assert.equal(page.filteredLogs.value.length, 2396)
  page.clearTimeRange()
  assert.equal(page.presetMinutes.value, 0)
  assert.equal(page.timeStart.value, '')
  assert.equal(page.timeEnd.value, '')

  const previousDay = page.todayDate.value
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 86400000 })
  tick()
  await nextTick()
  assert.notEqual(page.todayDate.value, previousDay)
  assert.equal(page.selectedDate.value, page.todayDate.value)
  assert.equal(page.filteredLogs.value.length, 0)
  connections[0].history('system', 1)
  assert.equal(page.filteredLogs.value.length, 1)
  page.selectWholeDay(previousDay)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page.filteredLogs.value[0]?.message, 'archived')
  page.selectToday()
  await nextTick()
  assert.equal(page.filteredLogs.value[0]?.message, 'test')
})
