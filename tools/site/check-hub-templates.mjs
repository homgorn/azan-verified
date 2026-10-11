// Confirm the two hub templates contain no English prose left, and no broken tags.
//
// Two separate failures are checked for, because both happened while making this change:
//
//   * English prose surviving in a translated page — the whole point.
//   * A replacement that consumed the opening half of a line. Twice, a rewrite keyed on
//     `>Largest: <a href=` replaced the *entire* line, so the `<a href={cityPath(…)}>` went
//     with it and the markup became a `</a>` with no `<a>`. That renders as text, not as
//     an error, which is the worst shape a broken template can take.
//
// Run: node tools/site/check-hub-templates.mjs

import { readFileSync } from 'node:fs'

const FILES = [
  'src/pages/[locale]/index.astro',
  'src/pages/[locale]/[country]/[region]/index.astro',
  // Added when the method pages were localised. It was absent from this list for the whole
  // time those pages were monolingual — the check covered the two files that had been
  // translated and was silent about the one that had not, which is the failure mode of every
  // hand-maintained list. A file that is not in this array is not checked, and nothing says
  // so.
  'src/pages/[locale]/method/[method].astro'
]

let bad = 0

for (const file of FILES) {
  const src = readFileSync(file, 'utf8')
  const name = file.split('/').pop()
  console.log(`\n  ${file}`)

  // 1. Imports.
  //
  //    `label` is checked here because it was missed once: the template used
  //    `label(locale, 'countries')` and imported only `t`, and the build failed thirteen
  //    minutes in with `ReferenceError: label is not defined` — after every country page
  //    had been written. The checker *computed* `hasLabel` on that run and printed
  //    nothing, which is the same defect as a `replace` whose result is discarded: a test
  //    that runs and does not speak is worse than no test, because it reads as a pass.
  const hasT = /from '(\.\.\/)+lib\/strings\.mjs'/.test(src)
  const usesLabel = /\blabel\(locale,/.test(src)
  const hasLabel = /import \{[^}]*\blabel\b[^}]*\} from '(\.\.\/)+lib\/i18n\.mjs'/.test(src)
  console.log(`    imports t(): ${hasT ? 'yes' : 'NO'}`)
  console.log(`    uses label(): ${usesLabel ? 'yes' : 'no'}   imports label(): ${hasLabel ? 'yes' : 'NO'}`)
  if (!hasT) { bad++; console.log('    -> t() is used in the template but not imported') }
  if (usesLabel && !hasLabel) {
    bad++
    console.log('    -> label() is used in the template but not imported; the build fails 13 minutes in')
  }

  // 2. English prose left in the markup. Only the template body, so import paths and
  //    `aria-label` attribute names do not count.
  const body = src.replace(/^---[\s\S]*?^---\n/m, '').replace(/^import .*$/gm, '')
  const ENGLISH = /\b(the|and|with|for|from|this|that|these|those|is|are|was|were|be|been|has|have|had|it|its|as|not|our|we|you|they|them|their|per|about|into|over|under|all|each|every|one|two)\b(?![-\w])/gi
  const offenders = []
  body.split('\n').forEach((line, i) => {
    // JSON-LD `@id` cross-references — `about: { '@id': …#dataset }` — are identifiers,
    // not prose, and `#dataset` reads as English to a word list. Skipped rather than
    // allowlisted by value, so a new fragment reference is skipped the same way.
    if (/(^|\W)(about|mainEntity|'@id')(\W|$)/.test(line)) return
    // Object-literal properties and JS identifiers are not prose. `from: a.windowFrom,`
    // is a key named "from", and reporting it as English trains the reader to ignore the
    // report — which is how a real finding gets missed later.
    if (/^\s*[a-z][a-zA-Z0-9_]*\s*:/.test(line)) return
    if (/^\s*(import|export|const|let|return|await)\b/.test(line)) return
    // Skip lines that are pure markup, attribute or expression.
    const text = line
      .replace(/<[^>]*>/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .trim()
    if (!text) return
    const hits = [...new Set((text.match(ENGLISH) ?? []).map((w) => w.toLowerCase()))]
    if (hits.length) offenders.push({ line: i + 1, text: text.slice(0, 90), hits })
  })
  console.log(`    english in the template body: ${offenders.length} line(s)`)
  for (const o of offenders.slice(0, 12)) {
    bad++
    console.log(`      line ${o.line}  [${o.hits.join(', ')}]  ${o.text}`)
  }

  // 3. Balanced anchors and tags.
  //
  //    Counted on a copy with comments removed. The page's own header comment names the
  //    defects this check once caught — including a literal `</p>` — so counting tags over
  //    the raw text reported one paragraph too many closed, forever, and named a line inside
  //    a comment. A checker that reports a false positive in its own documentation is worse
  //    than no count at all.
  const stripped = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')
  const opens = (stripped.match(/<a\s/g) ?? []).length
  const closes = (stripped.match(/<\/a>/g) ?? []).length
  console.log(`    <a> ${opens} open / ${closes} close`)
  if (opens !== closes) { bad++; console.log('    -> MISMATCHED anchors') }

  for (const tag of ['p', 'ul', 'li', 'div']) {
    const o = (stripped.match(new RegExp(`<${tag}[\\s>]`, 'g')) ?? []).length
    const c = (stripped.match(new RegExp(`</${tag}>`, 'g')) ?? []).length
    if (o !== c) { bad++; console.log(`    -> <${tag}> ${o} open / ${c} close`) }
  }

  // 4. Any leftover `t()` call whose key is not in the table. This is the check that would
  //    have caught a typo'd key at build time instead of at review time.
  const used = [...src.matchAll(/\bt\(locale,\s*'([A-Za-z0-9]+)'/g)].map((m) => m[1])
  const { STRINGS } = await import('../../src/lib/strings.mjs')
  const missing = [...new Set(used)].filter((k) => !STRINGS[k])
  console.log(`    t() keys used: ${[...new Set(used)].length}${missing.length ? `, MISSING: ${missing.join(', ')}` : ', all present'}`)
  if (missing.length) bad += missing.length
}

console.log(`\n  ${bad === 0 ? 'clean' : `${bad} problem(s)`}`)
process.exit(bad === 0 ? 0 : 1)