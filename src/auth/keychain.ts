import { spawnSync } from 'node:child_process'
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

export const home = join(homedir(), '.prompt-research')
const service = 'ai.sandbase.prompt-research'
const account = 'SANDBASE_API_KEY'
const vault = join(home, 'key.dpapi')

// Secrets only travel on private pipes. Never include tool output in errors.
function pipe(bin: string, args: string[], input?: string) {
  const result = spawnSync(bin, args, {
    input,
    encoding: 'utf8',
    timeout: 30000,
    windowsHide: true,
  })
  if (result.status !== 0) return undefined
  return result.stdout.trim()
}

function windowsStore(input: string, encrypt: boolean) {
  const bin = join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  )
  const script = encrypt
    ? 'ConvertFrom-SecureString (ConvertTo-SecureString ([Console]::ReadLine()) -AsPlainText -Force)'
    : '([System.Net.NetworkCredential]::new("",(ConvertTo-SecureString ([Console]::ReadLine())))).Password'
  return pipe(
    bin,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "$ErrorActionPreference='Stop';" + script,
    ],
    input + '\n',
  )
}

export function readStore() {
  switch (process.platform) {
    case 'darwin':
      return pipe('/usr/bin/security', [
        'find-generic-password',
        '-s',
        service,
        '-a',
        account,
        '-w',
      ])
    case 'linux':
      return pipe('/usr/bin/secret-tool', [
        'lookup',
        'service',
        service,
        'account',
        account,
      ])
    case 'win32':
      return existsSync(vault)
        ? windowsStore(readFileSync(vault, 'utf8').trim(), false)
        : undefined
  }
}

export function validKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9._~+\/=:-]{1,512}$/.test(value) &&
    !/\s/.test(value)
  )
}

export function saveStore(value: string) {
  if (!validKey(value)) throw Error('Invalid key format.')
  if (process.platform === 'darwin') {
    // security -i accepts commands over stdin. Restrict input to token characters.
    const command =
      'add-generic-password -U -s ' +
      service +
      ' -a ' +
      account +
      ' -w "' +
      value +
      '"\n'
    if (
      pipe('/usr/bin/security', ['-i'], command) !== undefined &&
      readStore() === value
    )
      return
  } else if (process.platform === 'linux') {
    if (
      pipe(
        '/usr/bin/secret-tool',
        [
          'store',
          '--label=PromptResearch',
          'service',
          service,
          'account',
          account,
        ],
        value,
      ) !== undefined
    )
      return
  } else if (process.platform === 'win32') {
    const protectedKey = windowsStore(value, true)
    if (protectedKey && /^[a-f0-9]+$/i.test(protectedKey)) {
      mkdirSync(home, { recursive: true, mode: 0o700 })
      const tmp = vault + '.' + randomUUID()
      writeFileSync(tmp, protectedKey, { flag: 'wx', mode: 0o600 })
      renameSync(tmp, vault)
      return
    }
  }
  throw Error(
    'Secure storage unavailable. Set SANDBASE_API_KEY or use the key for this run only.',
  )
}
