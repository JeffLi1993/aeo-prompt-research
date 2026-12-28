import { patterns, hints } from './patterns.js'
export const intents = [
  'Informational',
  'Commercial',
  'Transactional',
  'Tools',
  'Navigational',
  'Others',
] as const
export type Intent = (typeof intents)[number]
export const intentVersion = 3
export interface Decision {
  intent: Intent
  intentMethod: 'pattern' | 'review' | 'model' | 'fallback' | 'legacy'
  intentReason: string
  intentVersion: typeof intentVersion
}
const valid = (label: unknown): label is Intent =>
  intents.some((value) => value === label)

function normalize(text: string) {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u200b-\u200d\ufeff]/g, '')
      .replace(/[\s\u00a0]+/g, ' ')
      .trim()
      .replace(/[?!。]+$/, '')
      .trim()
      // Exclusions are constraints on the desired result, not a request to sign in or purchase.
      .replace(
        /\b(?:no|without|don['’]t want to|do not want to|doesn['’]t require|does not require|without having to) (?:a |an )?(?:watermark (?:and |or ))?(?:log[ -]?in|logging in|sign[ -]?in|signing in|sign[ -]?up|subscription|paying|buying|purchase|buy|pay|subscribe|register)(?: (?:or|and) sign[ -]?up)?\b/g,
        ' ',
      )
      .replace(
        /(?:免|无需|無需|不需要|不用|不必|无须|不想)(?:登录|登入|注册|购买|付费)/g,
        ' ',
      )
      .replace(/\s+/g, ' ')
      .trim()
  )
}
export function classifyIntent(
  text: string,
  label?: unknown,
  legacy = false,
): Decision {
  const q = normalize(text)
  const startsWithQuestion =
    /^(?:what|why|which|how|when|where|is|are|do|does|can|could|should|would)\b/.test(
      q,
    )
  for (const [intent, intentReason, en, zh] of patterns) {
    if (en.test(q) || zh.test(q))
      return { intent, intentReason, intentMethod: 'pattern', intentVersion }
  }
  // Only per-query labels may displace a local hint. Older plans attach
  // one intent to an entire group, even if members have different goals.
  if (legacy || !valid(label) || label === 'Others') {
    for (const [intent, intentReason, en, zh] of hints) {
      if (intentReason === 'tool_name' && startsWithQuestion) continue
      if (en.test(q) || zh.test(q))
        return { intent, intentReason, intentMethod: 'fallback', intentVersion }
    }
  }
  if (valid(label))
    return {
      intent: label,
      intentReason: legacy ? 'saved_label' : 'semantic',
      intentMethod: legacy ? 'legacy' : 'model',
      intentVersion,
    }
  if (label === 'Buying')
    return {
      intent: 'Commercial',
      intentReason: 'legacy_buying',
      intentMethod: 'legacy',
      intentVersion,
    }
  const question = startsWithQuestion || /[?？]\s*$/.test(text)
  return {
    intent: question ? 'Informational' : 'Others',
    intentReason: question ? 'question' : 'ambiguous',
    intentMethod: 'fallback',
    intentVersion,
  }
}
export function resolveIntent(text: string, label?: unknown) {
  return classifyIntent(text, label).intent
}

// Never reinterpret a current decision. Older reports are adapted on read only.
export function withIntent<
  T extends { text: string; intent?: string; intentVersion?: number },
>(row: T) {
  if (
    row.intent === 'Unclassified' ||
    (row.intentVersion === intentVersion && valid(row.intent))
  )
    return row
  return { ...row, ...classifyIntent(row.text, row.intent, true) }
}

export function adaptReport<
  T extends {
    rows: { text: string; intent?: string; intentVersion?: number }[]
    classification?: string
  },
>(report: T) {
  if (report.classification === 'unavailable') return report
  return { ...report, intentVersion, rows: report.rows.map(withIntent) }
}
