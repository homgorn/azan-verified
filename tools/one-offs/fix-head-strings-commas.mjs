// Put back the commas between locales in the four keys `localise-home-head.mjs` just added.
//
// The block was written with `.join('\n')` where the earlier, working version used
// `.join(',\n')`, so every locale line after `en` is missing its trailing comma and the
// file does not parse. Found by importing `strings.mjs` immediately after writing it —
// which is why the writing script ends with an import rather than a hopeful message.
//
// Scoped to the four keys by name. A blanket "add a comma after every `xx: '…'` line"
// would corrupt every string in the file.
//
// Run: node tools/site/fix-head-strings-commas.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')

const KEYS = ['homeMetaDescription', 'homeCollectionName', 'homeDatasetName', 'homeDatasetDescription']
const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

let fixed = 0
for (const key of KEYS) {
  const open = lines.findIndex((l) => l === `  ${key}: {`)
  if (open < 0) {
    console.log(`  ${key}: not found`)
    continue
  }
  const close = lines.findIndex((l, i) => i > open && l === '  },')
  if (close < 0) {
    console.log(`  ${key}: no closing brace`)
    continue
  }
  for (let i = open + 1; i < close; i++) {
    const m = lines[i].match(/^ {4}([a-z]{2}): '.*'$/)
    if (!m) continue
    const isLast = m[1] === LOCALES.at(-1)
    const needsComma = !isLast
    if (needsComma && !lines[i].endsWith(',')) {
      lines[i] += ','
      fixed++
    }
  }
  console.log(`  ${key}: lines ${open + 2}..${close} checked`)
}

writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`\n  ${fixed} comma(s) restored`)

const { coverage, t } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}
console.log(`\n  ru meta: ${t('ru', 'homeMetaDescription', { places: 1642, countries: 5, languages: 5 }).slice(0, 110)}…`)