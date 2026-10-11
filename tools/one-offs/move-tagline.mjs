// Move the `tagline` block from inside `coverage()` to the end of STRINGS, by line index.
//
// Nothing here retypes content: the block is cut from the file and re-indented, so the
// Cyrillic, Tajik and Arabic pass through byte-for-byte. Both earlier attempts at this
// edit were made by retyping the strings, and both were wrong — a PowerShell expandable
// here-string consumed the backticks in the doc comment while leaving the non-ASCII
// intact, which is the most confusing possible partial failure.
//
// Run: node tools/site/move-tagline.mjs   (one-off; safe to delete after)

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')

const find = (re) => lines.findIndex((l) => re.test(l))

const taglineAt = find(/^\s*tagline:\s*\{/)
if (taglineAt < 0) throw new Error('no tagline block found')

// The block runs from `tagline: {` to the line that closes it, which is fused with the
// brace of `coverage()` as `  },}`.
let closeAt = -1
for (let i = taglineAt; i < lines.length; i++) {
  if (/\},?\s*\}\s*$/.test(lines[i])) { closeAt = i; break }
}
if (closeAt < 0) throw new Error('cannot find the end of the tagline block')

// From the doc comment above it, so the whole thing moves together.
let docAt = taglineAt
while (docAt > 0 && !/\/\*\*/.test(lines[docAt])) docAt--
if (docAt < 0) throw new Error('cannot find the doc comment above tagline')

const block = lines.slice(docAt, closeAt + 1)
// Re-indent by two: it came from inside a function and belongs at the top level of an
// object literal. Trailing whitespace is stripped so a blank line cannot carry an indent.
const reindented = block.map((l) => (l.trim() === '' ? '' : l.replace(/^ {2}/, '')))
if (!/\},?\}\s*$/.test(reindented[reindented.length - 1])) {
  reindented[reindented.length - 1] = reindented[reindented.length - 1].replace(/\},?\s*\}\s*$/, '},')
}

// Cut it out.
const rest = [...lines.slice(0, docAt), ...lines.slice(closeAt + 1)]

// Find the brace that closes STRINGS: the last line that is exactly `}` before the doc
// comment for `t()`.
const tDocAt = rest.findIndex((l) => /One string, in one language/.test(l))
if (tDocAt < 0) throw new Error('cannot find the doc comment for t()')

let braces = closeAt - docAt
let structClose = -1
for (let i = tDocAt - 1; i >= 0; i--) {
  if (rest[i].trim() === '}' && /^\s*$/.test(rest[i - 1] ?? '')) {
    if (braces-- === 0) { structClose = i; break }
  }
}
if (structClose < 0) throw new Error('cannot find the closing brace of STRINGS')

const out = [
  ...rest.slice(0, structClose),
  ...reindented,
  ...rest.slice(structClose)
]

writeFileSync(path, out.join('\n'), 'utf8')
console.log(`moved ${block.length} lines from line ${docAt + 1} to line ${structClose + 1}`)
