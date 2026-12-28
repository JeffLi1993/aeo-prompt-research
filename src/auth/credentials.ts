import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { home, readStore, saveStore } from './keychain.js'
import { connect } from './setup-server.js'

export function credential() {
  const env = process.env.SANDBASE_API_KEY?.trim()
  if (env) return { source: 'environment', value: env }
  const saved = readStore()
  if (saved) return { source: 'system', value: saved }
  const legacy = join(home, 'key')
  const value = existsSync(legacy) && readFileSync(legacy, 'utf8').trim()
  if (value) return { source: 'legacy file', value }
}

export async function requireKey(signal?: AbortSignal, waiting?: () => void) {
  signal?.throwIfAborted()
  const existing = credential()
  if (existing) return existing.value
  waiting?.()
  return connect({ signal })
}

export async function configure(terminal?: () => Promise<string>) {
  if (process.env.SANDBASE_API_KEY?.trim())
    throw Error(
      'SANDBASE_API_KEY takes priority. Update or unset it in your environment first.',
    )
  if (terminal) saveStore((await terminal()).trim())
  else await connect({ persist: true })
}
