import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const windows = process.platform === 'win32'
const fold = s => windows ? s.toLowerCase() : s

function requireValid(condition, message) {
  if (!condition) throw new Error(message)
}

export function validateString(s) {
  requireValid(typeof s === 'string' && s.trim() && !/[\x00-\x1f\x7f]/.test(s), 'Invalid or missing value')
  return s
}

function segment(s) {
  if (windows) requireValid(!/[<>:"|?*]|[. ]$|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s), 'Invalid Windows path')
}

function identifier(id) {
  requireValid(/^[A-Za-z0-9._-]+$/.test(validateString(id)) && !['.', '..'].includes(id), 'Invalid task identifier')
  segment(id)
}

// Inspect each existing component, including dangling links.
export function checkedPath(input, file = false) {
  validateString(input)
  if (windows) requireValid(!/^(?:[a-z]:(?![\\/])|[\\/]{2}[?.][\\/])/i.test(input), 'Invalid drive or device')
  const full = path.resolve(input)
  let current = path.parse(full).root
  for (const part of full.slice(current.length).split(path.sep).filter(Boolean)) {
    segment(part)
    current = path.join(current, part)
    const stat = fs.lstatSync(current, { throwIfNoEntry: false })
    if (!stat) continue
    requireValid(!stat.isSymbolicLink() && !path.relative(current, fs.realpathSync.native(current)), 'Unsafe path alias')
    requireValid(file && current === full ? stat.isFile() && stat.nlink === 1 : stat.isDirectory(), 'Unsafe path type')
  }
  return full
}

// Match whole path segments. ** consumes zero or more directories.
export function matcher(pattern) {
  const parts = fold(validateString(pattern)).replaceAll('\\', '/').replace(/\/$/, '').split('/')
  const prefix = !/[*?]/.test(pattern) || /[\\/]$/.test(pattern)
  const rules = parts.map(part => {
    requireValid(part && part !== '.' && part !== '..' && !part.includes(':'), 'Invalid repository pattern')
    segment(part.replace(/[*?]/g, 'x'))
    if (part === '**') return null
    return new RegExp('^' + part.replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replaceAll('?', '.') + '$', 'su')
  })
  return name => {
    const names = fold(name).split('/')
    let positions = new Set([0])
    for (const rule of rules) {
      const next = new Set()
      for (const i of positions) {
        if (!rule) {
          for (let j = i; j <= names.length; j++) next.add(j)
          break // positions are ordered, so the first range includes all others
        }
        if (i < names.length && rule.test(names[i])) next.add(i + 1)
      }
      positions = next
    }
    return prefix ? positions.size > 0 : positions.has(names.length)
  }
}

function repository(input) {
  const root = checkedPath(input)
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' }
  for (const key of Object.keys(env)) {
    if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES)$/i.test(key)) delete env[key]
  }
  function git(...args) {
    const result = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
      cwd: root, env, windowsHide: true, maxBuffer: 64 * 1024 * 1024
    })
    if (result.error) throw result.error
    const output = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(result.stdout)
    if (args.includes('--check') && result.status === 2 && output) return output
    requireValid(result.status === 0, result.stderr.toString().trim() || 'Git failed: ' + args.join(' '))
    return output
  }
  const resolve = ref => git('rev-parse', '--verify', '--end-of-options', validateString(ref) + '^{commit}').trim()
  const common = () => fs.realpathSync.native(path.resolve(root, git('rev-parse', '--git-common-dir').trimEnd()))
  requireValid(!path.relative(root, git('rev-parse', '--show-toplevel').trimEnd()), 'Expected repository root')
  return { root, git, resolve, common }
}

const names = output => output.split('\0').filter(Boolean)
const diff = (git, ...args) => names(git('diff', '--no-ext-diff', '--no-renames', '--name-only', '-z', ...args, '--'))
const matches = (rules, file) => rules.some(test => test(file))

