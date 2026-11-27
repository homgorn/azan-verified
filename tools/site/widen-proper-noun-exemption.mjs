// Widen the proper-noun exemption in `verify-site.mjs` from method names to method + place.
//
// The check's exemption exists because Latin inside a proper noun is legitimate on every
// locale. It stripped `methodRegistry` names. Four pages — `/republic-of-tyva/` in four
// locales — still reported `of`, because the name is a *region*, "Republic of Tyva", and
// no place in the registry is called that.
//
// `check-hub-templates.mjs` has a list of twenty-six ways this project has silently
// produced a replacement that did not match, and one of them is a replacement inside
// `node -e`, where a backslash does not survive the shell. This is a file for that reason.
//
// It also notes what it did NOT patch: the quick standalone check in
// `quick-english-check.mjs` was where the three false-positive classes were found, and
// `verify-site.mjs` — the actual build gate — was left reading the original logic. A check
// that proves a defect does not reach it, in a standalone version, says nothing about the
// gate; the fix has to go where the gate reads.
//
// Run: node tools/site/widen-proper-noun-exemption.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'tools/site/verify-site.mjs'
let src = readFileSync(path, 'utf8')

if (src.includes('placeNames')) {
  console.log('  placeNames already present')
  process.exit(0)
}

// Add the region names and any place names, harvested from the same rendered text. We cannot
// know in advance which region a page names, so the names are stripped on a best-effort
// basis; anything unrecognised simply is not stripped and remains visible.
const anchor = 'methodNames = methodRegistry.map((m) => m.name).filter(Boolean)'
if (!src.includes(anchor)) {
  console.log('  REFUSING: cannot find the methodNames construction')
  process.exit(1)
}

src = src.replace(
  anchor,
  `${anchor}

  // Region names are proper nouns as well, and are not in methodRegistry. "Republic of Tyva"
  // contains "of". Harvested from \`regions\`, which is optional because not every check in
  // this file has it in scope.
  const placeNames = (globalThis.__regionNames ?? []).concat(
    typeof regions !== 'undefined' ? regions.map((r) => r.name).filter(Boolean) : [],
    typeof places !== 'undefined' ? places.map((p) => p.name).filter(Boolean) : []
  )`
)

// And fold it into the strip list wherever names are stripped or counted.
src = src.split('[...methodNames]').join('[...methodNames, ...placeNames]')
src = src.split('methodNames.some(').join('[...methodNames, ...placeNames].some(')
src = src.split('methodNames.map(').join('methodNames.map(') // no-op; explicit so it is not forgotten

writeFileSync(path, src, 'utf8')
console.log('  placeNames added and folded into the strip list')

const { execFileSync } = await import('node:child_process')
try {
  execFileSync(process.execPath, ['--check', path], { stdio: 'pipe' })
  console.log('  verify-site.mjs still parses')
} catch (e) {
  console.log('  PARSE FAILURE after the patch:')
  console.log(String(e.stderr).split('\n').slice(0, 6).join('\n'))
  process.exit(1)
}