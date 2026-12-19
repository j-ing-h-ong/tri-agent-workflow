import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { checkedPath, matcher, run, validateString } from './lib.mjs'

const flags = ['json', 'create-worktree', 'init-log-dir']
const lists = { 'write-scope': 'writeScope', protected: 'protectedPatterns', forbidden: 'forbiddenPaths', 'depends-on': 'dependsOn' }
const common = ['config', 'repo-root', 'base-commit', 'write-scope', 'forbidden', 'json']
const pre = ['workspace-tmp', 'task-id', 'base-branch', 'work-branch', 'mode', 'stage-doc',
  'protected', 'depends-on', 'create-worktree', 'init-log-dir']

function config(file) {
  const data = JSON.parse(fs.readFileSync(checkedPath(file, true), 'utf8'))
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected config object')
  for (const [key, value] of Object.entries(data)) {
    if (['protectedPatterns', 'forbiddenPaths'].includes(key)) {
      if (!Array.isArray(value)) throw new Error('Expected array: ' + key)
      value.forEach(matcher)
    } else if (['repoRoot', 'workspaceTmp', 'baseBranch'].includes(key)) validateString(value)
    else throw new Error('Unknown config key: ' + key)
  }
  return data
}

export function main([command, ...args]) {
  const keys = common.concat(command === 'preflight' ? pre : ['worktree'])
  const options = Object.fromEntries(keys.map(key => [key, {
    type: flags.includes(key) ? 'boolean' : 'string', multiple: Object.hasOwn(lists, key)
  }]))
  const { values, tokens } = parseArgs({ args, options, tokens: true })
  const seen = new Set()
  for (const { name, value } of tokens) {
    if (!name) throw new Error('Unexpected argument')
    if (seen.has(name) && !options[name].multiple) throw new Error('Duplicate option: ' + name)
    seen.add(name)
    if (value !== undefined) validateString(value)
  }
  const input = values.config ? config(values.config) : {}
  for (const [key, value] of Object.entries(values)) {
    if (key === 'json' || key === 'config') continue
    input[lists[key] ?? key.replace(/-(.)/g, (_, c) => c.toUpperCase())] = value
  }
  if ((values.mode || values['work-branch']) && !input.createWorktree) throw new Error('Expected --create-worktree')
  return run(command, input)
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let result
  try {
    result = main(process.argv.slice(2))
  } catch (error) {
    result = { status: 'error', exitCode: 1, error: error.message, conflicts: [], violations: [] }
  }
  console.log(JSON.stringify(result, null, process.argv.includes('--json') ? 0 : 2))
  process.exitCode = result.exitCode
}
