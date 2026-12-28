import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  linkSync,
  unlinkSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { createResearch, target, adaptReport, type Report } from '../index.js'

export const home = join(homedir(), '.prompt-research')
export const keyFile = join(home, 'key')
export function key() {
  const value =
    process.env.SANDBASE_API_KEY?.trim() ||
    (existsSync(keyFile) && readFileSync(keyFile, 'utf8').trim())
  if (!value) throw Error('Set SANDBASE_API_KEY or run prompt-research init.')
  return value
}
export function write(path: string, body: string, exclusive = false) {
  const tmp = path + '.' + randomUUID()
  writeFileSync(tmp, body, { flag: 'wx', mode: 0o600 })
  if (!exclusive) return renameSync(tmp, path)
  try {
    linkSync(tmp, path)
  } finally {
    unlinkSync(tmp)
  }
}
export const inputs = {
  url: z.string().trim().min(1).max(2048).transform(target),
  mode: z.enum(['quick', 'standard', 'full']).default('standard'),
  country: z
    .string()
    .regex(/^[a-z]{2}$/i)
    .toLowerCase()
    .default('us'),
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[a-z]{2,4})?$/i)
    .default('en'),
  maxRequests: z.number().int().positive().optional(),
}
export const schema = z.object(inputs)
type Input = z.infer<typeof schema>
export const jobId = z.string().uuid()
const folder = (id: string) => join(home, 'jobs', jobId.parse(id))
const file = (id: string, name: string) => join(folder(id), name)
const read = (id: string, name: string) =>
  JSON.parse(readFileSync(file(id, name), 'utf8'))
const save = (id: string, name: string, data: unknown) =>
  write(file(id, name), JSON.stringify(data))
function finish(id: string, state: string, details = {}) {
  try {
    write(
      file(id, 'final.json'),
      JSON.stringify({ id, state, ...details }),
      true,
    )
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  }
}
export function status(id: string) {
  if (!existsSync(file(id, 'input.json'))) throw Error('Unknown job')
  if (existsSync(file(id, 'final.json'))) return read(id, 'final.json')
  const progress = read(id, 'progress.json')
  if (Date.now() - progress.updated > 60000) {
    finish(id, 'failed', { error: 'Local worker interrupted' })
    return read(id, 'final.json')
  }
  return { id, state: 'running', ...progress }
}
export function cancel(id: string) {
  if (status(id).state === 'running') finish(id, 'cancelled')
  return status(id)
}
export function start(input: Input) {
  key()
  const id = randomUUID()
  mkdirSync(folder(id), { recursive: true, mode: 0o700 })
  save(id, 'input.json', input)
  save(id, 'progress.json', { stage: 'starting', updated: Date.now() })
  const worker = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), '_worker', id],
    { detached: true, stdio: 'ignore', cwd: home },
  )
  worker.on('error', () =>
    finish(id, 'failed', { error: 'Could not start worker' }),
  )
  worker.on('exit', () =>
    finish(id, 'failed', { error: 'Worker stopped unexpectedly' }),
  )
  worker.unref()
  return { id }
}
export async function execute(
  input: Input,
  progress: (stage: string, count: number) => void,
  signal?: AbortSignal,
) {
  let count = 0,
    stage = 'starting',
    stopped = ''
  const request: typeof fetch = async (url, init) => {
    if (signal?.aborted) throw Error('Cancelled')
    if (input.maxRequests && count >= input.maxRequests)
      stopped = 'Request budget exhausted'
    if (stopped) throw Error(stopped)
    progress(stage, ++count)
    const res = await fetch(url, {
      ...init,
      signal: signal
        ? AbortSignal.any([signal, init?.signal ?? signal])
        : init?.signal,
    })
    if ([401, 402].includes(res.status)) stopped = 'Sandbase HTTP ' + res.status
    return res
  }
  const engine = createResearch({ apiKey: key(), request })
  try {
    const result = await engine.run({
      ...input,
      onProgress: (value) => {
        stage = value
        progress(stage, count)
      },
    })
    if (stopped) result.errors.unshift(stopped)
    return result
  } catch (e) {
    if (stopped) throw Error(stopped)
    throw e
  }
}
export async function worker(id: string) {
  let stage = 'starting',
    requests = 0
  const abort = new AbortController()
  const tick = () => {
    if (existsSync(file(id, 'final.json'))) abort.abort()
    else save(id, 'progress.json', { stage, requests, updated: Date.now() })
  }
  const timer = setInterval(tick, 1000)
  try {
    tick()
    const report = await execute(
      schema.parse(read(id, 'input.json')),
      (s, n) => {
        stage = s
        requests = n
        tick()
      },
      abort.signal,
    )
    if (abort.signal.aborted) return
    save(id, 'report.json', report)
    finish(id, 'done', {
      requests,
      count: report.rows.length,
      errors: report.errors,
    })
  } catch (e) {
    finish(id, 'failed', { requests, error: (e as Error).message })
  } finally {
    clearInterval(timer)
  }
}
function report(id: string): Report {
  if (status(id).state !== 'done')
    throw Error('Report is not ready. Check research_status.')
  return adaptReport<Report>(read(id, 'report.json'))
}
export function results(
  id: string,
  offset: number,
  limit: number,
  topic?: string,
  intent?: string,
) {
  const { title, url, seeds, topics, errors, sources, rows } = report(id)
  const filtered = rows.filter(
    (r) => (!topic || r.topic === topic) && (!intent || r.intent === intent),
  )
  return {
    title,
    url,
    seed: seeds[0].seed,
    topics,
    errors,
    sources,
    total: filtered.length,
    offset,
    rows: filtered
      .slice(offset, offset + limit)
      .map(
        ({
          text,
          topic,
          intent,
          source,
          intentMethod,
          intentReason,
          intentVersion,
        }) => ({
          intentMethod,
          intentReason,
          intentVersion,
          text,
          topic,
          intent,
          source,
        }),
      ),
  }
}
export const format = z.enum(['json', 'csv', 'md'])
export function render(data: Report, type: z.infer<typeof format>) {
  if (type === 'json') return JSON.stringify(data, null, 2)
  const records = data.rows.map((r) => [r.text, r.topic, r.intent, r.source])
  if (type === 'csv') {
    const cell = (v: string) =>
      '"' + v.replace(/^(?=\s*[=+@-])/, "'").replaceAll('"', '""') + '"'
    return [['Prompt', 'Topic', 'Intent', 'Source'], ...records]
      .map((row) => row.map(cell).join(','))
      .join('\r\n')
  }
  return [
    '# ' + data.title,
    data.url,
    'Seed: ' + data.seeds[0].seed,
    ...data.errors.map((e) => 'Warning: ' + e),
    ...data.topics.flatMap((t) => [
      '## ' + t.name,
      ...records
        .filter((r) => r[1] === t.name)
        .map(
          ([text, , intent, source]) =>
            '- ' + text + ' (' + intent + ' · ' + source + ')',
        ),
    ]),
  ].join('\n\n')
}
export function exportJob(id: string, type: z.infer<typeof format>) {
  const path = file(id, 'export.' + format.parse(type))
  write(path, render(report(id), type))
  return { path }
}
