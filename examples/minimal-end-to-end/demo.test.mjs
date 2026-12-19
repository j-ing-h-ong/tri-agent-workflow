import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

test('isolated Git flags only the extra document, recovers and cleans up', () => {
  const result = spawnSync(process.execPath, ['demo.mjs'], {
    cwd: new URL('.', import.meta.url), encoding: 'utf8'
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /hygiene 2 USAGE\.md\r?\nhygiene 0/)
  assert.equal(existsSync(result.stdout.split(/\r?\n/)[0]), false)
})
