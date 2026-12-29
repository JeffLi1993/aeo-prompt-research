import { topicPrompt, repairPrompt } from '../prompts/index.js'
import { intents, classifyIntent, intentVersion } from '../intent/index.js'
const key = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[?!。？！]+$/, '')
    .trim()
export function prepare(rows) {
  const unique = new Map()
  rows.forEach((row, index) => {
    const k = key(row.text)
    if (!k) return
    if (!unique.has(k)) unique.set(k, { text: row.text, ids: [] })
    unique.get(k).ids.push(index)
  })
  return [...unique.values()]
}
const validIntent = (value) => intents.includes(value)
function fixedIntents(items, ids = items.keys()) {
  const fixed = {}
  for (const id of ids) {
    const decision = classifyIntent(items[id].text)
    if (decision.intentMethod === 'pattern') fixed[id] = decision.intent
  }
  return fixed
}
async function topicRequest(data, call, provider, instructions, payload) {
  const input = JSON.stringify(payload)
  return JSON.parse(
    await call(data.models[provider], instructions, input, {
      timeoutMs: provider === 'claude' ? 120000 : 180000,
    }),
  )
}

export async function classify(data, call, provider = 'claude') {
  const items = prepare(data.rows)
  if (!items.length) return { topics: [], excluded: [] }
  return topicRequest(data, call, provider, topicPrompt, {
    title: data.title,
    seed: data.seeds[0].seed,
    category: data.seeds[0].category,
    audience: data.seeds[0].audience,
    productType: data.seeds[0].productType,
    fixedIntents: fixedIntents(items),
    queries: items.map((item, i) => [i, item.text]),
  })
}

export function applyTopics(data, plan) {
  const items = prepare(data.rows)
  const seen = new Set(),
    names = new Set(),
    rows = [],
    excluded = []
  const take = (id) => {
    if (!Number.isInteger(id) || !items[id] || seen.has(id))
      throw Error('Invalid or duplicate query index')
    seen.add(id)
    return items[id].ids.map((i) => data.rows[i])
  }
  for (const t of plan.topics) {
    const topic = t.name.trim()
    if (!topic || topic.length > 80 || names.has(topic))
      throw Error('Invalid topic')
    names.add(topic)
    for (const [index, group] of t.groups.entries()) {
      if (!group.length) throw Error('Empty query group')
      // In-flight workflows may replay an older plan with group labels.
      const legacyLabel =
        t.intents?.length === t.groups.length ? t.intents[index] : null
      // A model may merge a tutorial with a direct tool request. Split before pooling sources.
      const byIntent = new Map()
      for (const id of group) {
        const equivalent = take(id)
        const label = plan.intents?.[id]
        const decision = classifyIntent(
          equivalent[0].text,
          label ?? legacyLabel,
          label == null,
        )
        const { intent } = decision
        if (!byIntent.has(intent)) byIntent.set(intent, [])
        byIntent
          .get(intent)
          .push(...equivalent.map((row) => ({ ...row, ...decision })))
      }
      for (const [intent, originals] of byIntent) {
        const matches = originals.flatMap((r) => r.matches)
        const source = [
          ...new Set(
            originals.flatMap((r) =>
              r.matches.map((m) => m.source || r.source),
            ),
          ),
        ].join(' · ')
        rows.push({
          ...originals[0],
          intent,
          topic,
          matches,
          source,
          variants: originals.slice(1).map((r) => r.text),
        })
      }
    }
  }
  for (const id of plan.excluded) excluded.push(...take(id))
  if (seen.size !== items.length) throw Error('Incomplete topic assignment')
  const topics = [...names]
    .map((name) => ({
      name,
      count: rows.filter((r) => r.topic === name).length,
    }))
    .filter((t) => t.count)
    .sort((a, b) => b.count - a.count)
  return {
    ...data,
    intentVersion,
    topics,
    rows,
    excluded,
    originalRows: data.rows,
  }
}

