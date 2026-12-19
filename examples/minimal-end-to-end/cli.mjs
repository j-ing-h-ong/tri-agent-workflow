import { readdirSync, mkdirSync, copyFileSync, constants } from 'node:fs'
import { join } from 'node:path'

function run([command, ...args]) {
  const preview = args[0] === '--dry-run'
  if (preview) args.shift()
  if (command !== 'export' || args.length !== 2 || args.some(a => !a || a.startsWith('-'))) {
    throw new Error('Usage: node cli.mjs export [--dry-run] <src> <dst>')
  }
  const [src, dst] = args
  const names = readdirSync(src, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => entry.name).sort()

  if (preview) console.log('dry-run')
  else mkdirSync(dst, { recursive: true })
  for (const name of names) {
    if (!preview) copyFileSync(join(src, name), join(dst, name), constants.COPYFILE_EXCL)
    console.log(name)
  }
}

try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
