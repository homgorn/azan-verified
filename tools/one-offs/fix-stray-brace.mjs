// Remove the stray `}` left after the repaired `aria-label` expressions.
//
// The PowerShell here-string that inserted the wrappers emitted one brace too many, so
// the source reads `aria-label={t(locale, 'timesTableLabel')}}`. Astro tolerates the
// extra brace inside an attribute expression, which is why the build succeeded and the
// label still rendered — after the previous repair — as a translated string, but the
// markup is wrong and a stricter parser would not accept it.
//
// Run: node tools/site/fix-stray-brace.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const FILES = [
  'src/pages/[locale]/[country]/[city]/index.astro',
  'src/pages/[locale]/[country]/[city]/[year]/[month].astro',
  'src/pages/[locale]/accuracy.astro'
]

for (const file of FILES) {
  const before = readFileSync(file, 'utf8')
  const after = before.replace(
    /(aria-label=\{t\(locale,\s*'[A-Za-z]+'\)\})\}/g,
    '$1'
  )
  if (after === before) {
    console.log(`  clean  ${file.split('/').pop()}`)
    continue
  }
  writeFileSync(file, after, 'utf8')
  console.log(`  fixed  ${file.split('/').pop()}`)
}
