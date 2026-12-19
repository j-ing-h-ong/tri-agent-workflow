import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { check } from './lib.mjs'

import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let result
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' }, json: { type: 'boolean' } } })
    if (!values.config) throw Error('Missing --config')
    result = check(JSON.parse(readFileSync(values.config, 'utf8').replace(/^\uFEFF/, '')))
  } catch (error) {
    result = { exit: 1, error: error.message }
  }
  process.exitCode = result.exit
  if (process.argv.slice(2).includes('--json')) console.log(JSON.stringify(result))
  else if (result.error) console.error(result.error)
  else {
    for (const issue of result.issues) console.log(issue.file + ':' + issue.line, issue.rule, issue.target ?? '')
    console.log(result.exit ? 'FAIL' : 'OK', result.counts)
  }
}
