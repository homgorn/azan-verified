// Report why two of the four replacements did not match.
//
// `localise-month-page.mjs` applied the answer sentence and the breadcrumb and reported
// MISS on the Dataset fields and the caption, both of which are visibly still English in
// the file. A replacement that reports MISS is harmless — it changes nothing and says so —
// but this one was wrong, and a tool that reports the wrong reason is worse than no tool.
//
// Run: node tools/site/why-missed.mjs

import { readFileSync } from 'node:fs'

const src = readFileSync('src/pages/[locale]/[country]/[city]/[year]/[month].astro', 'utf8')
const lines = src.split('\n')

const CASES = [
  {
    name: 'Dataset fields',
    probe: 'name: `Prayer times'
  },
  {
    name: 'the table caption',
    probe: '<caption>'
  }
]

for (const c of CASES) {
  const at = lines.findIndex((l) => l.includes(c.probe))
  console.log(`\n  ${c.name}: found at line ${at + 1}`)
  if (at < 0) continue
  const line = lines[at]
  console.log(`    raw: ${JSON.stringify(line)}`)
  const next = lines[at + 1]
  if (next) console.log(`    +1 : ${JSON.stringify(next)}`)
  console.log(`    codes: ${[...line].map((ch) => ch.codePointAt(0)).join(',')}`)
}