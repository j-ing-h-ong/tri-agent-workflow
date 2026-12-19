import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'
import { matcher, checkedPath } from './lib.mjs'
import { main } from './cli.mjs'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))
const example = new URL('./preflight.config.example.json', import.meta.url)
const sandbox = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'preflight-'))
after(() => fs.rmSync(sandbox, { recursive: true, force: true, maxRetries: 4 }))

function fixture(directory = 'repo') {
  const tmp = fs.mkdtempSync(path.join(sandbox, 'case-'))
  const repo = path.join(tmp, directory)
  const workspace = path.join(tmp, 'out')
  fs.mkdirSync(repo)
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
  function write(file, content = 'text\n') {
    const target = path.join(repo, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  function commit() {
    git('add', '-A')
    git('commit', '-qm', 'fixture')
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'core.autocrlf', 'false')
  write('old')
  const base = commit()
  function call(exit, ...args) {
    const proc = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd: repo, encoding: 'utf8' })
    assert.equal(proc.status, exit, proc.stdout + proc.stderr)
    const data = JSON.parse(proc.stdout)
    assert.equal(data.exitCode, exit)
    assert.equal(data.status, ['ok', 'error', 'violation'][exit])
    return data
  }
  const pre = (exit, ...args) => call(exit, 'preflight', '--task-id', 't.v2', '--base-commit', base,
    '--workspace-tmp', workspace, ...args)
  return { repo, workspace, git, write, commit, base, call, pre }
}

test('patterns and portable example', () => {
  assert(matcher('docs/**/?.md')('docs/中.md'))
  assert(matcher('docs/**/?.md')('docs/a/b/c.md'))
  assert(!matcher('docs/*.md')('docs/a/c.md'))
  assert(!matcher('docs/')('docs2/a'))
  assert.equal(matcher('docs')('DOCS/a'), process.platform === 'win32')
  assert.throws(() => matcher('../x'))
  const text = fs.readFileSync(example, 'utf8').replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16))
  assert.doesNotMatch(text, /[a-z]:[\\/]|"\/|\\u9ed8|\\u53f8\\u56fe|\\u58a8\\u75d5/i)
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['baseBranch', 'forbiddenPaths', 'protectedPatterns', 'repoRoot', 'workspaceTmp'])
})

test('read-only, drift, config replacement, repeated options, Chinese paths', () => {
  const { workspace, pre, write, commit } = fixture()
  pre(0)
  write('文档/说明.md')
  commit()
  pre(0, '--write-scope', 'src/')
  for (const flag of ['--write-scope', '--protected', '--stage-doc']) {
    const args = flag === '--stage-doc' ? [] : [flag, 'other']
    const result = pre(2, ...args, flag, '文档/说明.md', '--init-log-dir')
    assert.deepEqual(result.conflicts, ['文档/说明.md'])
  }
  write('config.json', JSON.stringify({ baseBranch: 'missing', protectedPatterns: ['文档/'] }))
  const args = ['--config', 'config.json', '--base-branch', 'main']
  pre(2, ...args)
  assert.deepEqual(pre(0, ...args, '--protected', 'safe', '--depends-on', 'a', '--depends-on', 'b').dependsOn, ['a', 'b'])
  assert(!fs.existsSync(workspace))
})

test('invalid input, missing commit and non-ancestor', () => {
  const { call, write, git, commit, base } = fixture()
  for (const id of ['.', '..', 'a/b', 'a:b']) call(1, 'preflight', '--task-id', id, '--base-commit', base)
  call(1, 'hygiene', '--unknown')
  call(1, 'hygiene', '--config', 'missing')
  for (const content of ['{', 'null', '{"forbiddenPaths":"x"}', '{"createWorktree":true}']) {
    write('bad', content)
    call(1, 'hygiene', '--config', 'bad')
  }
  git('switch', '-qc', 'side')
  for (const ref of ['missing', commit()]) call(1, 'preflight', '--task-id', 't', '--base-commit', ref)
})

