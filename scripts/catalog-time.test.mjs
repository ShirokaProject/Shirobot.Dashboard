import test from 'node:test'
import assert from 'node:assert/strict'
import { formatCatalogTime } from '../src/features/catalogTime.ts'

test('catalog timestamps use local time and the offset on the event date', t => {
  const original = process.env.TZ
  t.after(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })
  process.env.TZ = 'Asia/Singapore'
  assert.equal(formatCatalogTime('2026-07-14T08:00:00Z'), '2026/07/14 16:00:00 UTC+8')
  process.env.TZ = 'America/New_York'
  assert.equal(formatCatalogTime('2026-07-14T01:02:03Z'), '2026/07/13 21:02:03 UTC-4')
  assert.equal(formatCatalogTime('2026-01-14T01:02:03Z'), '2026/01/13 20:02:03 UTC-5')
  process.env.TZ = 'Asia/Kathmandu'
  assert.equal(formatCatalogTime('2026-07-14T08:00:00+08:00'), '2026/07/14 05:45:00 UTC+5:45')
  assert.equal(formatCatalogTime('2026-07-14'), '2026/07/14')
  assert.equal(formatCatalogTime('invalid'), '')
})
