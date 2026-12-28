import test from 'node:test'
import assert from 'node:assert/strict'
import { createStatusCache } from '../src/features/hostState/statusCache.ts'

test('status reads share requests and results, never failures or another login', async () => {
  const cache = createStatusCache()
  let count = 0
  const get = (id = 1) => cache.read(id, 'plugins', async () => ++count)
  assert.deepEqual(await Promise.all([get(), get()]), [1, 1])
  assert.equal(await get(), 1)
  assert.equal(await get(2), 2)
  await assert.rejects(cache.read(2, 'adapters', async () => { throw Error('offline') }))
  assert.equal(await cache.read(2, 'adapters', async () => 3), 3)
})

test('in-flight list cannot overwrite the state returned after a toggle', async () => {
  const cache = createStatusCache()
  const pending = Promise.withResolvers()
  const old = cache.read(1, 'plugins', () => pending.promise)
  cache.clear()
  const fresh = cache.read(1, 'plugins', async () => 'enabled')
  pending.resolve('disabled')
  assert.equal(await fresh, 'enabled')
  assert.equal(await old, 'enabled')
})

test('expired snapshots are fetched again', async () => {
  const cache = createStatusCache(0)
  for (const n of [1, 2]) assert.equal(await cache.read(1, 'adapters', async () => n), n)
})
