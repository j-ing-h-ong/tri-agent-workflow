import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { decide, validatePath, loadConfig } from './guard.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-')))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const at = (...parts) => path.join(tmp, ...parts)
const repo = at('repo')
const ws = at('ws')
for (const d of ['repo/docs', 'ws/tasks', 'art']) fs.mkdirSync(at(d), { recursive: true })
const rules = {
  repoRoot: repo, workspaceTmp: ws, protectedExtensions: ['.js'],
  protectedBasenames: ['LOCK.md'], protectedRepoDirs: ['docs/private'],
  protectedExternalDirs: ['secret', at('art/private')],
  allowedRepoPatterns: ['docs/**/*.md', 'note.txt', '.rst']
}
function save(name, value) {
  fs.writeFileSync(at(name), typeof value === 'string' ? value : JSON.stringify(value))
  return at(name)
}
const file = save('rules.json', rules)
const bad = save('broken', '{')
function check(target, ok, event = {}, c = rules) {
  const r = decide({ path: target, ...event }, c)
  assert.equal(r.decision, ok ? 'allow' : 'force_ask', target + ' ' + r.reason)
  if (!ok) assert.ok(r.reason)
  return r.reason
}
test('allow rules, cwd, case and boundaries', () => {
  for (const x of ['docs/a.md', 'docs/a/b.md', 'note.txt', 'other/x.rst', at('ws/logs/x'), at('ws/handoffs/y')]) check(x, true)
  for (const x of ['docs2/a.md', 'docs/x.txt', '../repo/docs/a.md', at('ws/logs2/a'), 'docs/a\n.md', '', null]) check(x, false)
  check('a.md', true, { cwd: at('repo/docs') })
  check('DOCS/a.md', process.platform === 'win32')
})
test('protected targets outrank artifacts and allow rules', () => {
  const event = { artifactDirectoryPath: tmp }
  for (const x of ['docs/a.JS', 'docs/.js', 'docs/LOCK.md', 'docs/private/a.md', at('ws/secret/x'), at('art/private/x')]) check(x, false, event)
  for (const x of ['docs/a.js.md', 'docs/LOCK2.md', 'docs/private2/a.md', at('ws/secret2/x'), at('art/private2/x')]) check(x, true, event)
  const art = { artifactDirectoryPath: at('art') }
  check(at('art/a'), true, art)
  check(at('art2/a'), false, art)
  check(at('art/a'), false, art, { ...rules, allowArtifactDir: false })
})
test('platform syntax', () => {
  for (const x of ['CON.txt', 'aux', 'd/Nul', 'COM1', 'lpt9.md', 'a:b', 'a.md:stream', 'x.', 'x /a', 'a?', '\\\\?\\C:\\x', '\\\\.\\disk']) {
    assert.throws(() => validatePath(x, true), undefined, x)
  }
  for (const x of ['COM10', 'aux2', 'C:\\docs\\file.md']) validatePath(x, true)
  validatePath('x:y', false)
  for (const x of ['x\0', 'x\t', '../x']) assert.throws(() => validatePath(x, false))
})
test('ordinary files, ancestors and hard links', () => {
  const original = save('repo/docs/file.md', 'unchanged')
  check(original, true)
  check(original + '/a.md', false)
  fs.mkdirSync(at('repo/docs/folder.md'))
  check('docs/folder.md', false)
  try {
    fs.linkSync(original, at('alias'))
  } catch (error) {
    if (process.platform !== 'win32' || error.code !== 'EPERM') throw error
    // Restricted Windows hosts may forbid link creation. Only stat an existing hard link.
    const existing = path.join(process.env.SystemRoot, 'System32', 'cmd.exe')
    assert.ok(fs.lstatSync(existing).nlink > 1)
    assert.match(check(existing, false, { artifactDirectoryPath: path.dirname(existing) }), /Unsafe file/)
    return
  }
  check(original, false)
})
test('junction or symlink', t => {
  const link = at('repo/docs/link')
  try {
    fs.symlinkSync(at('art'), link, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    if (process.platform !== 'win32' || error.code !== 'EPERM') throw error
    t.diagnostic('Junction creation denied, exercising a simulated link ancestor')
    fs.mkdirSync(link)
    const lstat = fs.lstatSync
    t.mock.method(fs, 'lstatSync', (p, options) => {
      const stat = lstat(p, options)
      if (p === link) stat.isSymbolicLink = () => true
      return stat
    })
  }
  assert.equal(check('docs/link/new.md', false), 'Link or redirected path: ' + link)
  check('docs/link2/new.md', true)
})

test('redirected realpath without a symbolic link', t => {
  const alias = at('repo/docs/redirect')
  fs.mkdirSync(alias)
  check('docs/redirect/new.md', true)
  const native = fs.realpathSync.native
  t.mock.method(fs.realpathSync, 'native', p => p === alias ? at('art') : native(p))
  assert.equal(check('docs/redirect/new.md', false), 'Link or redirected path: ' + alias)
  check('docs/new.md', true)
})
for (const d of ['logs', 'worktrees', 'drafts']) test('version freeze in ' + d, () => {
  const id = 't-' + d
  const task = v => at('ws/tasks', id + v + '.yaml')
  check(task(''), true)
  fs.mkdirSync(at('ws', d, id), { recursive: true })
  assert.match(check(task(''), false, { artifactDirectoryPath: ws }), /§5.*\.v2/)
  check(task('.v2'), true)
  fs.mkdirSync(at('ws', d, id + '.v2'))
  check(task('.v2'), false)
  check(task('.v20'), true)
  check(task(' invalid'), false)
})
const ag = args => ({ toolCall: { args } })
function cli(data, blocked, codex = false, args = ['--config', file], env = {}, protocolArgs = codex ? ['--protocol', 'codex'] : []) {
  const r = spawnSync(process.execPath, [path.join(dir, 'guard.mjs'), ...args, ...protocolArgs],
    { encoding: 'utf8', input: typeof data === 'string' ? data : JSON.stringify(data),
      env: { ...process.env, TRI_AGENT_GUARD_CONFIG: '', ...env } })
  assert.equal(r.status, codex && blocked ? 2 : 0, String(r.error ?? r.stderr) + r.stdout + JSON.stringify(data))
  if (codex) {
    assert.equal(r.stdout, '')
    assert.equal(Boolean(r.stderr.trim()), blocked)
    return r.stderr
  } else {
    assert.equal(r.stderr, '')
    assert.equal(r.stdout.trim().split('\n').length, 1)
    const result = JSON.parse(r.stdout)
    assert.equal(result.decision, blocked ? 'force_ask' : 'allow', r.stdout)
    if (blocked) assert.ok(result.reason)
  }
}
test('config precedence, local paths and environment', () => {
  const local = save('local.json', { workspaceTmp: 'ws', extraProtectedRoots: ['repo/docs'] })
  const shared = save('shared.json', { ...rules, repoRoot: '$' + '{GUARD_TEST_ROOT}', localConfig: 'local.json' })
  const data = ag({ Path: 'docs/a.md' })
  const env = { TRI_AGENT_GUARD_CONFIG: shared, GUARD_TEST_ROOT: 'repo' }
  cli(data, true, false, [], env)
  cli(data, false, false, ['--config', file], env)
  cli(data, false, false, ['--config', shared, '--local-config', save('other.json', { workspaceTmp: ws })], env)
  assert.equal(loadConfig(file, local).workspaceTmp, ws)
  assert.throws(() => loadConfig(file, save('illegal.json', { protectedExtensions: [] })))
  cli(data, true, false, ['--config', shared], { GUARD_TEST_ROOT: '' })
  cli(data, true, false, ['--config', file, '--local-config', bad])
})
test('invalid CLI inputs fail closed', () => {
  for (const codex of [false, true]) {
    const data = { ...ag({ path: 'note.txt' }), tool_input: { path: 'note.txt' } }
    for (const f of ['', at('missing'), bad, save('schema.json', { ...rules, protectedRepoDirs: null })]) {
      cli(data, true, codex, f ? ['--config', f] : [])
    }
    for (const x of ['{', {}, ag({ path: '' })]) cli(x, true, codex)
  }
})
test('Antigravity aliases and priority', () => {
  for (const k of ['Path', 'path', 'TargetFile', 'filePath']) cli(ag({ [k]: 'note.txt' }), false)
  cli(ag({ Path: 'bad.js', path: 'note.txt' }), true)
})
test('Codex paths and atomic patch decisions', () => {
  for (const k of ['Path', 'path', 'file_path', 'filePath', 'target_file']) cli({ tool_input: { [k]: 'note.txt' } }, false, true)
  cli({ tool_input: { path: 'bad.js' } }, true, true)
  const patch = ['*** Begin Patch', '*** Update File: docs/a.md', '*** Move to: docs/b.md', '@@', '-x', '+y',
    '*** Add File: note.txt', '+z', '*** Delete File: docs/c.md', '*** End Patch'].join('\n')
  cli({ tool_name: 'apply_patch', tool_input: { patch } }, false, true)
  cli({ tool_input: { input: patch } }, false, true)
  for (const x of ['', '*** Begin Patch\n*** End Patch', patch.slice(1), patch.replace('Add File', 'Bad'),
    ...['docs/a.md', 'docs/b.md', 'note.txt', 'docs/c.md'].map(f => patch.replace(f, 'bad.js'))]) {
    cli({ tool_name: 'apply_patch', tool_input: { patch: x, path: 'note.txt' } }, true, true)
  }
})
test('Codex End of File is valid only after a change and at the end of an update', () => {
  const run = (body, blocked) => cli({ tool_name: 'apply_patch', tool_input: {
    patch: ['*** Begin Patch', ...body, '*** End Patch'].join('\n')
  } }, blocked, true)
  const update = '*** Update File: docs/a.md'
  const eof = '*** End of File'
  run([update, '@@', '-x', '+y', eof], false)
  run([update, '@@', '+x', eof, '*** Update File: docs/b.md', '@@', '-y', eof], false)
  run([update, '*** Move to: docs/b.md', '@@', '+x', eof, '*** Add File: note.txt', '+z'], false)
  for (const [body, reason] of [
    [[update, eof, '+x'], /End of File.*change/],
    [[update, '*** Move to: docs/b.md', eof], /End of File.*change/],
    [[update, '@@', eof, '+x'], /End of File.*change/],
    [[update, '+x', '@@', eof], /End of File.*change/],
    [[update, '+x', eof, '+y'], /after End of File/],
    [[update, '+x', eof, '-y'], /after End of File/],
    [[update, '+x', eof, '@@'], /after End of File/],
    [[update, '+x', eof, ' context'], /after End of File/],
    [[update, '+x', eof, eof], /Duplicate End of File/],
    [['*** Add File: note.txt', '+x', eof], /End of File.*Update File/],
    [['*** Delete File: docs/a.md', eof], /End of File.*Update File/]
  ]) assert.match(run(body, true), reason, body.join('\n'))
})
test('portable examples', () => {
  for (const f of ['guard.config', 'hooks.antigravity', 'hooks.codex']) {
    const s = fs.readFileSync(path.join(dir, f + '.example.json'), 'utf8')
    assert.ok(JSON.parse(s))
    assert.doesNotMatch(s, /[a-z]:[\\/]|"\/|[^\x00-\x7f]/i)
  }
})

test('CLI error protocol is selected only by explicit protocol arguments', () => {
  const event = ag({ path: 'note.txt' })
  for (const args of [['--config', 'codex'], ['--config', 'codex', '--unknown'],
    ['--local-config', 'codex', '--unknown'], ['--protocol', 'invalid']]) {
    cli(event, true, false, args)
  }
  for (const protocolArgs of [['--protocol', 'codex'], ['--protocol=codex']]) {
    cli(event, true, true, ['--config', at('missing')], {}, protocolArgs)
    cli(event, true, true, ['--unknown'], {}, protocolArgs)
  }
})

test('Antigravity example runs from .agents and fails closed', () => {
  const example = JSON.parse(fs.readFileSync(path.join(dir, 'hooks.antigravity.example.json'), 'utf8'))
  assert.deepEqual(Object.keys(example), ['planner-write-guard'])
  const [entry] = example['planner-write-guard'].PreToolUse
  for (const tool of ['write_file', 'edit_file']) assert.ok(entry.matcher.split('|').includes(tool))
  const [hook] = entry.hooks
  assert.equal(hook.type, 'command')
  assert.equal(hook.timeout, 10)
  const [node, ...args] = hook.command.split(' ')
  assert.equal(node, 'node')
  assert.deepEqual(args, ['../guardrails/planner-write-guard/guard.mjs', '--protocol', 'antigravity',
    '--config', '../guardrails/planner-write-guard/guard.config.json'])

  const hookDir = at('repo/guardrails/planner-write-guard')
  const cwd = at('repo/.agents')
  fs.mkdirSync(hookDir, { recursive: true })
  fs.mkdirSync(cwd)
  fs.copyFileSync(path.join(dir, 'guard.mjs'), path.join(hookDir, 'guard.mjs'))
  function run(event, decision) {
    const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', input: JSON.stringify(event),
      env: { ...process.env, TRI_AGENT_GUARD_CONFIG: '' }, timeout: hook.timeout * 1000 })
    assert.equal(result.status, 0, String(result.error ?? result.stderr))
    assert.equal(result.stderr, '')
    assert.equal(result.stdout.trim().split('\n').length, 1)
    const payload = JSON.parse(result.stdout)
    assert.equal(payload.decision, decision)
    return payload.reason
  }
  assert.match(run(ag({ path: 'docs/a.md' }), 'force_ask'), /ENOENT/)
  save('repo/guardrails/planner-write-guard/guard.config.json', rules)
  assert.match(run(ag({ path: 'docs/a.js' }), 'force_ask'), /Protected target/)
  run(ag({ path: 'docs/a.md' }), 'allow')
})
