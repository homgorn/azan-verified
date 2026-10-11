// Escape apostrophes that are inside a string value in `strings.mjs`.
//
// The method-page draft wrote 28 of its 29 keys with raw apostrophes inside single-quoted
// values — `the authority's own published times` — so the file cannot parse. An apostrophe is
// an ordinary character in an English sentence and in a Russian one, and a string table for
// five languages will always contain them. The draft should have escaped them at authoring
// time; this repairs what it wrote.
//
// The rule is exact rather than heuristic: for a line shaped `    xx: '…'`, take the value as
// everything between the **first** quote and the **last** quote on that line, and escape every
// apostrophe inside it. A blind global replace of `'` would be catastrophic, because the outer
// delimiters are quotes too.
//
// Run: node tools/one-offs/escape-apostrophes-in-strings.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')

let fixed = 0
const report = []

for (let i = 0; i < lines.length; i++) {
  // The trailing comma is part of the line for every locale except the last, and its absence
  // is why the first version of this pattern matched nothing: `'(.*)'$` requires the line to
  // end on a quote, and five of the six lines in a block end on `',`.
  const m = lines[i].match(/^ {4}([a-z]{2}): '(.*)',?$/)
  if (!m) continue
  const value = m[2]
  if (!value.includes("'")) continue

  // Normalise rather than blanket-escape: `/\\*'/` matches any run of backslashes followed by an
// apostrophe and replaces the whole run with exactly `\'`.
//
// The first version escaped every apostrophe, which turned the lines that were *already*
// correct — `settlement\'s` — into `settlement\\'s`. A literal backslash followed by a quote
// ends the string, so that is the same syntax error from the other direction. Five of the
// seven hits here were already right.
//
// The rule is therefore "exactly one backslash before an inner apostrophe", not "add one".
const escaped = value.replace(/\\*'/g, "\\'")
  lines[i] = `    ${m[1]}: '${escaped}'${lines[i].endsWith(',') ? ',' : ''}`
  fixed++
  report.push({ line: i + 1, locale: m[1], before: value.slice(0, 64) })
}

console.log(`  escaped ${fixed} value(s)`)
for (const r of report) console.log(`    line ${r.line}  ${r.locale}  ${r.before}…`)

writeFileSync(path, lines.join('\n'), 'utf8')

// Prove it, by importing. A string table that parses is the only evidence that matters.
const { STRINGS, coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
console.log(`\n  strings.mjs parses. ${Object.keys(STRINGS).length} keys.`)
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}

// And prove the previously-broken values now read as prose rather than as a syntax error.
for (const key of ['methodAnswerSolved', 'methodWarning', 'methodRowDhuhr', 'methodStatusSolved']) {
  if (!STRINGS[key]) { console.log(`  ${key}: absent`); continue }
  console.log(`  en ${key}: ${STRINGS[key].en.slice(0, 72)}…`)
}