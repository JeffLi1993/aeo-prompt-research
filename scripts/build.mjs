import { build } from 'esbuild'
import { readFileSync, chmodSync, readdirSync, writeFileSync } from 'node:fs'
// The browser loads the shared intent rules as a single ESM asset.
await build({
  entryPoints: ['src/intent/index.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/browser-intent.js',
})
const outfile = 'dist/prompt-research.mjs'
const { metafile } = await build({
  metafile: true,
  entryPoints: ['src/cli/index.ts'],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  banner: {
    js: '#!/usr/bin/env node\nimport {createRequire} from "node:module";const require=createRequire(import.meta.url);',
  },
  define: {
    SKILL_TEXT: JSON.stringify(
      readFileSync('skills/prompt-research/SKILL.md', 'utf8'),
    ),
    VERSION: JSON.stringify(
      JSON.parse(readFileSync('package.json', 'utf8')).version,
    ),
  },
})
chmodSync(outfile, 0o755)

// Ship dependency license notices with the standalone executable.
const packages = new Set()
for (const file of Object.keys(metafile.outputs[outfile].inputs)) {
  const match = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)
  if (match) packages.add(match[1])
}
const notices = []
for (const dir of [...packages].sort()) {
  const metadata = JSON.parse(readFileSync(dir + '/package.json', 'utf8'))
  const files = readdirSync(dir).filter((f) =>
    /^(license|licence|notice)(\..*)?$/i.test(f),
  )
  notices.push(
    [
      metadata.name + ' ' + metadata.version + ' (' + metadata.license + ')',
      ...files.map((file) => readFileSync(dir + '/' + file, 'utf8')),
    ].join('\n'),
  )
}
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', notices.join('\n\n'))
