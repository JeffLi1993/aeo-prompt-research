export const modifiers = 'for from with without using like that to no by'.split(
  ' ',
)
export const letters = [...'abcdefghijklmnopqrstuvwxyz']
export const longTailWhere = (organic) =>
  JSON.stringify({
    field: 'keyword',
    is: ['regex', organic ? '^([^ ]+ +){5}[^ ]+' : '* * * * * *'],
  })
export function secondarySeeds(seed, values) {
  const tokens = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
  const words = new Set(tokens(seed))
  return [...new Set(values.map((x) => x.trim().toLowerCase()))]
    .filter((x) => {
      const parts = tokens(x)
      return (
        parts.length >= 2 &&
        parts.length < 6 &&
        x !== seed &&
        parts.some((w) => w.length > 2 && words.has(w))
      )
    })
    .slice(0, 5)
}
export const pageTarget = (url) => {
  const u = new URL(url)
  u.hash = ''
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|gclid$|fbclid$)/i.test(key)) u.searchParams.delete(key)
  return u.href
}
export function organicBody(
  url,
  gl,
  date = new Date().toISOString().slice(0, 10),
) {
  return {
    target: pageTarget(url),
    scope: 'exact',
    date,
    country: gl,
    limit: 50,
    where: longTailWhere(true),
  }
}

// Additional modifier probes, only returned suggestions enter the pool.
export function extraModifiers(seed) {
  return [
    ...[
      'best',
      'best free',
      'free',
      'online',
      'open source',
      'cheap',
      'top',
      'which',
      'what is the best',
      'how to use',
      'is there a free',
      'how much does',
      'what is',
      'how to make',
      'which is the best',
    ].map((x) => x + ' ' + seed),
    ...[
      'free',
      'online',
      'app',
      'best',
      'alternative',
      'pricing',
      'that can',
      'that is',
      'for business',
      'for a',
      'for my',
      'with a',
      'from a',
      'without a',
      'free without',
    ].map((x) => seed + ' ' + x),
  ]
}
