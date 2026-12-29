import { sandbase, gateway } from './providers/sandbase/index.js'
import { publicPageUrl } from './extraction/url.js'
import { research } from './engine/research.js'
import { clusterReport } from './clustering/index.js'
export { publicPageUrl, research, clusterReport }
export { getSeed } from './extraction/seed.js'
export { applyTopics, completePlan } from './clustering/index.js'
export { longTailWhere, secondarySeeds } from './expansion/index.js'

import type { Decision } from './intent/index.js'
export {
  classifyIntent,
  resolveIntent,
  intents,
  intentVersion,
  withIntent,
  adaptReport,
} from './intent/index.js'
export type { Intent, Decision } from './intent/index.js'
import type { Models, Provider } from './providers/types.js'
export type * from './providers/types.js'
export interface Options extends Partial<Models> {
  url: string
  country?: string
  language?: string
  limit?: number
  mode?: 'quick' | 'standard' | 'full'
  onProgress?: (stage: string) => void
}
export type Row = (
  | Decision
  | {
      intent: 'Unclassified'
      intentVersion?: never
      intentReason?: never
      intentMethod?: never
    }
) & {
  text: string
  topic: string
  source: string
  variants: string[]
  matches: {
    text: string
    input: string
    id: string
    seed: string
    source: string
  }[]
}
export interface Report {
  intentVersion?: number
  url: string
  title: string
  seeds: {
    seed: string
    evidence: { field: string; text: string }[]
    category?: string
    audience?: string | null
    productType?: string | null
    alternatives?: string[]
    longSeedReason?: string | null
  }[]
  topics: { name: string; count: number }[]
  rows: Row[]
  errors: string[]
  sources: { name: string; count: number; failed: number; requests: number }[]
  classification: string
  gl: string
  hl: string
}
type Step = <T>(name: string, task: () => Promise<T>) => Promise<T>
export function target(value: string) {
  const raw = value.trim()
  return publicPageUrl(raw.includes('://') ? raw : 'https://' + raw)
}
export function createResearch(
  config: (
    { apiKey: string; request?: typeof fetch } | { provider: Provider }
  ) & { step?: Step },
) {
  const provider =
    'provider' in config
      ? config.provider
      : sandbase(gateway(config.apiKey, config.request))
  const step: Step = config.step ?? ((_, run) => run())
  return {
    async run(options: Options): Promise<Report> {
      const {
        mode = 'standard',
        country = 'us',
        language = 'en',
        onProgress,
      } = options
      if (!['quick', 'standard', 'full'].includes(mode))
        throw Error('Unknown mode')
      const url = target(options.url)
      onProgress?.('page')
      const page = await step('page', () => provider.page(url))
      onProgress?.('seed')
      const data = await research(page, provider, {
        ...options,
        url,
        mode,
        gl: country,
        hl: language,
      })
      if (!data.rows.length) throw Error(data.errors[0] || 'No results')
      onProgress?.('topics')
      const report = await clusterReport(
        data,
        provider.generate.bind(provider),
        step,
      )
      return { ...report, url }
    },
  }
}
