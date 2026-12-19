import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const defaults = {
  scanDirs: [], scanFiles: [], ignoreDirs: [], ignoreLinkFiles: [], activeBaselineDirs: [],
  links: true, baseline: true, paths: true,
  headerScanLines: 30, draftFilenameKeywords: ['草案','draft'],
  unopenedStageMarkers: ['未立项','尚未启动','尚未正式开启','研究草案'],
  allowMarkersInFiles: [], scope: 'scan-paths', skipCodeBlocks: true,
  patterns: [/[a-z]:[\\/]+Users[\\/]+[^\\/\s]+/.source, /\/(?:home|Users)\/[^/\s]+\//.source],
  allowPatterns: [/[\\/](?:<user>|your-name)(?:[\\/]|$)/.source], ignoreFiles: [],
  readmeGuard: { enabled: false, readmePath: 'README.md',
    forbiddenHeadingKeywords: [], forbiddenBodyPatterns: [] }
}

function parse(value, schema) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected object')
  const out = { ...schema }
  for (const [key, v] of Object.entries(value)) {
    if (!Object.hasOwn(schema,key) || typeof v !== typeof schema[key] ||
        (Array.isArray(schema[key]) && (!Array.isArray(v) ||
          v.some(s => typeof s !== 'string' || !s.trim())))) throw Error('Invalid ' + key)
    out[key] = key === 'readmeGuard' ? parse(v, schema[key]) : v
  }
  return out
}

export function configure(input) {
  const c = parse(input, defaults)
  if (!['git-tracked','scan-paths'].includes(c.scope) || !c.patterns.length ||
      !Number.isSafeInteger(c.headerScanLines) || c.headerScanLines < 0 ||
      !c.readmeGuard.readmePath.trim() ||
      ((c.links || (c.paths && c.scope === 'scan-paths')) && !c.scanDirs.length && !c.scanFiles.length) ||
      (c.baseline && !c.activeBaselineDirs.length)) throw Error('Invalid scope, limits or missing targets')
  c.patterns = c.patterns.map(s => new RegExp(s,'gi'))
  c.allowPatterns = c.allowPatterns.map(s => new RegExp(s,'i'))
  c.readmeGuard.forbiddenBodyPatterns = c.readmeGuard.forbiddenBodyPatterns.map(s => new RegExp(s,'i'))
  return c
}

// Keep blank lines so diagnostics and header limits use original line numbers.
function proseLines(lines) {
  let fence
  return lines.map(line => {
    const m = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (m && m[1].startsWith(fence) && !m[2].trim()) fence = undefined
      return ''
    }
    if (!m) return line
    fence = m[1]
    return ''
  })
}

function* destinations(line) {
  const visible = line.replace(/(\x60+).*?\1/g, '')
  const ref = /^\s*\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/.exec(visible)
  if (ref) yield ref[1] ?? ref[2]
  for (const m of visible.matchAll(/\[[^\]]*\]\(\s*(?:<([^>]+)>|((?:\\.|[^\s()\\]|\([^()]*\))+))(?:\s+["'][^"']*["'])?\s*\)/g))
    yield (m[1] ?? m[2]).replace(/\\([()])/g, '$1')
}

