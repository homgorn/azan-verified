// Repair the escaped backticks in `verify-site.mjs` lines 699–704, scoped to those lines.
//
// `list-escaped-backticks.mjs` established that all ten occurrences sit inside the check
// block that `exempt-method-names-in-english-check.mjs` wrote — five template literals, each
// with an escaped backtick at both its start and its end. None is a legitimate escaped
// backtick inside a quoted string, because none of them is inside one.
//
// Scoped to the line range anyway, because a repair that proves its blast radius is cheaper
// than a repair that argues for it.
//
// Run: node tools/site/repair-verifier-escaping.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'tools/site/verify-site.mjs'
const lines = readFileSync(path, 'utf8').split('\n')
const NEEDLE = '\\' + '`'
// The same damage reached the interpolations: `\${` rather than `${`. A backslash before a
// dollar inside a template literal suppresses the substitution and prints the literal text,
// so a repaired-but-still-escaped line would report `english … ${offenders.length} …` — a
// check that runs, produces a plausible-looking line, and reports nothing.
const NEEDLE_DOLLAR = '\\${'

const FIRST = 699
const LAST = 704

let fixed = 0
for (let i = FIRST - 1; i < LAST; i++) {
  if (!lines[i].includes(NEEDLE) && !lines[i].includes(NEEDLE_DOLLAR)) continue
  lines[i] = lines[i].split(NEEDLE_DOLLAR).join('${').split(NEEDLE).join('`')
  fixed++
}

const outside = lines
  .map((l, i) => (i + 1 >= FIRST && i + 1 <= LAST ? '' : l))
  .join('\n')
const remaining =
  (outside.match(new RegExp(NEEDLE.replace(/[\\`]/g, '\\$&'), 'g')) ?? []).length +
  (outside.match(new RegExp(NEEDLE_DOLLAR.replace(/[\\${}]/g, '\\$&'), 'g')) ?? []).length

console.log(`  repaired ${fixed} line(s) on ${FIRST}..${LAST}`)
console.log(`  escaped backticks or interpolations elsewhere in the file: ${remaining}`)

if (remaining > 0) {
  console.log('  REFUSING: occurrences outside the block are not accounted for')
  process.exit(1)
}

writeFileSync(path, lines.join('\n'), 'utf8')
console.log('  written')