// Undo the over-reach in `quarantine-one-offs.mjs`.
//
// That script moved 44 files out of `tools/site/`. Twenty-one were spent repair scripts
// from one debugging session, which was the intent. The other twenty-three were not: they
// are `record-site-decisions.mjs`, which maintains `decisions.tsv`, and the research fleet
// — `kz-*`, `fit-ru-maghrib`, `accuracy-by-field`, `verify-kz-final`, `refit-kz-angles` and
// the rest — which is where the 211 recorded decisions came from.
//
// The mistake was classifying by date rather than by kind: everything written in the last
// three days got swept up, and the research scripts happen to be recent because that is
// when the research was done. Recency is not evidence of being spent.
//
// This moves them back and leaves only the session's repair scripts quarantined.
//
// Run: node tools/one-offs/restore-analysis-tools.mjs

import { readdirSync, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const SITE = 'tools/site'
const DEST = 'tools/one-offs'

// Spent: written on 10-03..10-05 to repair one browser session's defects, most operating on
// keys that no longer exist. Four are successive attempts at the same one-line edit.
const SPENT = new Set([
  'add-tagline.mjs',
  'move-tagline.mjs',
  'remove-tagline.mjs',
  'fix-tagline.mjs',
  'diag-strings.mjs',
  'diag-depth.mjs',
  'fix-not-published.mjs',
  'fix-table-labels.mjs',
  'fix-stray-brace.mjs',
  'fix-footer-responsive.mjs',
  'localise-month-page.mjs',
  'localise-month-page-2.mjs',
  'show-month-lines.mjs',
  'why-missed.mjs',
  'add-hub-strings.mjs',
  'localise-hub-pages.mjs',
  'localise-home-head.mjs',
  'fix-head-strings-commas.mjs',
  'use-label-for-breadcrumbs.mjs',
  'fix-accuracy-breadcrumb.mjs',
  'quarantine-one-offs.mjs'
])

const restore = []
const keep = []
for (const name of readdirSync(DEST)) {
  if (!name.endsWith('.mjs')) continue
  ;(SPENT.has(name) ? keep : restore).push(name)
}

console.log(`  restoring to tools/site: ${restore.length}`)
for (const n of restore.sort()) console.log(`    ${n}`)

for (const name of restore) {
  const from = join(DEST, name)
  const to = join(SITE, name)
  if (existsSync(to)) {
    console.log(`    skip ${name} — already present`)
    continue
  }
  renameSync(from, to)
}

console.log(`\n  staying in tools/one-offs: ${keep.length}`)
console.log(`  tools/site now holds ${readdirSync(SITE).filter((f) => f.endsWith('.mjs')).length} scripts`)
console.log(`  tools/one-offs holds ${readdirSync(DEST).filter((f) => f.endsWith('.mjs')).length}`)

// The two that matter most are named explicitly, because if either is still quarantined the
// handoff is broken: `decisions.tsv` is the project's decision record, and the research
// scripts are where its rows came from.
for (const critical of ['record-site-decisions.mjs', 'accuracy-by-field.mjs']) {
  const where = existsSync(join(SITE, critical)) ? 'tools/site' : existsSync(join(DEST, critical)) ? 'tools/one-offs' : 'MISSING'
  console.log(`  ${critical}: ${where}`)
  if (where !== 'tools/site') process.exitCode = 1
}