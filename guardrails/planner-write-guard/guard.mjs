import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const windows = process.platform === 'win32'
const key = s => windows ? s.toLowerCase() : s
const allow = { decision: 'allow' }
const deny = reason => ({ decision: 'force_ask', reason })
function requireValid(ok, message) {
  if (!ok) throw new Error(message)
}
function object(value) {
  requireValid(value && typeof value === 'object' && !Array.isArray(value), 'Expected JSON object')
  return value
}
function phrase(s) {
  requireValid(typeof s === 'string' && s.trim() && !/[\x00-\x1f\x7f-\x9f]/.test(s), 'Invalid or missing path/string')
  return s
}

export function validatePath(s, win = windows, trustedRoot = false) {
  phrase(s)
  const p = win ? path.win32 : path.posix
  if (win) {
    requireValid(!/^[\\/]{2}[?.][\\/]|^[a-z]:(?![\\/])|^[\\/](?![\\/])/i.test(s), 'Invalid Windows root')
  }
  for (const part of (win ? s.replace(/^[a-z]:/i, '').split(/[\\/]/) : s.split('/'))) {
    if (trustedRoot && part === '..') continue
    requireValid(part !== '..', 'Parent traversal is forbidden')
    if (!win || part === '.') continue
    requireValid(!/[<>:"|?*]|[ .]$/.test(part) &&
      !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]|conin\$|conout\$) *(?:\.|$)/i.test(part),
    'Invalid Windows path segment: ' + part)
  }
  return p.normalize(s)
}
function resolve(base, s) {
  return path.resolve(base, validatePath(s))
}
function inside(root, target) {
  const r = path.relative(root, target)
  return !!r && r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r)
}
function child(base, s) {
  const result = resolve(base, s)
  requireValid(!path.isAbsolute(s) && inside(base, result), 'Expected relative child: ' + s)
  return result
}

const privateKeys = ['repoRoot', 'workspaceTmp', 'extraProtectedRoots']
const defaults = {
  protectedExternalDirs: [], extraProtectedRoots: [],
  frozenCheckDirs: ['logs', 'worktrees', 'drafts'],
  allowedWorkspaceSubdirs: ['handoffs', 'logs'], allowArtifactDir: true
}
// Trusted root settings can be relative to a nested config file.
function configuredRoot(base, value) {
  return path.resolve(base, validatePath(value, windows, true))
}
function config(raw, base = process.cwd()) {
  const c = { ...defaults, ...object(raw) }
  const lists = ['protectedExtensions', 'protectedBasenames', 'protectedRepoDirs',
    'protectedExternalDirs', 'extraProtectedRoots', 'frozenCheckDirs',
    'allowedRepoPatterns', 'allowedWorkspaceSubdirs']
  for (const k of Object.keys(c)) {
    requireValid([...lists, ...privateKeys, 'allowArtifactDir'].includes(k), 'Unknown field: ' + k)
  }
  for (const k of lists) {
    requireValid(Array.isArray(c[k]), 'Expected array: ' + k)
    c[k].forEach(phrase)
  }
  requireValid(typeof c.allowArtifactDir === 'boolean' && c.frozenCheckDirs.length, 'Invalid artifact flag or freeze list')
  requireValid(c.protectedExtensions.every(x => /^\.[^\\/]+$/.test(x)) &&
    c.protectedBasenames.every(x => !/[\\/]/.test(x)), 'Invalid extension or basename')
  c.repoRoot = configuredRoot(base, c.repoRoot)
  c.workspaceTmp = configuredRoot(base, c.workspaceTmp)
  for (const d of c.protectedRepoDirs) child(c.repoRoot, d)
  for (const d of [...c.allowedWorkspaceSubdirs, ...c.frozenCheckDirs]) child(c.workspaceTmp, d)
  for (const d of c.protectedExternalDirs) resolve(c.workspaceTmp, d)
  c.extraProtectedRoots = c.extraProtectedRoots.map(d => configuredRoot(base, d))
  for (const pattern of c.allowedRepoPatterns) {
    requireValid(!/^(\/|[a-z]:)|\\|(?:^|\/)\.\.?(?:\/|$)/i.test(pattern), 'Invalid repo pattern')
  }
  return c
}

