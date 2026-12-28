import type { Report } from '../index.js'
export function render(data: Report, type: 'json' | 'md' | 'csv') {
  if (type === 'json') return JSON.stringify(data, null, 2)
  const records = data.rows.map((r) => [r.text, r.topic, r.intent, r.source])
  if (type === 'csv') {
    const cell = (v: string) =>
      '"' + v.replace(/^(?=\s*[=+@-])/, "'").replaceAll('"', '""') + '"'
    return [['Prompt', 'Topic', 'Intent', 'Source'], ...records]
      .map((row) => row.map(cell).join(','))
      .join('\r\n')
  }
  return [
    '# ' + data.title,
    data.url,
    'Seed: ' + data.seeds[0].seed,
    ...data.errors.map((e) => 'Warning: ' + e),
    ...data.topics.flatMap((t) => [
      '## ' + t.name,
      ...records
        .filter((r) => r[1] === t.name)
        .map(
          ([text, , intent, source]) =>
            '- ' + text + ' (' + intent + ' · ' + source + ')',
        ),
    ]),
  ].join('\n\n')
}
