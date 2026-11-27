// Restore verify-site.mjs from git, then apply one change and nothing else.
//
// The previous attempt to revert an inert patch corrupted the file: it sliced at
// `src.lastIndexOf('\n\n', at)` and `src.indexOf(')', …)`, which does not reliably bracket
// the inserted text, leaving `…filter(Boolean) => p.name).filter(Boolean) : []`. Restoring
// is cheaper than unwinding, which is the argument for committing before patching.
//
// Run: node tools/site/restore-and-strip-title-case.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const path = 'tools/site/verify-site.mjs'

// 1. Restore from the committed version. Nothing in git means nothing to restore.
execFileSync('git', ['checkout', '--', path], { stdio: 'pipe' })
console.log('  restored verify-site.mjs from git')

let src = readFileSync(path, 'utf8')

// 2. One insertion, one application.
const helper = `/**
 * Strip runs of Title-Case words — proper nouns — before looking for English.
 *
 * "Republic of Tyva" contains the word "of"; "Spiritual Administration of Muslims of
 * Russia" contains it twice; a place called "In" is not the English preposition. No list is
 * needed to know a capitalised run is a name, and no list can be kept in sync with 1,642
 * places, 131 regions and five locales' spellings. Stripping first is simpler and accurate.
 */
const TITLE_CASE_RUN = /\\b[A-Z][\\w'’-]*(?:\\s+(?:of|the|and|de|du|da|al|el|le|la|van|von|bin|ibn)\\s+[A-Z][\\w'’-]*)+/g

`

const englishAt = src.indexOf('const englishIn')
if (englishAt < 0) { console.error('  REFUSING: englishIn not found'); process.exit(1) }

// Find the tokenisation line inside `englishIn`.
const rest = src.slice(englishAt)
const tokenMatch = rest.match(/const tokens = ([^\n]+)/)
if (!tokenMatch) { console.error('  REFUSING: tokenisation not found'); process.exit(1) }

console.log(`  tokenisation today: ${tokenMatch[1].trim().slice(0, 80)}`)

let tokenLine = tokenMatch[1].trim()
if (!tokenLine.includes('TITLE_CASE_RUN')) {
  tokenLine = tokenLine.replace(/\btext\b(?!\s*\.)/, "text.replace(TITLE_CASE_RUN, ' ')")
}

src = src.slice(0, englishAt) + helper + rest.slice(0, tokenMatch.index + 'const tokens = '.length) +
  tokenLine + rest.slice(tokenMatch.index + 'const tokens = '.length + tokenMatch[1].length)

writeFileSync(path, src, 'utf8')

// 3. Prove it parses AND that the change is inside `englishIn`, not merely present.
try {
  execFileSync(process.execPath, ['--check', path], { stdio: 'pipe' })
} catch (e) {
  console.error('  PARSE FAILURE:', String(e.stderr).split('\n').slice(0, 5).join('\n'))
  process.exit(1)
}

const after = readFileSync(path, 'utf8')
const inside = after.slice(after.indexOf('const englishIn'), after.indexOf('const englishIn') + 900)
console.log(`  TITLE_CASE_RUN declared: ${after.includes('const TITLE_CASE_RUN')}`)
console.log(`  applied inside englishIn: ${inside.includes('TITLE_CASE_RUN')}`)
console.log(`  no inert placeNames: ${!after.includes('placeNames')}`)
console.log('  parses')

// 4. A quick behavioural probe on the real regex, without needing the verifier.
const re = /\b[A-Z][\w'’-]*(?:\s+(?:of|the|and|de|du|da|al|el|le|la|van|von|bin|ibn)\s+[A-Z][\w'’-]*)+/g
const samples = [
  '2 places in Republic of Tyva. Times use the rf method.',
  'Spiritual Administration of Muslims of Kazakhstan · hanafi',
  'a fully translated page with no proper noun at all'
]
console.log('\n  behaviour probe:')
for (const s of samples) console.log(`    ${JSON.stringify(s.slice(0, 55))}\n      -> ${JSON.stringify(s.replace(re, ' ').replace(/\s+/g, ' ').trim().slice(0, 60))}`)