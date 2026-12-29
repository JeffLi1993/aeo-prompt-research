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
import { classifyIntent } from '../intent/index.js'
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

function minimumWords(total: number) {
  if (total <= 100) return 1
  if (total <= 300) return 3
  if (total <= 500) return 4
  if (total <= 1000) return 5
  return 6
}

// Apply the length preference once, after merging evidence from all sources.
function selectRows(
  rows: Map<string, CollectedRow>,
  sources: SourceStats[],
  lengthFiltered: Set<string>,
) {
  const stats = new Map(sources.map((s) => [s.id, s]))
  const threshold = minimumWords(rows.size)
  for (const source of sources)
    if (lengthFiltered.has(source.id)) source.minWords = threshold

  const deferred: { key: string; words: number; evidence: number }[] = []
  for (const [key, row] of rows) {
    const words = key.split(' ').length
    if (words >= threshold) continue
    const ids = new Set(row.matches.map((m) => m.id))
    // A single unrestricted source (including any AI fan-out) protects the row.
    if ([...ids].some((id) => stats.get(id)?.minWords === 1)) continue
    const decision = classifyIntent(key)
    if (
      decision.intentMethod === 'pattern' ||
      decision.intent === 'Transactional' ||
      decision.intent === 'Navigational' ||
      decision.intent === 'Commercial'
    )
      continue
    deferred.push({ key, words, evidence: ids.size })
  }

  // Backfill with longer, independently corroborated queries first.
  const kept = rows.size - deferred.length
  const needed = Math.max(0, 100 - kept)
  if (needed)
    deferred.sort((a, b) => b.words - a.words || b.evidence - a.evidence)
  for (const { key } of deferred.slice(needed)) rows.delete(key)
  for (const row of rows.values()) {
    for (const id of new Set(row.matches.map((m) => m.id)))
      stats.get(id)!.count++
  }
  return [...rows.values()]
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
    seedModel: usedSeedModel,
    ...seedDetails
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
  const lengthFiltered = new Set<string>()
  let secondary: string[] = []
  async function collect(
    id: string,
    name: string,
    inputs: string[],
    parser = id,
  ) {
    const stats: SourceStats = {
      id,
      name,
      count: 0,
      returned: 0,
      requests: 0,
      failed: 0,
      minWords: 1,
    }
    if (longTail.has(parser)) lengthFiltered.add(id)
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
          if (!/[\p{L}\p{N}]/u.test(key) || key.includes('\uFFFD')) continue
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
    seeds: [{ seed, ...seedDetails }],
    secondary,
    rows: selectRows(rows, sources, lengthFiltered),
    sources,
    errors,
    models: { seedModel: usedSeedModel, claude, gemini, openai },
    hl,
    gl,
  }
}
