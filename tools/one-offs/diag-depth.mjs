// Count braces in CODE only, using the lexer, and report where STRINGS actually closes.
//
// The previous count treated every `{` and `}` in the file as structural, including the
// ones inside string literals. Several of this file's strings contain `{count}` and
// `{name}`, which balance, and a doc comment contains `{`, which does not. So the depth
// that count reported was fiction, and "STRINGS closes at line 975" was a line number
// derived from it.
//
// Run: node tools/site/diag-depth.mjs

import { readFileSync } from 'node:fs'

const lines = readFileSync('src/lib/strings.mjs', 'utf8').split(/\r?\n/)
let mode = 'code'
let quote = null
let depth = 0
let started = false
let stringClose = -1

for (let i = 0; i < lines.length; i++) {
  const line = lines[i]
  let j = 0
  const depthBefore = depth

  while (j < line.length) {
    const c = line[j]
    const next = line[j + 1]

    if (mode === 'lineComment') break
    if (mode === 'blockComment') {
      if (c === '*' && next === '/') { mode = 'code'; j += 2; continue }
      j++
      continue
    }
    if (mode === 'string') {
      if (c === '\\') { j += 2; continue }
      if (c === quote) { mode = 'code'; quote = null; j++; continue }
      j++
      continue
    }
    if (c === '/' && next === '/') { mode = 'lineComment'; break }
    if (c === '/' && next === '*') { mode = 'blockComment'; j += 2; continue }
    if (c === "'" || c === '"' || c === '`') { mode = 'string'; quote = c; j++; continue }
    if (c === '{') {
      if (!started && /const STRINGS/.test(line)) { started = true; }
      depth++
    } else if (c === '}') {
      depth--
      if (started && depth === 0 && stringClose < 0) stringClose = i + 1
    }
    j++
  }

  if (mode === 'lineComment') mode = 'code'

  if (i >= 900 && i <= 1000 && (line.includes('{') || line.includes('}') || /const |export /.test(line))) {
    console.log(`  ${String(i + 1).padStart(5)}  ${String(depthBefore).padStart(2)}->${String(depth).padStart(2)}  ${line.slice(0, 84).replace(/[^\x20-\x7E]/g, '·')}`)
  }
}

console.log(`\n  STRINGS closes at line ${stringClose} (code-only depth)`)
console.log(`  final depth ${depth}, lexer mode ${mode}`)
