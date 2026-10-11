// List every escaped backtick in `verify-site.mjs`, with context, so the repair list is
// built from what is actually there rather than from what was intended.
//
// Written as a file because `node -e` cannot carry a backslash-backtick pair through the
// shell — the same trap as every other `node -e` in this project.
//
// Run: node tools/site/list-escaped-backticks.mjs

import { readFileSync } from 'node:fs'

const src = readFileSync('tools/site/verify-site.mjs', 'utf8')
const NEEDLE = '\\' + '`'

const rows = []
let i = -1
while ((i = src.indexOf(NEEDLE, i + 1)) >= 0) {
  const line = src.slice(0, i).split('\n').length
  rows.push({ line, after: src.slice(i + NEEDLE.length, i + NEEDLE.length + 55) })
}

console.log(`  ${rows.length} escaped backtick(s):`)
for (const r of rows) console.log(`    line ${String(r.line).padStart(5)}  ${JSON.stringify(r.after)}`)

// Everything in this block is inside a template literal, so an escaped backtick in the middle
// of one is always the damage. A backslash-backtick inside a *quoted* string would be legal
// and must not be touched.
const inTemplate = rows.filter((r) => r.after.includes('${'))
console.log(`\n  ${inTemplate.length} are followed by \${ — i.e. they are template literals, and all are damage`)
console.log(`  ${rows.length - inTemplate.length} are not`)