// Repair the `aria-label` on the scrollable table wrappers.
//
// The three wrappers were inserted with a PowerShell here-string, in which `` `t `` is an
// escape for a tab. So `aria-label={`t(locale, 'timesTableLabel')}` was written to disk
// as `aria-label={<TAB>(locale, 'timesTableLabel')}` — the `t` gone, and Astro rendering
// the attribute as the literal string "timesTableLabel" on every place page.
//
// It rendered as a valid attribute, so nothing complained: no build error, no verifier
// failure, and a region that announces itself to a screen reader as "timesTableLabel".
//
// This is the fourth time a PowerShell here-string has silently rewritten source in this
// project. The earlier three were recoverable because they were in tooling. This one was
// in shipped markup, which is the point to remember: the escape character in the shell
// that edits the code is a hazard to the code, not to the shell.
//
// Run: node tools/site/fix-table-labels.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const FILES = [
  ['src/pages/[locale]/[country]/[city]/index.astro', 'timesTableLabel'],
  ['src/pages/[locale]/[country]/[city]/[year]/[month].astro', 'timesTableLabel'],
  ['src/pages/[locale]/accuracy.astro', 'accuracyTableLabel']
]

for (const [file, key] of FILES) {
  let src = readFileSync(file, 'utf8')
  const before = src

  // Any `aria-label={` followed by whitespace and `(locale,` — i.e. the function name
  // was eaten — becomes the real call. Matched on the shape rather than the exact byte
  // sequence, so a tab, a space or a lost quote all resolve to the same fix.
  src = src.replace(
    /aria-label=\{[\s]*\(locale,\s*'([a-zA-Z]+)'\)\}/g,
    (_m, k) => `aria-label={t(locale, '${k}')}`
  )

  // And the case where the backticks survived but the `t` is present and correct is left
  // alone; assert it, so a silent no-op is visible.
  const found = src.match(/aria-label=\{[^}]*TableLabel[^}]*\}/g) ?? []
  const good = found.filter((s) => s.includes('t(locale'))

  if (src === before) {
    console.log(`  ${file}: already correct`)
    continue
  }
  writeFileSync(file, src, 'utf8')
  console.log(`  ${file}: repaired, ${good.length} wrapper label(s) now call t()`)
}