test('workspace parent cannot place logs inside the repository', () => {
  const { call, repo, base } = fixture('logs')
  call(1, 'preflight', '--task-id', 't', '--base-commit', base, '--workspace-tmp', path.dirname(repo), '--init-log-dir')
  assert(!fs.existsSync(path.join(repo, 't')))
})

test('external create and reuse gates', () => {
  const { pre, call, base, repo, workspace, write, commit } = fixture()
  const create = ['--create-worktree', '--work-branch', 'task/t']
  const reuse = [...create, '--mode', 'reuse']
  pre(1, ...reuse)
  pre(1, '--create-worktree')
  call(1, 'preflight', '--task-id', 't', '--base-commit', base, '--workspace-tmp', repo, ...create)
  const { worktree, logDir } = pre(0, ...create, '--init-log-dir')
  assert(fs.statSync(logDir).isDirectory())
  assert.equal(worktree, path.join(workspace, 'worktrees', 't.v2'))
  pre(1, ...create)
  pre(0, ...reuse)
  pre(1, '--create-worktree', '--work-branch', 'wrong', '--mode', 'reuse')
  write('later')
  call(1, 'preflight', '--task-id', 't.v2', '--base-commit', commit(), '--workspace-tmp', workspace, ...reuse)
  fs.writeFileSync(path.join(worktree, 'dirty'), 'x')
  pre(1, ...reuse)
  assert.equal(call(0, 'hygiene', '--worktree', worktree).changes.untracked[0], 'dirty')
})

test('reject redirected workspace and linked config', t => {
  const { repo, workspace, pre } = fixture()
  const file = path.join(repo, 'old')
  try {
    fs.symlinkSync(repo, workspace, process.platform === 'win32' ? 'junction' : 'dir')
    pre(1, '--init-log-dir')
    assert(!fs.existsSync(path.join(repo, 'logs')))
    fs.linkSync(file, path.join(repo, 'link'))
    assert.throws(() => checkedPath(file, true), /Unsafe path type/)
  } catch (error) {
    if (error.code !== 'EPERM') throw error
    t.diagnostic('Link creation denied. Simulating link metadata via lstat.')
    const original = fs.lstatSync
    t.mock.method(fs, 'lstatSync', (name, options) => {
      if (name === workspace) return { isSymbolicLink: () => true }
      const stat = original(name, options)
      if (name === file) stat.nlink = 2
      return stat
    })
    assert.throws(() => checkedPath(workspace), /Unsafe path alias/)
    assert.throws(() => checkedPath(file, true), /Unsafe path type/)
  }
})
test('four sources, tracked prohibition, clean delivery and diff checks', () => {
  const { git, write, commit, call, base, repo } = fixture()
  write('目录/提交')
  commit()
  const args = ['hygiene', '--base-commit', base, '--write-scope', '目录/**']
  call(0, ...args)
  write('目录/暂存', 'x  \n')
  git('add', '.')
  write('目录/提交', '<<<<<<< HEAD\n')
  write('目录/新增')
  const index = () => fs.readFileSync(path.join(repo, '.git/index'))
  const before = index()
  const { violations } = call(2, 'hygiene', '--base-commit', base, '--write-scope', 'src/',
    '--forbidden', 'old', '--forbidden', '目录/')
  assert.deepEqual(index(), before)
  for (const source of ['committed', 'staged', 'unstaged', 'untracked']) {
    for (const reason of ['out_of_write_scope', 'forbidden_path']) {
      assert(violations.some(v => v.source === source && v.reason === reason))
    }
  }
  assert(violations.some(v => v.source === 'tracked' && v.file === 'old'))
  assert.deepEqual(violations.filter(v => v.reason === 'diff_check').map(v => v.source), ['staged', 'unstaged'])
  assert.equal(main(['hygiene', '--repo-root', repo, '--config', fileURLToPath(example)]).exitCode, 2)
})
