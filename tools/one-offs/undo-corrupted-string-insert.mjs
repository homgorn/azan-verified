// Undo the corrupted insertion in `strings.mjs` from the first `localise-method-page` run.
//
// `lines.splice(at, 0, '', …, block)` passed `block` as one argument instead of spreading
// it, so `splice` inserted the array as a single element and `join('\n')` coerced it with
// `Array.prototype.toString` — comma-separated. Twenty-nine string blocks became a single
// line beginning `},,  methodAnswerValidTo: {`.
//
// The fix is not to patch the line; it is to delete the whole inserted region and let the
// corrected script write it again. Patching a line that was produced by a coercion this
// strange is how a second defect gets in behind the first.
//
// Run: node tools/one-offs/undo-corrupted-string-insert.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')

const START = lines.findIndex((l) => /^ {2}methodAnswer: \{$/.test(l))
if (START < 0) {
  console.log('  no corrupted insertion found — nothing to undo')
  process.exit(0)
}

// The run also inserted a comment header immediately above the first key. Walk back over it.
let from = START
while (from > 0 && !/^ {2}\/\*\*$/.test(lines[from])) from--

// And it ends with the last key's closing brace, which is on the same giant line. Find the
// last `},` that belongs to the inserted region: the first line after START whose braces
// balance, which is where `methodWarning`-era keys end.
let to = START
let depth = 0
for (let i = START; i < lines.length; i++) {
  for (const ch of lines[i]) {
    if (ch === '{') depth++
    else if (ch === '}') depth--
  }
  if (i > START && depth === 0) { to = i; break }
}

console.log(`  corrupted region: lines ${from + 1}..${to + 1}`)
console.log(`  first: ${lines[START].slice(0, 60)}`)
console.log(`  last : ${lines[to].slice(0, 60)}`)

const out = [...lines.slice(0, from), ...lines.slice(to + 1)]
writeFileSync(path, out.join('\n'), 'utf8')
console.log(`  removed ${to + 1 - from} lines; file now ${out.length}`)

const { coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}
console.log('\n  if this imports, the file is back to the state before the bad insert')