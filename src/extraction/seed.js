import { seedPrompt } from '../prompts/index.js'
const normalize = (s) => s.toLowerCase().trim().replace(/\s+/g, ' ')
function pageSlug(url) {
  if (!url) return ''
  const segment = new URL(url).pathname.split('/').filter(Boolean).at(-1) || ''
  try {
    return normalize(
      decodeURIComponent(segment)
        .replace(/\.(?:html?|php|aspx?)$/i, '')
        .replace(/[-_]+/g, ' '),
    )
  } catch {
    return ''
  }
}
function corePhrase(phrase) {
  // Remove promotional edges, never qualifiers inside the category name.
  const trimmed = phrase
    .replace(
      /^(?:(?:free|best|top|cheap|affordable|latest|powerful|easy|20\d\d)\s+)+/,
      '',
    )
    .replace(/(?:\s+(?:for free|free|online|20\d\d))+$/, '')
  return trimmed.split(' ').length >= 2 ? trimmed : phrase
}
const wordCount = (phrase) => phrase.split(' ').length
const phraseText = (value) =>
  typeof value === 'string' ? normalize(value) : ''
const packaging = / (software|platform|solution|solutions)$/
const audienceTag = /^(?:ai )?(b2b|b2c|d2c) /

// Keep legacy seed-only responses for explicit input-to-output tools.
function exceptionReason(seed, reason) {
  if (wordCount(seed) <= 4) return null
  if (/^(?:ai )?\w+ to \w+ (?:ai )?(?:converter|generator|maker)$/.test(seed))
    return 'Preserves the input, output and tool type.'
  if (
    typeof reason === 'string' &&
    reason.trim().length >= 12 &&
    reason.length <= 300
  )
    return reason.trim()
  return null
}

function chooseSeed(result, evidence, slug) {
  const original = corePhrase(phraseText(result?.seed))
  const fields = evidence.map((e) => normalize(e.text))
  function proofFor(phrase) {
    if (
      !phrase ||
      phrase.length > 100 ||
      !/^[\p{L}\p{N}][\p{L}\p{N} +&.'-]*$/u.test(phrase)
    )
      return []
    // Check whole words, including after normalizing hyphenated page text.
    const literal = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // Do not require whitespace boundaries in unsegmented scripts.
    const match =
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(
        phrase,
      )
        ? new RegExp(literal, 'u')
        : new RegExp(
            '(?<![\\p{L}\\p{N}])' + literal + '(?![\\p{L}\\p{N}])',
            'u',
          )
    return evidence.filter(
      (_, i) =>
        match.test(fields[i]) || match.test(fields[i].replace(/[-_]+/g, ' ')),
    )
  }
  const verified = (value) => {
    const phrase = phraseText(value)
    return proofFor(phrase).length ? phrase : null
  }
  if (!verified(original))
    throw Error('Seed could not be verified against the page.')
  const audience =
    verified(result.audience) || verified(original.match(audienceTag)?.[1])
  const productType =
    verified(result.productType) || verified(original.match(packaging)?.[1])
  const alternatives = Array.isArray(result.alternatives)
    ? result.alternatives.slice(0, 2).map(verified).filter(Boolean)
    : []

  // Strip stacked qualifiers only when the shorter phrase occurs on the page.
  const bare = original.replace(packaging, '')
  const task = bare.replace(audienceTag, (prefix) =>
    prefix.startsWith('ai ') ? 'ai ' : '',
  )
  const base = task.replace(/^ai /, '')
  const category = verified(result.category) || verified(base) || original
  const reason = exceptionReason(original, result.longSeedReason)
  const stacked = audienceTag.test(original) && packaging.test(original)
  let seed = original
  if (
    audienceTag.test(original) &&
    wordCount(task) >= 2 &&
    wordCount(task) <= 3 &&
    verified(task) &&
    (!reason || stacked)
  ) {
    seed = task
  } else if (wordCount(original) > 4 && (!reason || stacked)) {
    // Removing an interior audience tag may create a phrase absent from the
    // page. Prefer the audience-specific variant over inventing a new seed.
    const candidates = [
      task,
      ...(audienceTag.test(original) ? [bare.replace(/^ai /, '')] : []),
      bare,
      ...alternatives,
      category,
    ]
    const compact = candidates.find(
      (q) => wordCount(q) >= 2 && wordCount(q) <= 4 && verified(q),
    )
    if (!compact) throw Error('Seed could not be verified against the page.')
    seed = compact
  }
  const proof = proofFor(seed)
  if (slug && corePhrase(slug) === seed)
    proof.unshift({ field: 'URL slug', text: slug })
  return {
    seed,
    evidence: proof.slice(0, 4),
    category,
    audience,
    productType,
    alternatives: [...new Set(alternatives)].filter(
      (q) => q !== seed && wordCount(q) <= 4,
    ),
    longSeedReason: seed === original ? reason : null,
  }
}
export async function getSeed(html, generate, model, hl, url, fallback) {
  const slug = pageSlug(url)
  const { title, fields } = html
  const evidence = fields
    .filter(([, v]) => v)
    .map(([field, v]) => ({ field, text: v.slice(0, 500) }))
    .slice(0, 40)
  if (!evidence.length) throw Error('No readable page text.')
  const input = JSON.stringify({ language: hl, slug, evidence })
  function verify(text, seedModel) {
    let result
    try {
      result = JSON.parse(text)
    } catch {
      throw Error('Seed model did not return a valid seed.')
    }
    return { title, seedModel, ...chooseSeed(result, evidence, slug) }
  }
  async function extract(model, stage) {
    const response = await generate(model, seedPrompt, input, {
      stage,
      timeoutMs: 30000,
    })
    return verify(response, model)
  }
  try {
    return await extract(model, 'seed-primary')
  } catch (error) {
    if (model === fallback) throw error
    const reason =
      /^Sandbase HTTP [0-9]{3}$|^Seed (?:model did not return a valid seed|could not be verified against the page)\.$/.test(
        error.message,
      )
        ? error.message
        : error.name
    console.warn('Switching seed model', { model, fallback, reason })
    return extract(fallback, 'seed-fallback')
  }
}