function preflight(repo, o, scope) {
  const { git, resolve, root } = repo
  identifier(o.taskId)
  const rules = [...scope, ...o.protectedPatterns.map(matcher)]
  if (o.stageDoc !== undefined) rules.push(matcher(o.stageDoc))
  const base = resolve(o.baseCommit)
  git('check-ref-format', 'refs/heads/' + o.baseBranch)
  requireValid(!o.baseBranch.startsWith('-'), 'Invalid base branch')
  const tip = resolve('refs/heads/' + o.baseBranch)
  git('merge-base', '--is-ancestor', base, tip)
  const changed = diff(git, base, tip)
  const conflicts = changed.filter(file => matches(rules, file))
  const result = { base, tip, changed, conflicts, dependsOn: o.dependsOn }
  if (o.createWorktree) {
    requireValid(['create', 'reuse'].includes(o.mode), 'Invalid mode')
    const branch = validateString(o.workBranch)
    requireValid(!branch.startsWith('-') && branch !== 'HEAD', 'Invalid work branch')
    git('check-ref-format', 'refs/heads/' + branch)
  }
  if (o.createWorktree || o.initLogDir) {
    const temp = checkedPath(o.workspaceTmp)
    function external(target) {
      const rel = path.relative(root, target)
      requireValid(path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep), 'Expected external workspace')
      return target
    }
    external(temp)
    if (o.initLogDir) result.logDir = external(checkedPath(path.join(temp, 'logs', o.taskId)))
    if (o.createWorktree) result.worktree = external(checkedPath(path.join(temp, 'worktrees', o.taskId)))
  }
  if (conflicts.length) return result
  if (o.createWorktree) {
    const target = result.worktree
    if (o.mode === 'create') {
      requireValid(!fs.existsSync(target), 'Worktree already exists')
      git('worktree', 'add', '-b', o.workBranch, target, base)
    } else {
      const work = repository(target)
      requireValid(!path.relative(repo.common(), work.common()), 'Unrelated worktree')
      requireValid(!work.git('status', '--porcelain', '--untracked-files=all'), 'Dirty worktree')
      requireValid(work.git('symbolic-ref', 'HEAD').trim() === 'refs/heads/' + o.workBranch, 'Wrong branch')
      work.git('merge-base', '--is-ancestor', base, 'HEAD')
    }
  }
  if (o.initLogDir) fs.mkdirSync(result.logDir, { recursive: true })
  return result
}

function hygiene({ git, resolve }, o, scope) {
  const forbidden = o.forbiddenPaths.map(matcher)
  const violations = []
  const changes = {
    committed: o.baseCommit ? diff(git, resolve(o.baseCommit), 'HEAD') : [],
    staged: diff(git, '--cached'),
    unstaged: diff(git),
    untracked: names(git('ls-files', '--others', '--exclude-standard', '-z'))
  }
  const seen = new Set()
  for (const [source, files] of Object.entries(changes)) {
    for (const file of new Set(files)) {
      seen.add(file)
      if (scope.length && !matches(scope, file)) violations.push({ source, file, reason: 'out_of_write_scope' })
      if (matches(forbidden, file)) violations.push({ source, file, reason: 'forbidden_path' })
    }
  }
  for (const file of new Set(names(git('ls-files', '-z')))) {
    if (!seen.has(file) && matches(forbidden, file)) violations.push({ source: 'tracked', file, reason: 'forbidden_path' })
  }
  for (const source of ['staged', 'unstaged']) {
    const detail = git('diff', '--check', ...(source === 'staged' ? ['--cached'] : []))
    if (detail) violations.push({ source, reason: 'diff_check', detail })
  }
  return { changes, violations }
}

export function run(command, options) {
  const o = { repoRoot: '.', baseBranch: 'main', mode: 'create', writeScope: [],
    dependsOn: [], protectedPatterns: [], forbiddenPaths: [], ...options }
  for (const id of o.dependsOn) identifier(id)
  const scope = o.writeScope.map(matcher)
  requireValid(['preflight', 'hygiene'].includes(command), 'Expected preflight or hygiene')
  const repo = repository(o.worktree ?? o.repoRoot)
  const data = command === 'preflight' ? preflight(repo, o, scope) : hygiene(repo, o, scope)
  const failed = (data.conflicts ?? data.violations).length > 0
  return { status: failed ? 'violation' : 'ok', exitCode: failed ? 2 : 0, ...data }
}