function read(file) {
  return object(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''), (_, v) =>
    typeof v !== 'string' ? v : v.replace(/\$\{([^}]*)\}/g, (_, name) => {
      requireValid(/^[a-z_]\w*$/i.test(name) && !!process.env[name]?.trim(), 'Missing environment variable: ' + name)
      return process.env[name]
    })))
}
export function loadConfig(file = process.env.TRI_AGENT_GUARD_CONFIG, local) {
  requireValid(file, 'Missing --config or TRI_AGENT_GUARD_CONFIG')
  const base = path.dirname(path.resolve(phrase(file)))
  const { localConfig, ...rules } = read(file)
  if (localConfig !== undefined) phrase(localConfig)
  if (local !== undefined || localConfig !== undefined) {
    const source = path.resolve(local === undefined ? base : process.cwd(), phrase(local ?? localConfig))
    const overrides = read(source)
    for (const [k, value] of Object.entries(overrides)) {
      requireValid(privateKeys.includes(k), 'Forbidden local override: ' + k)
      const absolute = s => configuredRoot(path.dirname(source), s)
      rules[k] = k === 'extraProtectedRoots' ? value.map(absolute) : absolute(value)
    }
  }
  return config(rules, base)
}

// Match whole path segments. ** consumes zero or more complete segments.
function matches(pattern, relative) {
  const parts = key(relative).split(path.sep)
  if (/^\.[^/*]+$/.test(pattern)) return parts.at(-1).endsWith(key(pattern))
  let indices = new Set([0])
  for (const segment of key(pattern).split('/')) {
    if (segment === '**') {
      for (const i of indices) if (i < parts.length) indices.add(i + 1)
    } else {
      const re = new RegExp('^' + segment.split('*').map(x =>
        x.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join('.*') + '$')
      indices = new Set([...indices].filter(i => i < parts.length && re.test(parts[i])).map(i => i + 1))
    }
  }
  return indices.has(parts.length)
}

function inspect(target) {
  for (let p = target; ; p = path.dirname(p)) {
    const stat = fs.lstatSync(p, { throwIfNoEntry: false })
    if (stat) {
      requireValid(!stat.isSymbolicLink() && key(fs.realpathSync.native(p)) === key(p), 'Link or redirected path: ' + p)
      requireValid(p === target ? stat.isFile() && stat.nlink === 1 : stat.isDirectory(), 'Unsafe file or ancestor: ' + p)
    }
    if (p === path.dirname(p)) break
  }
}

export function decide(payload, rules, runtimeOptions = {}) {
  try {
    const c = config(rules)
    const cwd = runtimeOptions.cwd === undefined ? payload.cwd : runtimeOptions.cwd
    const base = cwd === undefined ? c.repoRoot : resolve(c.repoRoot, cwd)
    const target = resolve(base, payload.path)
    requireValid(!/[\\/]$|(?:^|[\\/])\.$/.test(payload.path), 'Expected file path')
    const name = path.basename(target)
    const roots = [...c.protectedRepoDirs.map(d => child(c.repoRoot, d)),
      ...c.protectedExternalDirs.map(d => resolve(c.workspaceTmp, d)), ...c.extraProtectedRoots]
    if (c.protectedExtensions.some(x => name.toLowerCase().endsWith(x.toLowerCase())) ||
        c.protectedBasenames.some(x => key(name) === key(x)) ||
        roots.some(d => key(d) === key(target) || inside(d, target))) return deny('Protected target: ' + target)
    inspect(target)
    const tasks = path.join(c.workspaceTmp, 'tasks')
    if (inside(tasks, target) && /\.yaml$/i.test(name)) {
      const id = name.slice(0, -5)
      requireValid(key(path.dirname(target)) === key(tasks) && /^[\w-]+(?:\.[\w-]+)*$/.test(id), 'Invalid task id')
      for (const dir of c.frozenCheckDirs) {
        if (fs.lstatSync(path.join(c.workspaceTmp, dir, id), { throwIfNoEntry: false })) {
          return deny('任务已冻结，请按协作协议 §5 签发新修订单（如 .v2.yaml），不要覆写原任务单')
        }
      }
      return allow
    }
    const artifact = payload.artifactDirectoryPath
    if (inside(c.repoRoot, target) && c.allowedRepoPatterns.some(p => matches(p, path.relative(c.repoRoot, target)))) return allow
    if (c.allowedWorkspaceSubdirs.some(d => inside(child(c.workspaceTmp, d), target))) return allow
    if (c.allowArtifactDir && artifact !== undefined && inside(resolve(base, artifact), target)) return allow
    return deny('Outside allowed paths: ' + target)
  } catch (error) {
    return deny(error.message)
  }
}

function patchPaths(patch) {
  requireValid(typeof patch === 'string', 'Missing patch')
  const lines = patch.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  requireValid(lines.shift() === '*** Begin Patch' && lines.pop() === '*** End Patch', 'Invalid patch envelope')
  const paths = []
  let kind, changed = false, movable = false, hunkChanged = false, eof = false
  function finish() {
    requireValid(!kind || changed, 'Missing patch changes')
  }
  for (const line of lines) {
    const header = /^\*\*\* (Update File|Add File|Delete File|Move to): (.+)$/.exec(line)
    if (header) {
      const [, op, file] = header
      requireValid(file === file.trim(), 'Ambiguous patch path')
      paths.push(phrase(file))
      if (op === 'Move to') {
        requireValid(movable, 'Unexpected Move to')
        movable = false
        changed = true
      } else {
        finish()
        kind = op
        movable = op === 'Update File'
        changed = op === 'Delete File'
        hunkChanged = eof = false
      }
      continue
    }
    movable = false
    if (line === '*** End of File') {
      requireValid(kind === 'Update File', 'End of File requires Update File')
      requireValid(!eof, 'Duplicate End of File')
      requireValid(hunkChanged, 'End of File requires a preceding hunk change')
      eof = true
      continue
    }
    requireValid(!eof, 'Unexpected body after End of File')
    requireValid(!/^\s*\*\*\*/.test(line), 'Malformed patch header')
    if (kind === 'Add File') requireValid(line.startsWith('+'), 'Invalid addition')
    else requireValid(kind === 'Update File' && /^[ +\-]|^@@(?: |$)/.test(line), 'Invalid patch body')
    if (/^@@(?: |$)/.test(line)) hunkChanged = false
    if (/^[+-]/.test(line)) changed = hunkChanged = true
  }
  finish()
  requireValid(paths.length, 'Empty patch')
  return paths
}

