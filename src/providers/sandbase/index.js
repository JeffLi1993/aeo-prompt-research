import { organicBody, longTailWhere } from '../../expansion/index.js'
import { fanoutPrompt } from '../../prompts/index.js'
import { parseSource } from './parse.js'
import { extractPage } from './page.js'
import { defaults } from './client.js'
export * from './client.js'
export { parseSource, extractPage }
const gemPath = (model) =>
  '/v1beta/models/' + encodeURIComponent(model) + ':generateContent'
const content = (text) => [{ role: 'user', parts: [{ text }] }]

function requestFor(
  id,
  { seed, gl, hl, limit, url, models: { openai, claude, gemini } },
) {
  switch (id) {
    case 'autocomplete':
      return ['/v1/api/google/autocomplete', { q: seed, gl, hl }]
    case 'trends':
      return [
        '/v1/api/google/trends',
        {
          q: seed,
          data_type: 'RELATED_QUERIES',
          geo: gl.toUpperCase(),
          hl,
          date: 'today 12-m',
        },
      ]
    case 'organic':
      return [
        '/v1/api/ahrefs/site-explorer-organic-keywords',
        organicBody(url, gl),
      ]
    case 'paa':
      return ['/v1/api/google/search', { q: seed, gl, hl }]
    case 'ahrefs':
    case 'ahrefs-matching': {
      const mode = id === 'ahrefs' ? 'related' : 'matching'
      return [
        '/v1/api/ahrefs/keywords-explorer-' + mode + '-terms',
        {
          keywords: [seed],
          country: gl,
          limit:
            mode === 'matching'
              ? 50
              : Math.min(50, Math.max(1, Number.parseInt(limit) || 10)),
          ...(mode === 'matching' ? { where: longTailWhere(false) } : {}),
        },
      ]
    }
    case 'openai':
      return [
        '/v1/responses',
        {
          model: openai,
          input: seed,
          tools: [
            {
              type: 'web_search',
              user_location: { type: 'approximate', country: gl.toUpperCase() },
            },
          ],
          tool_choice: 'required',
          store: false,
        },
      ]
    case 'claude':
      return [
        '/v1/messages',
        {
          model: claude,
          max_tokens: 1024,
          system: fanoutPrompt,
          messages: [{ role: 'user', content: seed }],
          tools: [
            {
              type: 'web_search_20250305',
              name: 'web_search',
              max_uses: 1,
              user_location: { type: 'approximate', country: gl.toUpperCase() },
            },
          ],
        },
      ]
    case 'gemini':
      return [
        gemPath(gemini),
        { contents: content(seed), tools: [{ google_search: {} }] },
      ]
    default:
      throw Error('Unsupported source: ' + id)
  }
}
function normalize(id, data) {
  const values = parseSource(id, data)
  const partialClaude =
    id === 'claude' &&
    (!values.length ||
      ['pause_turn', 'max_tokens'].includes(data.stop_reason) ||
      data.content?.some(
        (b) => b.content?.type === 'web_search_tool_result_error',
      ))
  return {
    values,
    limited: data.complete === false,
    incomplete: Boolean(
      partialClaude ||
      data.status === 'incomplete' ||
      data.candidates?.some((c) => c.finishReason && c.finishReason !== 'STOP'),
    ),
  }
}
/**
 * @param {Function} call
 * @param {{batch?:Function,request?:Function}} [runtime]
 * @returns {import('../types.js').Provider}
 */
export function sandbase(call, { batch, request = call } = {}) {
  return {
    defaults,
    page: (url) => extractPage(url, request),
    generate: async (model, instructions, input, options) => {
      const send = options.stage ? call : request
      const result = await send(
        '/v1/chat/completions',
        {
          model,
          messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: input },
          ],
          response_format: { type: 'json_object' },
        },
        options,
      )
      return result?.choices?.[0]?.message?.content
    },
    async *collect(id, context, inputs, stats) {
      const [path, body] = requestFor(id, context)
      const bodies =
        id === 'autocomplete' ? inputs.map((q) => ({ ...body, q })) : [body]
      let pending = []
      for (const [index, item] of bodies.entries()) {
        if (batch && path.startsWith('/v1/api/') && !pending.length) {
          pending = await batch(
            path,
            bodies.slice(index, index + 20),
            stats.failed,
          )
          if (!pending?.length) throw Error('Empty collection batch')
        }
        let result
        try {
          const entry = pending.shift()
          if (entry?.error) throw Error(entry.error)
          result = normalize(id, entry ? entry.data : await call(path, item))
        } catch (error) {
          result = { error: error.message }
        }
        yield { ...result, input: item.q ?? item.target ?? context.seed }
      }
    },
  }
}
