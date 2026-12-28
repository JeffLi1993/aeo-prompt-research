import { publicPageUrl } from '../../extraction/url.js'
export async function extractPage(target, call) {
  const url = publicPageUrl(target)
  const result = await call('/v1/api/firecrawl/crawl', {
    url,
    limit: 1,
    scrapeOptions: { formats: ['markdown'] },
  })
  // The gateway unwraps outputs[0].data, or the data array for a direct response.
  const page = (Array.isArray(result) ? result : result?.data)?.[0]
  const meta = page?.metadata ?? {}
  if (
    result?.success === false ||
    meta.statusCode >= 400 ||
    typeof page?.markdown !== 'string' ||
    !page.markdown.trim()
  )
    throw Error('Firecrawl returned no readable page')
  const clean = (value) =>
    String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500)
  const headings = [],
    body = []
  for (const line of page.markdown.split('\n')) {
    const heading = line.match(/^(#{1,3})\s+/)
    const text = clean(
      line
        .slice(heading?.[0].length ?? 0, 4096)
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\*\*|__|`/g, ''),
    )
    if (!text) continue
    if (heading && headings.length < 20)
      headings.push(['H' + heading[1].length, text])
    else if (body.length < 80) body.push(['P', text])
    if (body.length === 80 && headings.length === 20) break
  }
  const title = clean(
    meta.title || meta.ogTitle || headings.find(([tag]) => tag === 'H1')?.[1],
  )
  if (/just a moment|captcha|access denied|verify you are human/i.test(title))
    throw Error('Blocked page')
  const fields = [
    ['Title', title],
    ['description', clean(meta.description)],
    ['keywords', clean(meta.keywords)],
    ...headings,
    ...body,
  ]
  return { url, title, fields: fields.filter(([, text]) => text).slice(0, 80) }
}
