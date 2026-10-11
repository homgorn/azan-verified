// A fast, standalone version of the verifier's English-in-answer check.
//
// The full verifier takes thirty minutes because it parses every page for every check. This
// reads only the `.answer` and `<caption>` out of each file, so the English check can be
// iterated in seconds instead of half an hour — which is the only reason the three defects
// below would have been found at all.
//
//   1. The method-name exemption never ran. `verify-site.mjs` imported `../src/lib/data.mjs`
//      from `tools/site/`, which resolves to `tools/src/lib/data.mjs` — a path that does not
//      exist. It was inside a `try { … } catch { }`, so the failure was silent and the
//      exemption simply did not apply. That is the second time in this project that a
//      `catch` turned a hard error into a missing feature.
//   2. ISO country codes are read as English. India is `IN`, which lowercases to `in`. Egypt is
//      `EG`, and `IN` appears in method pages as a plain country list.
//   3. Place names are split on hyphens. `Nikolayevsk-on-Amure` becomes `Nikolayevsk`, `on`,
//      `Amure`, and the `on` is an English function word inside a proper noun.
//
// None of these is a page defect. All three are defects in the check, and a check with three
// false-positive classes gets switched off rather than fixed, so they are worth naming.
//
// Run: node tools/site/quick-english-check.mjs [--verbose]

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const dist = 'dist'
const verbose = process.argv.includes('--verbose')

const ENGLISH_FUNCTION_WORDS = new Set([
  'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
  'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them',
  'their', 'if', 'then', 'than', 'so', 'such', 'per', 'via', 'about', 'into', 'over',
  'under', 'one', 'two', 'all', 'each', 'every', 'day', 'days', 'month', 'months',
  'year', 'years', 'time', 'times', 'prayer', 'prayers'
])

// ---- the registry names, from the right path this time
let methodNames = []
try {
  const mod = await import('../../src/lib/data.mjs')
  methodNames = mod.methodRegistry.map((m) => m.name).filter(Boolean)
  if (!methodNames.length) throw new Error('registry returned no names')
} catch (e) {
  console.error(`  REFUSING: no method names, so the exemption cannot be applied — ${e.message}`)
  console.error('  An exemption that silently does not apply is worse than none.')
  process.exit(1)
}
console.log(`  method names loaded: ${methodNames.length}`)

// Place names, in every locale, for the same reason.
//
// Two false-positive classes came out of the first run of this check, and both are proper
// nouns:
//
//   * `Republic of Tyva` — GeoNames carries an English name for places that have one, and it
//     contains `of`.
//   * `To'rqao'rg'on`, `Oqqo'rg'on`, `G'ozg'on` — Tajik and Uzbek toponyms whose apostrophe
//     arrives as the HTML entity `&#39;`, which my tokeniser treated as a separator and so
//     split `…rg'on` into `rg` and `on`. `on` is an English function word; it is also the end
//     of a mountain range's name.
//
// The honest fix is to strip the page's own place name before looking for English, the same
// way method names are stripped. Latin in a proper noun is legitimate on every locale.
let placeNames = []
try {
  const data = await import('../../src/lib/data.mjs')
  const seen = new Set()
  for (const p of data.places) {
    const n = data.nameOf(p, 'en')?.name
    if (n && !seen.has(n)) { seen.add(n); placeNames.push(n) }
  }
  if (!placeNames.length) throw new Error('places returned no names')
} catch (e) {
  console.error(`  REFUSING: no place names — ${e.message}`)
  process.exit(1)
}
console.log(`  place names loaded: ${placeNames.length}`)

/** `&#39;` and friends, decoded, so an apostrophe inside a name stays inside the name. */
const decodeEntities = (s) =>
  s
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

const stripNames = (text) => {
  let out = text
  for (const name of [...methodNames, ...placeNames].sort((a, b) => b.length - a.length)) {
    if (out.includes(name)) out = out.split(name).join(' ')
  }
  return out
}

/**
 * Tokens, split on whitespace and sentence punctuation but **not** on hyphens, and keeping
 * anything that was already uppercase as its own token.
 *
 * `Nikolayevsk-on-Amure` must stay one token: splitting on `-` turns a proper noun into an
 * English word. `IN` must stay uppercase: it is an ISO country code, and lowercasing it
 * makes the English word "in".
 */
const tokenise = (text) =>
  text
    .split(/[\s.,;:!?()[\]{}«»„“”"'/\\|]+/)
    .map((t) => t.trim())
    .filter(Boolean)

const englishIn = (text) => {
  if (!text) return []
  const hits = new Set()
  for (const raw of tokenise(stripNames(text))) {
    if (raw.length < 2) continue
    // An all-caps token is a code: ISO country, a region code, a country-code list.
    if (raw === raw.toUpperCase() && /[A-Z]/.test(raw)) continue
    // Anything carrying an internal hyphen or capital is a proper noun.
    if (/[A-Z]/.test(raw.slice(1)) || raw.includes('-')) continue
    const lower = raw.toLowerCase()
    if (ENGLISH_FUNCTION_WORDS.has(lower)) hits.add(lower)
  }
  return [...hits]
}

// ---- walk dist
const files = []
{
  const stack = [dist]
  while (stack.length) {
    const d = stack.pop()
    let entries
    try { entries = readdirSync(d, { withFileTypes: true }) } catch { continue }
    for (const e of entries) {
      const p = join(d, e.name)
      if (e.isDirectory()) stack.push(p)
      else if (e.name.endsWith('html')) files.push(p)
    }
  }
}

const plain = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

let checked = 0
let exempted = 0
const offenders = []

for (const file of files) {
  const url = '/' + relative(dist, file).replace(/\\/g, '/').replace(/index\.html$/, '')
  if (!/^\/(ru|tg|uz|ar)\//.test(url)) continue
  const src = readFileSync(file, 'utf8')
  const answerM = src.match(/class="[^"]*\banswer\b[^"]*"[^>]*>([\s\S]*?)<\/(?:p|div|h[1-6])>/)
  const captionM = src.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i)
  const answer = answerM ? plain(decodeEntities(answerM[1])) : null
  const caption = captionM ? plain(decodeEntities(captionM[1])) : null
  checked++

  const hadMethodName = methodNames.some((n) => (answer ?? '').includes(n) || (caption ?? '').includes(n))
  if (hadMethodName) exempted++

  const words = [...englishIn(answer), ...englishIn(caption)]
  if (words.length) offenders.push({ url, words: [...new Set(words)], answer, caption, hadMethodName })
}

console.log(`\n  checked ${checked} translated pages`)
console.log(`  ${offenders.length} with English function words`)
console.log(`  ${exempted} carried the authority's own Latin name (exempt by design)`)

for (const o of offenders.slice(0, verbose ? 999 : 12)) {
  console.log(`\n  ${o.url}  —  ${o.words.join(', ')}${o.hadMethodName ? '   (method name present)' : ''}`)
  if (o.answer) console.log(`    answer : ${o.answer.slice(0, 160)}`)
  if (o.caption) console.log(`    caption: ${o.caption.slice(0, 160)}`)
}
if (offenders.length > 12 && !verbose) console.log(`\n  …and ${offenders.length - 12} more; pass --verbose`)

process.exit(offenders.length ? 1 : 0)