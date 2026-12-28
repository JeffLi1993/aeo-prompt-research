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
    let seed
    try {
      seed = normalize(JSON.parse(text).seed)
    } catch {
      throw Error('Seed model did not return a valid seed.')
    }
    seed = corePhrase(seed)
    const proof = evidence.filter(
      (e) =>
        normalize(e.text).includes(seed) ||
        normalize(e.text.replace(/[-_]+/g, ' ')).includes(seed),
    )
    if (proof.length && slug && corePhrase(slug) === seed)
      proof.unshift({ field: 'URL slug', text: slug })
    if (
      !proof.length ||
      !seed ||
      seed.length > 100 ||
      !/^[\p{L}\p{N}][\p{L}\p{N} +&.'-]*$/u.test(seed)
    )
      throw Error('Seed could not be verified against the page.')
    return { title, seed, seedModel, evidence: proof.slice(0, 4) }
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
