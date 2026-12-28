// Standalone entry for skills installers. Only Node built-ins and Core are bundled.
import { parseArgs } from 'node:util'
import { createResearch, target } from '../index.js'
import { requireKey, configure, credential } from '../auth/credentials.js'
import { render } from './render.js'
declare const VERSION: string

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      mode: { type: 'string', default: 'standard' },
      country: { type: 'string', default: 'us' },
      language: { type: 'string', default: 'en' },
      format: { type: 'string', default: 'md' },
      'dry-run': { type: 'boolean' },
      version: { type: 'boolean' },
      status: { type: 'boolean' },
      'reset-key': { type: 'boolean' },
    },
  })
  if (values.version) return console.log(VERSION)
  if (values.status)
    return console.log(credential()?.source ?? 'not configured')
  if (values['reset-key']) return configure()
  if (positionals.length !== 1)
    throw Error(
      'Usage: node scripts/run.mjs example.com [--mode quick|standard|full]',
    )
  const url = target(positionals[0])
  const { mode, country, language, format } = values
  if (mode !== 'quick' && mode !== 'standard' && mode !== 'full')
    throw Error('Invalid mode')
  if (format !== 'md' && format !== 'json' && format !== 'csv')
    throw Error('Invalid format')
  if (
    !/^[a-z]{2}$/i.test(country) ||
    !/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(language)
  )
    throw Error('Invalid market or language')
  if (values['dry-run'])
    return console.log(JSON.stringify({ url, mode, country, language }))
  const apiKey = await requireKey(undefined, () =>
    console.error(
      'Waiting for Sandbase setup in your local browser. Keep this process running.',
    ),
  )
  const report = await createResearch({ apiKey }).run({
    url,
    mode,
    country: country.toLowerCase(),
    language: language.toLowerCase(),
    onProgress: (stage) => console.error(stage),
  })
  console.log(render(report, format))
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
