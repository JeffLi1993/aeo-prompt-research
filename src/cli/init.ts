import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { checkbox } from '@inquirer/prompts'
import { write } from './local.js'
import { home } from '../auth/keychain.js'
import { configure } from '../auth/credentials.js'
declare const SKILL_RUNNER: string
declare const SKILL_TEXT: string
const name = 'prompt-research'
const bin = join(home, name + '.mjs')
const clients = ['codex', 'claude', 'cursor']
const root = homedir()
function register(client: string) {
  const args = [bin, 'mcp']
  if (client === 'cursor') {
    const dir = join(root, '.cursor')
    mkdirSync(dir, { recursive: true })
    const path = join(dir, 'mcp.json')
    const config = existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8'))
      : {}
    config.mcpServers ??= {}
    const prior = config.mcpServers[name]
    if (prior && prior.args?.[0] !== bin)
      throw Error(
        'Existing Cursor entry with the same name. Resolve it in ' + path,
      )
    config.mcpServers[name] = { ...prior, command: process.execPath, args }
    write(path, JSON.stringify(config, null, 2) + '\n')
  } else {
    const current = spawnSync(client, ['mcp', 'get', name], {
      encoding: 'utf8',
      timeout: 15000,
    })
    if (current.error) throw Error(client + ' CLI unavailable. Check PATH.')
    if (current.status === 0) {
      if (!current.stdout.includes(bin))
        throw Error(
          'Existing ' +
            client +
            ' MCP entry with the same name. Resolve it first.',
        )
      return
    }
    const flags = client === 'claude' ? ['--scope', 'user'] : []
    const result = spawnSync(
      client,
      ['mcp', 'add', ...flags, name, '--', process.execPath, ...args],
      { timeout: 30000 },
    )
    if (result.status !== 0)
      throw Error(
        'Could not register MCP with ' +
          client +
          '. Check ' +
          client +
          ' mcp list.',
      )
  }
}
export async function install(options: {
  clients?: string
  resetKey?: boolean
}) {
  const chosen =
    options.clients?.split(',').map((s) => s.trim()) ??
    (await checkbox({
      message: 'Install MCP and Skill for',
      required: true,
      choices: clients.map((id) => ({
        name: id,
        value: id,
        checked: existsSync(join(root, '.' + id)),
      })),
    }))
  if (!chosen.length || chosen.some((id) => !clients.includes(id)))
    throw Error('Choose codex,claude,cursor')
  mkdirSync(home, { recursive: true, mode: 0o700 })
  if (options.resetKey) await configure()
  write(bin, readFileSync(new URL(import.meta.url), 'utf8'))
  const failed = []
  for (const client of chosen) {
    try {
      const dir = join(
        root,
        client === 'codex' ? '.agents' : '.' + client,
        'skills',
        name,
      )
      const path = join(dir, 'SKILL.md')
      const runner = join(dir, 'scripts', 'run.mjs')
      register(client)
      if (
        (existsSync(path) || existsSync(runner)) &&
        !existsSync(join(dir, '.prompt-research-managed'))
      ) {
        console.log(
          'Installed MCP for ' +
            client +
            '. Keeping the separately installed Skill at ' +
            dir,
        )
        continue
      }
      mkdirSync(join(dir, 'scripts'), { recursive: true })
      write(runner, SKILL_RUNNER)
      write(path, SKILL_TEXT)
      write(join(dir, '.prompt-research-managed'), '1')
      console.log('Installed MCP + Skill for ' + client)
    } catch (e) {
      failed.push(client + ': ' + (e as Error).message)
    }
  }
  if (failed.length) throw Error(failed.join('\n'))
  console.log('Restart your agent and try: prompt research 下 example.com')
}