function first(args, aliases) {
  return args[aliases.find(k => Object.hasOwn(args, k))]
}
export function antigravity(event, rules) {
  const args = object(event.toolCall?.args)
  return decide({ ...event, path: first(args, ['Path', 'path', 'TargetFile', 'filePath']) }, rules)
}
export function codex(event, rules) {
  const input = event.tool_input
  let paths
  if (event.tool_name === 'apply_patch' && typeof input === 'string') paths = patchPaths(input)
  else {
    object(input)
    const fields = ['patch', 'input'].filter(k => Object.hasOwn(input, k))
    if (event.tool_name === 'apply_patch' || fields.length) {
      requireValid(fields.length === 1, 'Missing or ambiguous patch')
      paths = patchPaths(input[fields[0]])
    } else {
      paths = [first(input, ['Path', 'path', 'file_path', 'filePath', 'target_file'])]
    }
  }
  for (const path of paths) {
    const result = decide({ ...event, path }, rules)
    if (result.decision !== 'allow') return result
  }
  return allow
}

function main(args) {
  let protocol = args.some((arg, i) => arg === '--protocol=codex' || (arg === '--protocol' && args[i + 1] === 'codex')) ? 'codex' : 'antigravity'
  let result
  try {
    const options = Object.fromEntries(['protocol', 'config', 'local-config'].map(k => [k, { type: 'string' }]))
    const { values } = parseArgs({ args, options })
    requireValid(['antigravity', 'codex'].includes(values.protocol ?? 'antigravity'), 'Unknown protocol')
    protocol = values.protocol ?? 'antigravity'
    const rules = loadConfig(values.config, values['local-config'])
    const event = object(JSON.parse(fs.readFileSync(0, 'utf8')))
    result = (protocol === 'codex' ? codex : antigravity)(event, rules)
  } catch (error) {
    result = deny(error.message)
  }
  if (protocol === 'antigravity') console.log(JSON.stringify(result))
  else if (result.decision !== 'allow') {
    console.error(result.reason)
    process.exitCode = 2
  }
}
if (process.argv[1] && key(path.resolve(process.argv[1])) === key(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2))
}