// A missing index in a large batch should not discard every valid cluster.
// Ask only about omitted items, with existing representatives as merge targets.
export async function completePlan(data, plan, call, provider = 'claude') {
  const items = prepare(data.rows)
  const targets = new Map()
  for (const topic of plan.topics)
    for (const group of topic.groups) targets.set(group[0], { topic, group })
  const assigned = new Set([
    ...plan.excluded,
    ...plan.topics.flatMap((t) => t.groups.flat()),
  ])
  const missing = items.map((_, i) => i).filter((i) => !assigned.has(i))
  if (!missing.length) return plan
  const pair = (i) => [i, items[i].text]
  const reference = plan.topics.map((t) => [
    t.name,
    t.groups.map((g) => pair(g[0])),
  ])
  const repair = await topicRequest(data, call, provider, repairPrompt, {
    seed: data.seeds[0].seed,
    category: data.seeds[0].category,
    audience: data.seeds[0].audience,
    productType: data.seeds[0].productType,
    fixedIntents: fixedIntents(items, missing),
    missing: missing.map(pair),
    reference,
  })
  const pending = new Set(missing)
  for (const { id, topic, duplicate, intent } of repair.assignments) {
    if (!pending.delete(id)) throw Error('Unexpected repair index')
    if (validIntent(intent)) {
      plan.intents ??= {}
      plan.intents[id] = intent
    }
    if (topic === null) plan.excluded.push(id)
    else if (duplicate != null) {
      const target = targets.get(duplicate)
      if (target?.topic.name !== topic) throw Error('Invalid repair target')
      target.group.push(id)
    } else {
      const target = plan.topics.find((t) => t.name === topic)
      if (!target) throw Error('Unknown repair topic')
      // Maintain alignment only for legacy checkpoints.
      if (Array.isArray(target.intents)) target.intents.push(null)
      target.groups.push([id])
    }
  }
  if (pending.size) throw Error('Incomplete repair')
  return plan
}

// Keep durable steps small: checkpoint plans, not the full collected report.
export async function clusterReport(data, call, once = (_, run) => run()) {
  const blocked = data.sources?.some(
    (s) => s.id === 'claude' && /HTTP (401|402|403|429)/.test(s.error),
  )
  const providers = blocked ? ['openai'] : ['claude', 'openai']
  async function attempt(stage, provider, run) {
    const result = await once(stage + '-' + provider, async () => {
      try {
        return { plan: await run() }
      } catch (error) {
        const reason = /^Sandbase HTTP [0-9]{3}$/.test(error.message)
          ? error.message
          : error.name
        console.warn('Topic request failed', { stage, provider, reason })
        return { failed: true }
      }
    })
    return result.plan
  }
  for (const provider of providers) {
    const plan = await attempt('topics', provider, () =>
      classify(data, call, provider),
    )
    if (!Array.isArray(plan?.topics) || !Array.isArray(plan.excluded)) continue
    // Retry a failed repair with GPT using the original, unmodified plan.
    for (const reviewer of providers.slice(providers.indexOf(provider))) {
      const complete = await attempt(
        'review-' + provider,
        reviewer,
        async () => {
          const fixed = await completePlan(
            data,
            structuredClone(plan),
            call,
            reviewer,
          )
          applyTopics(data, fixed) // Validate indices before committing the step.
          return fixed
        },
      )
      if (complete)
        return { ...applyTopics(data, complete), classification: provider }
    }
  }
  // Preserve the collected prompts without inferring any categories.
  const rows = data.rows.map((r) => ({
    ...r,
    topic: 'Unclassified',
    intent: 'Unclassified',
    variants: [],
  }))
  return {
    ...data,
    classification: 'unavailable',
    rows,
    originalRows: data.rows,
    excluded: [],
    topics: rows.length ? [{ name: 'Unclassified', count: rows.length }] : [],
    errors: [
      'Topic analysis unavailable. Showing unclassified prompts.',
      ...(data.errors ?? []),
    ],
  }
}
