import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { ZipReader, ZipWriter, BlobReader, BlobWriter, TextReader } from '@zip.js/zip.js'
import { addManifest, inspectNative, downloadNative, nativeReport } from '../src/views/config/components/nativeDependencies.ts'
import { pack, exampleData, migrationData } from '../src/views/config/components/portable.ts'

const pkg = { id: 'Demo.Native', version: '1.0.3', sha512: Buffer.alloc(64).toString('base64'),
  assets: ['linux', 'win-x64', 'win', 'any'].map(rid => ({ rid, path: rid + '/native.so' })) }
const manifest = { schemaVersion: 1, source: 'https://api.nuget.org/v3-flatcontainer', packages: [pkg] }
function emptyPlan() { return { jobs: new Map(), warnings: [], components: 0 } }

test('matches exact RID, family and any without using glibc for musl', () => {
  const plan = emptyPlan()
  for (const rid of ['win-x64', 'win-arm64', 'docker']) addManifest(plan, 'Example', manifest, rid)
  assert.equal(plan.jobs.size, 1)
  const [job] = plan.jobs.values()
  assert.deepEqual([...job.paths].map(([rid, paths]) => [rid, ...paths]), [
    ['win-x64', 'win-x64/native.so'], ['win-arm64', 'win/native.so'],
    ['linux-musl-x64', 'any/native.so'], ['linux-musl-arm64', 'any/native.so']
  ])
})

test('reports incompatible component and does not contact custom sources', () => {
  const plan = emptyPlan()
  addManifest(plan, 'OnlyLinux', { ...manifest, packages: [{ ...pkg, assets: pkg.assets.slice(0, 1) }] }, 'win-x64')
  addManifest(plan, 'Private', { ...manifest, source: 'https://example.org' }, 'win-x64')
  assert.match(plan.warnings[0], /OnlyLinux.*win-x64.*linux/)
  assert.match(plan.warnings[1], /Private.*自定义源/)
  assert.equal(plan.jobs.size, 0)
})

test('embedded SDK manifest to verified native cache, portable reimport and container layout', async t => {
  const nuget = await exampleData(['win-x64/native.so'])
  const hash = createHash('sha512').update(Buffer.from(await nuget.arrayBuffer())).digest()
  const sha512 = hash.toString('base64')
  const json = JSON.stringify({ ...manifest, packages: [{ ...pkg, sha512 }] })
  const size = Buffer.alloc(4)
  size.writeUInt32LE(Buffer.byteLength(json))
  const dll = new Blob(['ShiroBot.PluginRuntimeManifest.json', size, json])
  const writer = new ZipWriter(new BlobWriter())
  await writer.add('plugins/Demo/Example.dll', new BlobReader(dll))
  await writer.add('adapters/Example.dll', new BlobReader(dll))
  await writer.add('plugins/Demo/data/skip.dll', new TextReader('not an assembly'))
  const data = await writer.close()
  const plan = await inspectNative(data, 'win-x64')
  assert.equal(plan.components, 2)
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(nuget))
  const files = await downloadNative(plan, () => {})
  assert.equal(fetch.mock.calls.length, 1)
  const root = 'cache/native/demo.native/1.0.3/' + hash.toString('hex', 0, 8) + '/win-x64/'
  assert.equal(await files.get(root + '.complete').text(), sha512)
  assert.ok(files.has(root + 'native.so'))
  const host = await exampleData(['ShiroBot.exe'])
  const portable = await pack(data, 'win-x64', host, files)
  const migration = await migrationData(new File([portable], 'export.zip'))
  async function names(blob) {
    const reader = new ZipReader(new BlobReader(blob))
    try { return (await reader.getEntries()).map(e => e.filename) } finally { await reader.close() }
  }
  assert.ok((await names(portable)).includes(root + '.complete'))
  assert.deepEqual(await names(migration), await names(data))
  assert.ok((await names(await pack(data, 'docker', undefined, files))).includes('data/' + root + '.complete'))
  fetch.mock.mockImplementation(async () => new Response('corrupt'))
  assert.equal((await downloadNative(plan, () => {})).size, 0)
  assert.match(plan.warnings[0], /Example.dll.*SHA-512/)
})

test('compatibility result distinguishes a match from empty scans and mixed failures', () => {
  const plan = emptyPlan()
  assert.equal(nativeReport(plan).type, 'info')
  addManifest(plan, 'Example.dll', manifest, 'win-x64')
  assert.equal(nativeReport(plan).type, 'success')
  assert.match(nativeReport(plan).details[0], /Example.dll.*Demo.Native 1.0.3/)
  plan.warnings.push('Another component has no compatible library')
  assert.equal(nativeReport(plan).type, 'warning')
})
