export function publicPageUrl(target) {
  const url = new URL(target)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(local|internal|localhost|test|invalid)$/i.test(url.hostname)
  )
    throw Error('Public URL required')
  url.hash = ''
  return url.href
}
