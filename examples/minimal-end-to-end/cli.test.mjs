import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'note test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dst = join(root, 'output')
  const run = (...flags) => spawnSync(process.execPath, ['cli.mjs', 'export', ...flags, 'notes', dst],
    { cwd: new URL('.', import.meta.url), encoding: 'utf8' })
  return { run, dst }
}

test('preview lists relative names in order without creating output', t => {
  const { run, dst } = setup(t)
  const result = run('--dry-run')
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(result.stdout.trim().split(/\r?\n/), ['dry-run', '01.md', '02.md'])
  assert.equal(existsSync(dst), false)
})

test('export preserves bytes', t => {
  const { run, dst } = setup(t)
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(readdirSync(dst).sort(), ['01.md', '02.md'])
  for (const name of readdirSync(dst)) {
    assert.deepEqual(readFileSync(join(dst, name)), readFileSync(new URL('./notes/' + name, import.meta.url)))
  }
})

test('preview leaves existing output alone and export refuses collisions', t => {
  const { run, dst } = setup(t)
  assert.equal(run().status, 0)
  const first = join(dst, '01.md')
  rmSync(join(dst, '02.md'))
  writeFileSync(first, 'keep')
  assert.equal(run('--dry-run').status, 0)
  assert.deepEqual(readdirSync(dst), ['01.md'])
  assert.equal(readFileSync(first, 'utf8'), 'keep')
  const retry = run()
  assert.equal(retry.status, 1)
  assert.match(retry.stderr, /EEXIST/)
  assert.equal(readFileSync(first, 'utf8'), 'keep')
})
