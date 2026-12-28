const names = {
  autocomplete: 'Google Autocomplete',
  trends: 'Google Trends',
  ahrefs: 'Ahrefs Related Terms',
  'ahrefs-matching': 'Ahrefs Matching Terms',
  openai: 'OpenAI Fan-out',
  claude: 'Claude Fan-out',
  gemini: 'Gemini Fan-out',
  organic: 'Ahrefs Organic Keywords',
  paa: 'Google PAA',
}
export function sources(mode, url) {
  return Object.entries(names).filter(([id]) => {
    if (mode === 'quick') return id === 'autocomplete' || id === 'trends'
    if (id === 'organic') return mode === 'full' && url
    return id !== 'paa' || mode === 'full'
  })
}
