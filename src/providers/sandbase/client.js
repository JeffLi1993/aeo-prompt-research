const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const claudeModel = 'anthropic/claude-opus-5.6',
  gptModel = 'openai/gpt-6.3-astra'
export const defaults = {
  seedModel: claudeModel,
  seedFallbackModel: gptModel,
  claude: claudeModel,
  gemini: 'gemini-helium',
  openai: gptModel,
}
export const maxPolls = 18
export function gateway(key, request = fetch, sleep = delay) {
  if (!key) throw Error('Set SANDBASE_API_KEY or run prompt-research init.')
  async function send(path, body, timeoutMs) {
    const headers = { 'Content-Type': 'application/json' }
    if (path === '/v1/messages') {
      headers['x-api-key'] = key
      headers['anthropic-version'] = '2023-06-01'
    } else if (path.startsWith('/v1beta/')) headers['x-goog-api-key'] = key
    else headers.Authorization = 'Bearer ' + key
    const res = await request('https://api.sandbase.ai' + path, {
      headers,
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(
        timeoutMs ??
          (path === '/v1/messages'
            ? 45000
            : path.startsWith('/v1/api/')
              ? 90000
              : 300000),
      ),
      redirect: 'manual',
    })
    if (!res.ok) throw Error('Sandbase HTTP ' + res.status)
    const data = await res.json()
    if (data.error) throw Error('Sandbase returned an API error')
    return data
  }
  return async (path, body, options) => {
    let result = await send(path, body, options?.timeoutMs)
    if (!path.startsWith('/v1/api/')) return result
    const id = result.id
    for (
      let i = 0;
      id &&
      !result.outputs?.length &&
      /^(pending|created|in_progress|running|queued|processing|submitted|starting|accepted)$/i.test(
        result.status,
      );
      i++
    ) {
      if (i >= maxPolls)
        throw Error('Run still pending. Check Sandbase Activities.')
      await sleep(5000)
      result = await send('/v1/run/' + encodeURIComponent(id))
    }
    if (/^(failed|timeout|cancelled|canceled|expired)$/i.test(result.status))
      throw Error('Sandbase task ' + result.status)
    const data = result.outputs?.[0]?.data ?? result.data ?? result
    return typeof data === 'string' ? JSON.parse(data) : data
  }
}
