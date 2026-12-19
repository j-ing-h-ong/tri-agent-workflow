import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'
import { check, configure } from './lib.mjs'

const root = fs.mkdtempSync(join(tmpdir(),'ssot-'))
after(() => fs.rmSync(root,{recursive:true,force:true}))
function fixture(entries) {
  const dir = fs.mkdtempSync(join(root,'case-'))
  fs.mkdirSync(join(dir,'base'))
  for (const [name,text] of Object.entries(entries)) {
    const file = join(dir,name)
    fs.mkdirSync(dirname(file),{recursive:true})
    fs.writeFileSync(file,text)
  }
  return dir
}
const config = {scanDirs:['.'],activeBaselineDirs:['base']}
const scan = (dir,opts={}) => check({...config,...opts},dir)
const rules = result => result.issues.map(i => i.rule)

test('local files, directory, fragment, code, external links and ignored directories', () => {
  const dir = fixture({
    'base/中文 名.md':'',
    'a.md':['[中文](base/中文%20名.md#x) [dir](base/) [x](#x)',
      '[x](https://example.org) [x](tel:1) [x](mailto:a) [x](http://example.org)',
      '\x60[x](missing)\x60','~~~','[x](missing)','~~~','\x60\x60\x60','[x](missing)','\x60\x60\x60'].join('\n'),
    'tmp/b.md':'[x](bad)'
  })
  const result = scan(dir,{ignoreDirs:['tmp']})
  assert.equal(result.exit,0)
  assert.equal(result.counts.links,2)
})
test('broken targets and invalid encoding', () => {
  const dir = fixture({'a.md':'[x](missing#id)\n[x](%xx)'})
  assert.deepEqual(rules(scan(dir,{scanDirs:[],scanFiles:['a.md']})),['broken-link','broken-link'])
})
test('draft name and header, late heading and status', () => {
  const dir = fixture({'base/DraFT.md':'未立项'+'\n'.repeat(31)+'## 尚未启动\n状态：研究草案'})
  assert.deepEqual(rules(scan(dir)),['draft','stage-marker','stage-marker','stage-marker'])
})
test('fenced examples, late prose and exact exemption', () => {
  const dir = fixture({'base/a.md':'~~~\n未立项\n~~~\n研究草案','base/b.md':'未立项'})
  assert.equal(scan(dir,{headerScanLines:3,allowMarkersInFiles:['base/b.md']}).exit,0)
  assert.equal(scan(dir,{headerScanLines:3,allowMarkersInFiles:['b.md']}).exit,2)
})
const home = '/'+ 'home/'
const users = '/' + 'Users/'
const leak = home+'sample/file'
test('path families and mixed allowed and private names', () => {
  const dir = fixture({'a.txt':['X:'+users+'sample','Z:'+users.replaceAll('/','\\')+'sample',
    users+'sample/file',home+'<user>/ '+leak].join('\n')})
  assert.deepEqual(rules(scan(dir)),Array(4).fill('local-path'))
})
test('mask placeholders, ignore individual files and toggle fenced content', () => {
  const dir = fixture({'a.md':home+'your-name/\n~~~\n'+leak+'\n~~~','b.txt':leak})
  assert.equal(scan(dir,{ignoreFiles:['b.txt']}).exit,0)
  assert.equal(scan(dir,{ignoreFiles:['b.txt'],skipCodeBlocks:false}).exit,2)
  assert.equal(scan(dir,{allowPatterns:['sample','your-name']}).exit,0)
})
test('git-tracked includes tracked non-Markdown only for path scan', () => {
  const dir = fixture({'tracked.txt':leak,'other.txt':leak})
  for (const args of [['init','-q'],['add','tracked.txt']]) execFileSync('git',args,{cwd:dir})
  assert.deepEqual(scan(dir,{scope:'git-tracked'}).issues.map(i=>i.file),['tracked.txt'])
})
test('README rules require opt-in', () => {
  const dir = fixture({'README.md':'## 进度\n通过 12 项'})
  const readmeGuard = {forbiddenHeadingKeywords:['进度'],forbiddenBodyPatterns:['通过 \\d+']}
  assert.equal(scan(dir,{readmeGuard}).exit,0)
  readmeGuard.enabled = true
  assert.deepEqual(rules(scan(dir,{readmeGuard})),['readme-heading','readme-body'])
})
test('reject malformed schema and regex', () => {
  for (const opts of [{scope:'all'},{patterns:['[']},{skipCodeBlocks:1},{readmeGuard:null},{scanDirs:'a'}])
    assert.throws(()=>configure({...config,...opts}))
  assert.throws(()=>configure({}))
})
test('CLI structured exits', () => {
  const dir = fixture({'config.json':JSON.stringify(config),'bad.json':'{','a.md':'[x](missing)'})
  const cli = fileURLToPath(new URL('./cli.mjs',import.meta.url))
  for (const [file,exit] of [['',1],['bad.json',1],['absent',1],['config.json',2]]) {
    const result = spawnSync(process.execPath,[cli,'--json',...(file?['--config',file]:[])],{cwd:dir,encoding:'utf8'})
    assert.equal(result.status,exit)
    assert.equal(JSON.parse(result.stdout).exit,exit)
  }
})
test('portable example with neutral terminology', () => {
  const raw = fs.readFileSync(new URL('./doc-ssot.config.example.json',import.meta.url),'utf8')
  configure(JSON.parse(raw))
  assert.doesNotMatch(raw,/[a-z]:[\\/]|\/(?:home|Users)\/|\u9ed8|\u53f8\u56fe|\u58a8\u75d5/i)
})

const repo = fileURLToPath(new URL('../../',import.meta.url))
const cli = join(repo,'guardrails/doc-ssot-check/cli.mjs')
function scanInstall(dir,file,exit,issues) {
  const run = spawnSync(process.execPath,[cli,'--config',file,'--json'],{cwd:dir,encoding:'utf8'})
  assert.equal(run.status,exit,String(run.error ?? run.stderr)+run.stdout)
  const result = JSON.parse(run.stdout)
  assert.equal(result.exit,exit)
  assert.deepEqual(result.issues,issues)
  assert.ok(result.counts.links > 0)
  return result.counts.links
}

for (const skills of [false,true]) {
  test(skills ? 'core with three skills and root AGENTS.md' : 'core only', () => {
    const dir = fs.mkdtempSync(join(root,'install-'))
    fs.cpSync(join(repo,'core'),join(dir,'core'),{recursive:true})
    if (skills) {
      for (const name of ['project-plan-router','a2a-task-dispatch','stage-closeout-and-ssot-gate']) {
        const folder = join('.agents','skills',name)
        fs.cpSync(join(repo,folder),join(dir,folder),{recursive:true})
      }
      fs.copyFileSync(join(dir,'core/templates/AGENTS.template.md'),join(dir,'AGENTS.md'))
    }
    const file = dir+'.json'
    fs.writeFileSync(file,JSON.stringify({scanDirs:['.'],baseline:false,paths:false}))
    const links = scanInstall(dir,file,0,[])
    if (skills) {
      fs.writeFileSync(join(dir,'probe.md'),'[broken](missing.md)')
      const issues = [{rule:'broken-link',file:'probe.md',line:1,target:'missing.md'}]
      assert.equal(scanInstall(dir,file,2,issues),links+1)
    }
  })
}

test('full repository with example configuration', () => {
  scanInstall(repo,'guardrails/doc-ssot-check/doc-ssot.config.example.json',0,[])
})
