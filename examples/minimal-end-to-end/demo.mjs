import { cpSync, realpathSync, mkdtempSync, rmSync, writeFileSync, readFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import assert from 'node:assert/strict'

const guard = fileURLToPath(new URL('../../guardrails/git-preflight/cli.mjs', import.meta.url))
const root = mkdtempSync(join(realpathSync.native(tmpdir()), 'note-export-'))
const repo = join(root, 'project')
const env = { ...process.env }
for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key]

function call(program, args, expected = 0) {
  const result = spawnSync(program, args, { cwd: repo, env, encoding: 'utf8' })
  if (result.error) throw result.error
  assert.equal(result.status, expected, result.stderr + result.stdout)
  return result.stdout.trim()
}
const git = (...args) => call('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid',
  '-c', 'commit.gpgSign=false', '-c', 'core.hooksPath=' + join(root, 'no-hooks'), ...args])
const node = (...args) => call(process.execPath, args)
function check(expected) {
  const result = JSON.parse(call(process.execPath, [guard, 'hygiene', '--base-commit', 'HEAD',
    '--write-scope', 'cli.mjs', '--write-scope', 'cli.test.mjs', '--json'], expected))
  const files = result.violations.map(v => v.file)
  assert.deepEqual(files, expected ? ['USAGE.md'] : [])
  console.log('hygiene', expected, ...files)
}

console.log(root)
try {
  for (const path of ['cli.mjs', 'cli.test.mjs', 'notes', 'docs', 'USAGE.md', 'AGENTS.md', 'tasks', 'logs']) {
    cpSync(new URL(path, import.meta.url), join(repo, path), { recursive: true })
  }
  git('init', '-q', '-b', 'stage/s1-dry-run')
  git('add', '-f', '.')
  git('commit', '-qm', 'Example snapshot')
  const dst = join(root, 'out')
  console.log(node('cli.mjs', 'export', '--dry-run', 'notes', dst))
  console.log(node('cli.mjs', 'export', 'notes', dst))
  console.log(node('--test', 'cli.test.mjs'))

  const usage = join(repo, 'USAGE.md')
  appendFileSync(usage, 'Outside scope\n')
  check(2)
  git('restore', 'USAGE.md')
  check(0)

  if (process.argv.includes('--review')) {
    const original = readFileSync(usage, 'utf8')
    const input = createInterface({ input: process.stdin, output: process.stdout })
    try {
      for (const text of [original.replace('支持预览', '不支持预览'), original]) {
        writeFileSync(usage, text)
        git('commit', '-qm', 'Update usage for review', '--', 'USAGE.md')
        console.log(repo, git('rev-parse', 'HEAD'))
        console.log(node('--test', 'cli.test.mjs'))
        check(0)
        await input.question('完成本轮只读复核并保存外部报告后，按回车继续。')
      }
    } finally {
      input.close()
    }
  }
  assert.equal(git('status', '--porcelain'), '')
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 3 })
}
