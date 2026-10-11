// Move the spent one-off scripts out of `tools/site/` into `tools/one-offs/`.
//
// Why bother: `tools/site/` is the pipeline, and a newcomer reading the directory sees 52
// files of which 21 are repair scripts from a single debugging session. Four of them are
// successive attempts at the same one-line edit. The README explains the split, but making
// the reader cross-reference a list to know which files not to run is the kind of thing that
// gets skipped once and then bites.
//
// Why this depth: `tools/one-offs/` is at the same depth as `tools/site/`, so every relative
// import of the form `../../src/lib/…` still resolves and the scripts remain runnable as
// archaeology. A nested `tools/site/one-offs/` would have broken all of them silently.
//
// `fix-mojibake.mjs` stays put: `build-places.mjs` references it, so it is part of the data
// step despite the name.
//
// Run: node tools/site/quarantine-one-offs.mjs

import { readdirSync, renameSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SITE = 'tools/site'
const DEST = 'tools/one-offs'

const KEEP = new Set([
  'build-places.mjs',
  'build-og.mjs',
  'build-icons.mjs',
  'fix-mojibake.mjs',
  'verify-notes.mjs',
  'verify-site.mjs',
  'timed-build.mjs',
  'check-hub-templates.mjs',
  'serve-dist.mjs'
])

if (!existsSync(DEST)) mkdirSync(DEST, { recursive: true })

const move = []
const keep = []
for (const name of readdirSync(SITE)) {
  if (!name.endsWith('.mjs')) continue
  ;(KEEP.has(name) ? keep : move).push(name)
}

console.log(`  pipeline, staying: ${keep.length}`)
for (const n of keep.sort()) console.log(`    ${n}`)
console.log(`\n  spent, moving: ${move.length}`)

for (const name of move.sort()) {
  const from = join(SITE, name)
  const to = join(DEST, name)
  if (existsSync(to)) {
    console.log(`    skip  ${name} — already in one-offs`)
    continue
  }
  renameSync(from, to)
  console.log(`    moved ${name}`)
}

// Prove the relative imports still resolve after the move, rather than trusting the depth
// argument above. A quarantined script that throws on import is a worse artefact than one
// that was never moved, because it looks runnable.
console.log('\n  import resolution after the move:')
let broken = 0
for (const name of readdirSync(DEST)) {
  if (!name.endsWith('.mjs')) continue
  const src = readFileSync(join(DEST, name), 'utf8')
  for (const m of src.matchAll(/from '(\.[^']+)'/g)) {
    const target = join(DEST, m[1])
    if (!existsSync(target)) {
      broken++
      console.log(`    BROKEN  ${name} -> ${m[1]}`)
    }
  }
}
console.log(broken === 0 ? '    all relative imports resolve' : `    ${broken} broken`)

console.log(`\n  tools/site now holds ${readdirSync(SITE).filter((f) => f.endsWith('.mjs')).length} scripts`)
console.log(`  tools/one-offs holds ${readdirSync(DEST).filter((f) => f.endsWith('.mjs')).length}`)
if (broken) process.exit(1)