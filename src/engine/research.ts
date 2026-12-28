import type { Provider, Page } from '../providers/types.js'
import type { Options, Row } from '../index.js'
interface SourceStats {
  id: string
  name: string
  count: number
  returned: number
  requests: number
  failed: number
  minWords: number
  limited?: boolean
  incomplete?: boolean
  error?: string
}
type CollectedRow = Pick<Row, 'text' | 'matches' | 'source'>
import { getSeed } from '../extraction/seed.js'
import { sources as listSources } from '../sources/index.js'
import {
  extraModifiers,
  letters,
  modifiers,
  secondarySeeds,
} from '../expansion/index.js'
const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ')
export function cleanFanout(text: string) {
  return text
    .replace(/(?:^|\s)[+-]?site:\s*\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function research(
  html: Page,
  provider: Provider,
  options: Partial<Options> & { gl?: string; hl?: string } = {},
) {
  const { defaults } = provider
  const {
    gl = 'us',
    hl = 'en',
    seedModel = defaults.seedModel,
    claude = defaults.claude,
    gemini = defaults.gemini,
    openai = defaults.openai,
    limit = 10,
    mode = 'full',
  } = options
  const {
    title,
    seed,
    evidence,
    seedModel: usedSeedModel,
  } = await getSeed(
    html,
    provider.generate.bind(provider),
    seedModel,
    hl,
    options.url,
    options.seedFallbackModel ?? defaults.seedFallbackModel,
  )
  const context = {
    seed,
    gl,
    hl,
    limit,
    url: options.url,
    models: { claude, gemini, openai },
  }
  const expanded = mode === 'full'
  const rows = new Map<string, CollectedRow>(),
    sources: SourceStats[] = [],
    errors: string[] = []
  const autoInputs = new Set([seed])
  const longTail = new Set([
    'autocomplete',
    'ahrefs',
    'ahrefs-matching',
    'organic',
  ])
  let secondary: string[] = []
  async function collect(
    id: string,
    name: string,
    inputs: string[],
    parser = id,
  ) {
    const seen = new Set()
    const stats: SourceStats = {
      id,
      name,
      count: 0,
      returned: 0,
      requests: 0,
      failed: 0,
      minWords: longTail.has(parser) ? 6 : 1,
    }
    sources.push(stats)

    options.onProgress?.(id)
    for await (const result of provider.collect(
      parser,
      context,
      inputs,
      stats,
    )) {
      stats.requests++
      try {
        if ('error' in result) throw Error(result.error)
        const { values } = result
        if (id === 'ahrefs') secondary = secondarySeeds(seed, values)
        if (result.limited) stats.limited = true
        if (result.incomplete) {
          stats.incomplete = true
          errors.push(name + ' · Incomplete response')
        }
        stats.returned += values.length
        for (const raw of values) {
          const text =
            id === 'openai' || id === 'claude' ? cleanFanout(raw) : raw
          const key = normalize(text)
          if (!key || key.split(' ').length < stats.minWords) continue
          seen.add(key)
          const item: CollectedRow = rows.get(key) ?? {
            text,
            source: '',
            matches: [],
          }
          item.matches.push({
            seed,
            input: result.input,
            source: name,
            id,
            text: raw,
          })
          item.source = [...new Set(item.matches.map((m) => m.source))].join(
            ' · ',
          )
          rows.set(key, item)
        }
      } catch (e) {
        stats.failed++
        stats.error = e instanceof Error ? e.message : 'Source unavailable'
        if (stats.failed >= 3 || /HTTP (401|403|402|429)/.test(stats.error))
          break
      }
    }
    stats.count = seen.size
    if (stats.failed)
      errors.push(name + ' · ' + stats.failed + ' failed · ' + stats.error)
  }

  for (const [id, name] of listSources(mode, options.url))
    await collect(id, name, [seed])
  if (expanded) {
    const batches: [string, string, string[]][] = [
      [
        'alphabet',
        'Google Autocomplete · A–Z',
        letters.map((x) => seed + ' ' + x),
      ],
      [
        'modifiers',
        'Google Autocomplete · Modifiers',
        modifiers.map((x) => seed + ' ' + x),
      ],
      ['secondary', 'Google Autocomplete · Related', secondary],
      [
        'modifiers-extra',
        'Google Autocomplete · Extended',
        extraModifiers(seed),
      ],
    ]
    for (const [id, name, inputs] of batches) {
      const bodies = []
      for (const q of inputs) {
        if (autoInputs.has(q)) continue
        autoInputs.add(q)
        bodies.push(q)
      }
      if (bodies.length) await collect(id, name, bodies, 'autocomplete')
    }
  }
  return {
    title,
    seeds: [{ seed, evidence }],
    secondary,
    rows: [...rows.values()],
    sources,
    errors,
    models: { seedModel: usedSeedModel, claude, gemini, openai },
    hl,
    gl,
  }
}
