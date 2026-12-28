import { configure, credential } from '../auth/credentials.js'
import { password } from '@inquirer/prompts'
import { render } from './render.js'
import { Command } from 'commander'
import { execute, schema, format, worker } from './local.js'
import { install } from './init.js'
import { serve } from '../mcp/index.js'
declare const VERSION: string
const cli = new Command().name('prompt-research').version(VERSION)
cli
  .command('init')
  .option('--clients <list>', 'comma separated: codex,claude,cursor')
  .option('--reset-key', 'replace saved Sandbase key')
  .action(install)
cli
  .command('auth')
  .description('Configure Sandbase without installing an MCP client')
  .option('--status', 'Print the credential source only')
  .option('--terminal', 'Use a masked interactive terminal')
  .action(async (options) => {
    if (options.status) {
      console.log(credential()?.source ?? 'not configured')
      return
    }
    if (options.terminal && !process.stdin.isTTY)
      throw Error('Use a local terminal or set SANDBASE_API_KEY.')
    await configure(
      options.terminal
        ? () => password({ message: 'Sandbase API key', mask: '*' })
        : undefined,
    )
    console.log('Sandbase key saved.')
  })
cli.command('mcp').description('Start stdio MCP server').action(serve)
cli.command('_worker <id>', { hidden: true }).action(worker)
cli
  .command('run <url>')
  .option('--mode <mode>', 'quick, standard or full')
  .option('--country <code>')
  .option('--language <code>')
  .option('--max-requests <count>', 'HTTP budget including polls', Number)
  .option('--format <type>', 'json, csv or md', 'json')
  .option('--dry-run')
  .action(async (url, options) => {
    const input = schema.parse({ ...options, url })
    const type = format.parse(options.format)
    if (options.dryRun) {
      const calls = { quick: 5, standard: 10, full: 78 }
      console.log(
        JSON.stringify(
          {
            ...input,
            estimatedBaseCalls: calls[input.mode],
            note: 'Estimate excludes polls, secondary seeds, fallback and repair. No requests sent.',
          },
          null,
          2,
        ),
      )
      return
    }
    const report = await execute(input, (stage, count) =>
      console.error(count, stage),
    )
    if (type === 'csv') for (const error of report.errors) console.error(error)
    console.log(render(report, type))
  })
try {
  await cli.parseAsync()
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
}
