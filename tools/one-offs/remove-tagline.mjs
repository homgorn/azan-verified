// Remove the `tagline` block from STRINGS.
//
// It is being re-added with the `edit` tool instead, against a pure-ASCII anchor. The
// four scripted attempts at this one insertion all failed, and each failure mode is worth
// recording because none of them was a syntax error at the point of the edit:
//
//   * a PowerShell string index off by one, putting the block inside `coverage()`;
//   * a `.Replace(a, b, 1)` call that is Python syntax, which returns an empty array in
//     .NET — silently, so the block vanished and took `coverage()`'s closing brace with
//     it, and the resulting syntax error was 300 lines from the damage;
//   * an expandable here-string, which ate the backticks in a doc comment while leaving
//     every non-ASCII character intact;
//   * a brace counter that counted `{` inside string literals, so "STRINGS closes at
//     line 975" was a line number derived from a fiction.
//
// Run: node tools/site/remove-tagline.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split(/\r?\n/)

const start = lines.findIndex((l) => /^\s*\/\*\*$/.test(l) && false)
const tagAt = lines.findIndex((l) => /^\s*tagline:\s*\{/.test(l))

if (tagAt < 0) {
  console.log('no tagline block present')
  process.exit(0)
}

// Walk back to the `/**` that opens this block's doc comment.
let docAt = tagAt
while (docAt > 0 && !/^\s*\/\*\*\s*$/.test(lines[docAt])) docAt--

// Walk forward to the line that closes `tagline`.
let closeAt = tagAt
while (closeAt < lines.length && !/^\s*\},?\s*$/.test(lines[closeAt])) closeAt++

const out = [
  ...lines.slice(0, docAt),
  ...lines.slice(closeAt + 1)
]

writeFileSync(path, out.join('\n'), 'utf8')
console.log(`removed ${closeAt + 1 - docAt} lines (${docAt + 1}..${closeAt + 1}); file now ${out.length} lines`)
void start
