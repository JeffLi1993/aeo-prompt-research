import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

// Release archives include the self-contained executable. A source checkout
// bootstraps itself on first use, then rebuilds local changes on subsequent runs.
const npm = (...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    stdio: 'inherit',
  })
const bin = resolve('dist/prompt-research.mjs')
if (!existsSync(bin) || existsSync('node_modules/typescript')) {
  if (!existsSync('node_modules/typescript')) npm('ci')
  npm('run', 'build')
}
process.argv.splice(1, 1, bin, 'init')
await import(pathToFileURL(bin).href)
