// Remove the duplicated `</p>` left by the method-page warning replacement.
//
// `localise-method-template.mjs` replaced the span running from
// `<strong>These parameters are not published by the authority.</strong>` to the line ending
// `would be a stronger claim than this.` — and that span sat *inside* an existing
// `<p class="warning">`. The replacement was a complete `<p class="warning">…</p>`, so the
// original paragraph's own `</p>` was left behind:
//
//   <p class="warning">
//     {t(locale, 'methodWarning')}
//   </p>
//   </p>          <- orphaned
//
// The page still renders, because a stray end tag is dropped, so nothing complained. Only
// `check:templates` counting tags found it — which is the case for having that check.
//
// The fix is scoped: find a line that is nothing but whitespace and `</p>` where the previous
// non-blank line also closes a paragraph, and remove it. One occurrence, asserted.
//
// Run: node tools/one-offs/fix-orphan-close-p.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/pages/[locale]/method/[method].astro'
const lines = readFileSync(path, 'utf8').split('\n')

const src0 = readFileSync(path, 'utf8')
const imbalance =
  (src0.match(/<\/p>/g) ?? []).length - (src0.match(/<p[\s>]/g) ?? []).length

// Remove exactly `imbalance` orphans, not every one the heuristic finds.
//
// The heuristic — "a `</p>` whose previous non-blank line also closes a paragraph" — matches
// the orphan, and then matches a legitimate `</p>` next to it. It found two; the imbalance
// was one; removing both turned 12 open / 13 close into 12 open / 11 close. The count is
// known, so the number of edits is not a guess.
console.log(`  imbalance before: ${imbalance} extra </p>`)
if (imbalance <= 0) {
  console.log('  nothing to do')
  process.exit(0)
}

const removed = []
for (let i = 1; i < lines.length && removed.length < imbalance; i++) {
  if (lines[i].trim() !== '</p>') continue
  let j = i - 1
  while (j >= 0 && lines[j].trim() === '') j--
  if (j < 0) continue
  if (lines[j].trim() !== '</p>' && !lines[j].trim().endsWith('</p>')) continue
  removed.push(i + 1)
  lines.splice(i, 1)
  i--
}

console.log(`  removed ${removed.length} orphan </p> at line(s): ${removed.join(', ') || 'none'}`)

// Count again, the way check:templates does.
const src = lines.join('\n')
const open = (src.match(/<p[\s>]/g) ?? []).length
const close = (src.match(/<\/p>/g) ?? []).length
console.log(`  <p> ${open} open / ${close} close`)

if (open !== close) {
  console.log('  still unbalanced — not writing, so the file keeps whatever state it had')
  process.exit(1)
}

writeFileSync(path, src, 'utf8')
console.log('  written')