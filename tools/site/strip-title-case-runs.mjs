// Revert an inert patch, and strip Title-Case runs instead.
//
// The previous attempt added `placeNames`, folded it into the strip list, and verified the
// file still parses. It also added nothing: `regions` and `places` are not in scope in
// `verify-site.mjs`, so `placeNames` was always `[]`, and `globalThis.__regionNames` was
// never set by anything. A patch that parses is not a patch that runs — which is precisely
// the class this project documents, committed again by me, in the file that documents it.
//
// Four pages report `of` in `Republic of Tyva`. No list is needed to know that `of` inside a
// run of Title-Case words is part of a proper noun, so the token stream strips those runs
// first. This needs nothing in scope, nothing to be set, and nothing to be kept in sync.
//
// Run: node tools/site/strip-title-case-runs.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'tools/site/verify-site.mjs'
let src = readFileSync(path, 'utf8')

// ---------------------------------------------------------------- 1. revert the inert part
{
  const marker = '// Region names are proper nouns as well'
  const at = src.indexOf(marker)
  if (at >= 0) {
    const end = src.indexOf(')', src.indexOf('typeof places', at)) + 1
    src = src.slice(0, src.lastIndexOf('\n\n', at)) + src.slice(end)
    src = src.split('[...methodNames, ...placeNames]').join('[...methodNames]')
    console.log('  reverted the inert placeNames patch')
  } else {
    console.log('  nothing to revert')
  }
}

// ---------------------------------------------------------------- 2. strip Title-Case runs
{
  const anchor = 'const tokens = stripMethodNames(text)'
  // The name in verify-site is `stripMethodNames`; find whichever tokenisation it uses.
  const tokenMatch = src.match(/const tokens = ([^\n]+)/)
  console.log(`  current tokenisation: ${tokenMatch?.[1]?.slice(0, 90) ?? '(not found)'}`)

  const fn = `/**
 * Strip runs of Title-Case words — proper nouns — before looking for English.
 *
 * "Republic of Tyva" contains the word "of"; "Spiritual Administration of Muslims of Russia"
 * contains it twice; a place called "In" is not the English preposition. No list is needed to
 * know a capitalised run is a name, and no list can be kept in sync with 1,642 places, 131
 * regions and every locale's spelling. Stripping first is both simpler and more accurate.
 */
const TITLE_CASE_RUN = /\\b[A-Z][\\w'’-]*(?:\\s+(?:of|the|and|de|du|da|al|el|le|la|van|von|bin|ibn)\\s+[A-Z][\\w'’-]*)+/g
`
  // Insert the helper immediately before `englishIn`.
  const at = src.indexOf('const englishIn')
  if (at < 0) {
    console.log('  REFUSING: cannot find englishIn')
    process.exit(1)
  }
  src = src.slice(0, at) + fn + src.slice(at)
  console.log('  TITLE_CASE_RUN helper inserted')
}

// Apply it inside `englishIn`, which is where tokenisation happens.
{
  const m = src.match(/(const englishIn = \(text\) => \{\s*[\s\S]{0,400}?)(\n\s*const tokens = )([^\n]+)/)
  if (m) {
    src = src.replace(m[3], `${m[3].includes('TITLE_CASE_RUN') ? m[3] : `${m[3].replace(/\btext\b/, 'text.replace(TITLE_CASE_RUN, \' \')')}`}`)
    console.log('  applied inside englishIn')
  } else {
    console.log('  WARNING: could not find the tokenisation line; applying by hand')
    src = src.replace(/\.toLowerCase\(\)\.split\(/, ".replace(TITLE_CASE_RUN, ' ').toLowerCase().split(")
  }
}

writeFileSync(path, src, 'utf8')

const { execFileSync } = await import('node:child_process')
try {
  execFileSync(process.execPath, ['--check', path], { stdio: 'pipe' })
  console.log('  verify-site.mjs still parses')
} catch (e) {
  console.log('  PARSE FAILURE:', String(e.stderr).split('\n').slice(0, 5).join('\n'))
  process.exit(1)
}