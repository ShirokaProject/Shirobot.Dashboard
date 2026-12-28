import test from 'node:test'
import assert from 'node:assert/strict'
import { BlobReader, ZipReader } from '@zip.js/zip.js'
import { dockerFiles, exampleData, pack, verifyHost } from '../src/views/config/components/portable.ts'

async function entries(blob) {
  const reader = new ZipReader(new BlobReader(blob))
  try {
    return Object.fromEntries((await reader.getEntries()).map(e => [e.filename, e.unixMode]))
  } finally {
    await reader.close()
  }
}

test('Docker keeps deployment files separate and excludes migration metadata', async () => {
  const data = await exampleData(['manifest.json', 'config.toml', 'plugins/E/config.toml'])
  const files = await entries(await pack(data, 'docker'))
  assert.deepEqual(Object.keys(files), ['compose.yaml', 'import.sh', 'import.bat', 'data/config.toml', 'data/plugins/E/config.toml'])
  assert.equal(files['import.sh'], 0o100755)
})

test('portable archives require the right launcher and retain executable permissions', async () => {
  const data = await exampleData(['config.toml'])
  const host = await exampleData(['ShiroBot'])
  await assert.rejects(verifyHost(host, 'sha256:bad'), /校验失败/)
  await assert.rejects(pack(data, 'win-arm64', host), /内容不符合/)
  const files = await entries(await pack(data, 'linux-x64', host))
  assert.equal(files.ShiroBot, 0o100755)
  assert.equal(files['config.toml'], 0o100600)
})

test('Windows launcher uses CRLF and the same container import as the shell launcher', () => {
  const { 'import.sh': sh, 'import.bat': bat } = dockerFiles()
  assert.ok(!bat.replaceAll('\r\n', '').includes('\n'))
  assert.ok(bat.includes('pushd "%~dp0"'))
  const command = sh.split('\n').find(line => line.startsWith('compose run '))
  assert.ok(bat.includes(command.slice('compose '.length).replaceAll("'", '"')))
  assert.ok(bat.includes('podman compose version'))
  assert.ok(bat.includes('podman-compose version'))
})
