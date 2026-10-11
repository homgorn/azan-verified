// Find why `src/lib/strings.mjs` fails to parse at `tagline` while its braces balance.
//
// Written to a file rather than passed with `node -e`, because every shell this runs
// under mangles backslashes in a regex, and a diagnostic that lies about backslashes is
// worse than none.
//
// Run: node tools/site/diag-strings.mjs

import { readFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const src = readFileSync(path, 'utf8')
const lines = src.split(/\r?\n/)

// Walk the file as a lexer: code, single-quote string, template, line comment, block
// comment. Report every string and comment that is still open at end of line.
const OPEN = { code: null }

const state = { mode: 'code', quote: null }

for (let i = 0; i < lines.length; i++) {
  const line = lines[i]
  let j = 0
  while (j < line.length) {
    const c = line[j]
    const next = line[j + 1]

    if (state.mode === 'lineComment') break

    if (state.mode === 'blockComment') {
      if (c === '*' && next === '/') { state.mode = 'code'; j += 2; continue }
      j++
      continue
    }

    if (state.mode === 'string') {
      if (c === '\\') { j += 2; continue }
      if (c === state.quote) { state.mode = 'code'; state.quote = null; j++; continue }
      j++
      continue
    }

    // code
    if (c === '/' && next === '/') { state.mode = 'lineComment'; break }
    if (c === '/' && next === '*') { state.mode = 'blockComment'; j += 2; continue }
    if (c === "'" || c === '"' || c === '`') { state.mode = 'string'; state.quote = c; j++; continue }
    j++
  }

  // A block comment or string that spans a line is legal for `*/`-terminated blocks and
  // for templates, but a single- or double-quoted string that runs to end of line is a
  // syntax error unless the line ends with a continuation.
  if (state.mode === 'string' && state.quote !== '`') {
    if (!line.endsWith('\\')) {
      console.log(`  UNTERMINATED ${state.quote} string opened on or before line ${i + 1}:`)
      console.log(`    ${line.slice(0, 110)}`)
      state.mode = 'code'
      state.quote = null
    }
  }
  if (state.mode === 'lineComment') state.mode = 'code'
}

console.log(`\n  final lexer state: ${state.mode}${state.quote ? ` (${state.quote})` : ''}`)

// And the same region printed with ASCII punctuation visible.
console.log('\n  lines 944..980, non-ASCII replaced by ·')
for (let i = 943; i < Math.min(980, lines.length); i++) {
  const vis = [...lines[i]].map((ch) => (ch.codePointAt(0) < 32 || ch.codePointAt(0) > 126 ? '·' : ch)).join('')
  console.log(`  ${String(i + 1).padStart(5)}  ${vis}`)
}