// Print the exact bytes of the lines this change is meant to touch.
//
// Four replacements missed, and the file turned out to be LF, so the reason is in the
// content and not the line endings. A text edit that silently matches nothing is the same
// failure as one that silently corrupts something, and both are invisible until something
// downstream stops making sense — so this prints instead of guessing.
//
// Run: node tools/site/show-month-lines.mjs

import { readFileSync } from 'node:fs'

const path = 'src/pages/[locale]/[country]/[city]/[year]/[month].astro'
const src = readFileSync(path, 'utf8')
const lines = src.split('\n')

const WANT = ['name: `Prayer times', 'const answer =', "label: 'Home'", '<caption>']

for (let i = 0; i < lines.length; i++) {
  if (!WANT.some((w) => lines[i].includes(w))) continue
  const line = lines[i]
  const indent = line.length - line.trimStart().length
  console.log(`  line ${i + 1}  indent=${indent}  crlf=${line.includes('\r')}`)
  // Printable, with the tab character shown, because a here-string once turned `t into one.
  const vis = [...line].map((ch) => {
    if (ch === '\t') return '→TAB→'
    if (ch.codePointAt(0) < 32 || ch.codePointAt(0) > 126) return '·'
    return ch
  }).join('')
  console.log(`    |${vis}|`)
  console.log(`    first 60 as codes: ${[...line.slice(0, 60)].map((c) => c.codePointAt(0)).join(',')}`)
}

console.log(`\n  total lines ${lines.length}`)
console.log(`  file contains CRLF: ${src.includes('\r\n')}`)
console.log(`  file contains lone CR: ${/[^\n]\r/.test(src)}`)