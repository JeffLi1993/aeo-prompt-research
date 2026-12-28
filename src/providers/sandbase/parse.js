function queries(items, fields) {
  if (!Array.isArray(items)) throw Error('Unexpected response format')
  const strings = items
    .map((x) =>
      typeof x === 'string'
        ? x
        : fields.map((k) => x?.[k]).find((v) => typeof v === 'string'),
    )
    .filter((x) => x?.trim())
  if (items.length && !strings.length) throw Error('Missing query text')
  return strings
}
export function parseSource(id, data) {
  const d = data.data ?? data
  switch (id) {
    case 'autocomplete':
      return queries(d.suggestions ?? d.autocomplete ?? d[1] ?? d, [
        'value',
        'query',
        'suggestion',
        'text',
      ])
    case 'trends': {
      const q = d.related_queries ?? d.relatedQueries ?? d
      if (
        !Array.isArray(q.top) &&
        !Array.isArray(q.rising) &&
        !Array.isArray(q)
      )
        throw Error('Missing related queries')
      return queries(
        Array.isArray(q) ? q : [...(q.top ?? []), ...(q.rising ?? [])],
        ['query', 'value'],
      )
    }
    case 'paa':
      return queries(d.related_questions ?? d.people_also_ask ?? [], [
        'question',
      ])
    case 'organic':
    case 'ahrefs-matching':
    case 'ahrefs':
      return queries(d.keywords ?? d.terms ?? d.results ?? d.rows ?? d, [
        'keyword',
        'term',
      ])
    case 'openai':
      if (!Array.isArray(d.output)) throw Error('Missing Responses output')
      return d.output
        .filter(
          (o) => o.type === 'web_search_call' && o.action?.type === 'search',
        )
        .flatMap((o) =>
          queries(
            o.action.queries ?? (o.action.query ? [o.action.query] : []),
            [],
          ),
        )
    case 'claude': {
      if (!Array.isArray(d.content)) throw Error('Missing Claude content')
      const failed = new Set(
        d.content
          .filter(
            (b) =>
              b.type === 'web_search_tool_result' &&
              b.content?.type === 'web_search_tool_result_error',
          )
          .map((b) => b.tool_use_id),
      )
      const searches = d.content.filter(
        (b) =>
          b.type === 'server_tool_use' &&
          b.name === 'web_search' &&
          !failed.has(b.id),
      )
      return queries(
        searches
          .map((b) => b.input?.query)
          .filter((q) => typeof q === 'string'),
        [],
      )
    }
    case 'gemini':
      if (!Array.isArray(d.candidates)) throw Error('Missing Gemini candidates')
      return d.candidates.flatMap((c) =>
        queries(c.groundingMetadata?.webSearchQueries ?? [], []),
      )
    default:
      throw Error('Unknown provider')
  }
}