export function check(input, root = process.cwd()) {
  const c = configure(input)
  const guard = c.readmeGuard
  const abs = file => path.resolve(root,file)
  function rel(file) {
    const name = path.relative(root,abs(file)).split(path.sep).join('/')
    if (name === '..' || name.startsWith('../') || path.isAbsolute(name)) throw Error('Outside root')
    let current = root
    for (const part of name.split('/')) {
      if (process.platform === 'win32' && (/[<>:"|?*]|[. ]$/.test(part) ||
          /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part))) throw Error('Invalid path')
      current = path.join(current,part)
      if (fs.lstatSync(current,{throwIfNoEntry:false})?.isSymbolicLink()) throw Error('Unsafe link: ' + file)
    }
    return name
  }
  const ignored = new Set(['.git','.local','node_modules',...c.ignoreDirs.map(rel)])
  const skip = dir => dir.split('/').some((s,i,a) => ignored.has(s) || ignored.has(a.slice(0,i+1).join('/')))
  function walk(dir, set) {
    if (skip(dir)) return
    for (const item of fs.readdirSync(abs(dir), { withFileTypes: true })) {
      const file = path.posix.join(dir,item.name)
      if (item.isSymbolicLink()) throw Error('Unsafe link: ' + file)
      if (item.isDirectory()) walk(file,set)
      else if (item.isFile()) set.add(file)
    }
  }
  const files = new Set(), active = new Set(), publicFiles = new Set()
  for (const dir of c.scanDirs) walk(rel(dir),files)
  for (const file of c.scanFiles.map(rel)) if (!skip(path.posix.dirname(file))) files.add(file)
  if (c.baseline) for (const dir of c.activeBaselineDirs) walk(rel(dir),active)
  if (c.paths) {
    const names = c.scope === 'git-tracked'
      ? execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:64 << 20}).split('\0')
      : files
    const excluded = new Set(c.ignoreFiles.map(rel))
    for (const name of names) if (name && !excluded.has(name)) publicFiles.add(rel(name))
  }
  const external = new Set(c.ignoreLinkFiles.map(rel))
  const allowed = new Set(c.allowMarkersInFiles.map(rel))
  const readme = guard.enabled ? rel(guard.readmePath) : null
  const targets = new Set([...files,...active].filter(f => /\.md$/i.test(f)))
  for (const file of publicFiles) targets.add(file)
  if (guard.enabled && !readme) throw Error("Invalid readmePath")
  if (readme) targets.add(readme)
  const issues = [], counts = { links: 0, baseline: 0, paths: 0, readme: 0 }
  for (const file of targets) {
    const md = /\.md$/i.test(file)
    const info = fs.lstatSync(abs(file))
    if (!info.isFile() || info.nlink > 1) throw Error('Unsafe file: ' + file)
    const raw = fs.readFileSync(abs(file),'utf8')
    if (!md && raw.includes('\0')) continue
    const lines = raw.split(/\r?\n/)
    const prose = md ? proseLines(lines) : lines
    const flag = (rule,i,target) => issues.push({rule,file,line:i+1,target})
    if (md && c.links && files.has(file) && !external.has(file)) {
      prose.forEach((line,i) => {
        for (const url of destinations(line)) {
          if (/^(?:[a-z][\w+.-]*:|\/|#)/i.test(url)) continue
          counts.links++
          let dest
          try { dest = decodeURIComponent(url.split(/[?#]/)[0]) } catch {}
          if (dest === undefined || !fs.existsSync(path.resolve(path.dirname(abs(file)),dest)))
            flag('broken-link',i,url)
        }
      })
    }
    if (md && active.has(file)) {
      counts.baseline++
      if (c.draftFilenameKeywords.some(k => path.basename(file).toLowerCase().includes(k.toLowerCase())))
        flag('draft',0)
      if (!allowed.has(file)) prose.forEach((line,i) => {
        if ((i < c.headerScanLines || /^\s*(?:#{1,6}\s|[>*_ -]*(?:当前)?(?:状态|status)[*_\s]*[:：])/i.test(line)) &&
            c.unopenedStageMarkers.some(k => line.includes(k))) flag('stage-marker',i)
      })
    }
    if (publicFiles.has(file)) {
      counts.paths++
      const content = c.skipCodeBlocks ? prose : lines
      content.forEach((line,i) => {
        if (c.patterns.some(re => Array.from(line.matchAll(re)).some(([hit]) =>
          !c.allowPatterns.some(ok => ok.test(hit))))) flag('local-path',i)
      })
    }
    if (file === readme) {
      counts.readme++
      lines.forEach((line,i) => {
        if (/^ {0,3}##\s/.test(prose[i]) && guard.forbiddenHeadingKeywords.some(k => line.includes(k)))
          flag('readme-heading',i)
        if (guard.forbiddenBodyPatterns.some(re => re.test(line))) flag('readme-body',i)
      })
    }
  }
  return { exit: issues.length ? 2 : 0, counts, issues }
}
