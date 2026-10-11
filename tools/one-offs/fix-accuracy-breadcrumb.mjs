// Replace the last hardcoded English breadcrumb, and report what `label()` localises.
//
// `accuracy.astro` passes `breadcrumbs={[{ label: 'Home', … }, { label: 'Accuracy' }]}` —
// two English strings on a page whose only job is to be trusted about numbers, in five
// languages. It is the last one: after this, no template passes a literal English label.
//
// Also answers whether `label(locale, 'home')` is a usable localised alternative, because
// `404.astro` uses that form and the two would otherwise be two sources for one word.
//
// Run: node tools/site/fix-accuracy-breadcrumb.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import { label } from '../../src/lib/i18n.mjs'

console.log('  i18n label() coverage for the words breadcrumbs need:')
for (const key of ['home', 'accuracy', 'countries', 'notes', 'method', 'data']) {
  const row = ['ru', 'tg', 'uz', 'ar'].map((l) => `${l}=${JSON.stringify(label(l, key))}`)
  console.log(`    ${key.padEnd(10)} ${row.join('  ')}`)
}

const path = 'src/pages/[locale]/accuracy.astro'
const lines = readFileSync(path, 'utf8').split('\n')

const at = lines.findIndex((l) => /breadcrumbs=\{\[\{ label: 'Home'/.test(l))
if (at < 0) {
  console.log('\n  accuracy.astro: no hardcoded breadcrumb found — already localised')
} else if (lines[at].includes('breadcrumbHome')) {
  console.log('\n  accuracy.astro: already localised')
} else {
  const indent = lines[at].length - lines[at].trimStart().length
  lines[at] = ' '.repeat(indent) +
    "breadcrumbs={[{ label: t(locale, 'breadcrumbHome'), href: `/${locale}/` }, { label: t(locale, 'breadcrumbAccuracy') }]}"
  writeFileSync(path, lines.join('\n'), 'utf8')
  console.log(`\n  accuracy.astro: breadcrumb localised at line ${at + 1}`)
}