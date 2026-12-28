import test from 'node:test'
import assert from 'node:assert/strict'
import { selection } from '../src/views/config/components/migrationFiles.ts'

for (const scope of ['plugins', 'adapters']) {
  test(`${scope} inventories are invisible and travel only with complete folders`, () => {
    const paths = ['A/main.dll', 'A/data/settings.json', 'A/.shirobot-package-files', 'B/config.toml', 'B/.shirobot-package-files']
      .map(name => scope + '/' + name)
    const files = paths.map(path => ({ path, bytes: 1 }))
    const all = selection(files, {})
    assert.equal(all.selected, undefined)
    assert.equal(all.count, 3)
    assert.equal(all.bytes, 5)
    assert.deepEqual(all[scope].files.map(f => f.path), [paths[0], paths[1], paths[3]])
    assert.deepEqual(selection(files, { [scope]: paths.slice(0, 2) }).selected, paths.slice(0, 3))
    assert.deepEqual(selection(files, { [scope]: [paths[1]] }).selected, [paths[1]])
    assert.deepEqual(selection(files, { [scope]: [] }).selected, [])
  })
}
