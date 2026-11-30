import test from 'node:test'
import assert from 'node:assert/strict'
import { createRefreshGate } from '../src/features/hostState/refreshGate.ts'

test('a hidden page or a running host change skips the background refresh', async () => {
  let calls = 0
  let visible = false
  let busy = false
  const gate = createRefreshGate(async () => { calls++ }, { isVisible: () => visible, isBusy: () => busy })
  await gate.trigger()
  visible = true; busy = true
  await gate.trigger()
  assert.equal(calls, 0)
  busy = false
  await gate.trigger()
  assert.equal(calls, 1)
})

test('triggers during a refresh run once more afterwards, never in parallel', async () => {
  let calls = 0
  let active = 0
  let release
  const gate = createRefreshGate(async () => {
    calls++; active++
    assert.equal(active, 1)
    if (calls === 1) await new Promise(resolve => { release = resolve })
    active--
  }, { isVisible: () => true, isBusy: () => false })
  const first = gate.trigger()
  await gate.trigger()
  await gate.trigger()
  release()
  await first
  assert.equal(calls, 2)
})

test('a failed refresh is swallowed so the shown data stays and the next one retries', async () => {
  let calls = 0
  const gate = createRefreshGate(async () => { calls++; throw new Error('offline') },
    { isVisible: () => true, isBusy: () => false })
  await gate.trigger()
  await gate.trigger()
  assert.equal(calls, 2)
})
