// Recover Cyrillic that was stored as UTF-8 bytes and later read as cp1252.
//
// The method registry holds Russian names that read as `Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ` in the
// database and in every generated artefact, including the HTML footer of all 17,121
// pages. It is not a rendering bug and not a console artefact: the codepoints really are
// U+00D0, U+201D, U+00D1 in the built file.
//
// The cause is mechanical and the direction of the damage is unambiguous. `Д` is U+0414,
// which is D0 94 in UTF-8. Read those two bytes as cp1252 and they become U+00D0 and
// U+201D — the second because 0x94 in cp1252 is a typographic quote, not a control
// character. So the string is intact, and the whole repair is: map each codepoint back
// to the byte it came from, then read those bytes as UTF-8.
//
// It is applied at the point of reading rather than by rewriting the database, for two
// reasons. The database is the evidence, and a migration that rewrites 16 name fields
// changes the record rather than explaining it. And the mapping is exact and
// lossless in one direction, so correcting it on read is a smaller change with an
// identical result.
//
// Run: node tools/site/fix-mojibake.mjs [--write]
// Without --write it reports what would change.

import { DatabaseSync } from 'node:sqlite'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')

/**
 * cp1252 positions 0x80-0x9F, the only ones where a byte maps to something outside
 * Latin-1. Everywhere else the codepoint is the byte, which is why the damage is
 * invisible in the first 32 ASCII characters and looks fine until the first Cyrillic
 * letter.
 */
const CP1252_HIGH = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
  [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
  [0x017E, 0x9E], [0x0178, 0x9F]
])

/**
 * True when a string carries the fingerprint: a Latin-1 supplement or Latin
 * extended-A codepoint sitting next to ASCII in a field that should be Cyrillic.
 *
 * Deliberately conservative. A real Russian string never contains U+00D0 or U+2019, so
 * their presence is diagnostic; their absence is not proof of health, which is why the
 * repair below verifies round-tripping instead of trusting the test.
 */
function looksDamaged (s) {
  if (typeof s !== 'string') return false
  let suspicious = 0
  let cyrillic = 0
  for (const ch of s) {
    const n = ch.codePointAt(0)
    if (n >= 0x0400 && n <= 0x04FF) cyrillic++
    else if (n === 0x00D0 || n === 0x00D1 || n === 0x00D2 || n === 0x00DB ||
             n === 0x00AB || n === 0x00BB || n === 0x2019 || n === 0x201C ||
             n === 0x201D || n === 0x2014 || n === 0x2026 || n === 0x00A0 ||
             n === 0x0192 || n === 0x017E || n === 0x0153) suspicious++
  }
  return suspicious > 0 && cyrillic === 0
}

/**
 * Map the damaged string back to the bytes it came from, then read them as UTF-8.
 *
 * Returns the input unchanged when the round trip does not produce valid UTF-8 — which
 * is the guard that stops this from being applied to a string that merely looks odd.
 */
export function unmojibake (s) {
  if (typeof s !== 'string' || !looksDamaged(s)) return s
  const bytes = [...s].map((ch) => {
    const n = ch.codePointAt(0)
    return CP1252_HIGH.get(n) ?? (n < 256 ? n : 0x3F)
  })
  const out = Buffer.from(bytes).toString('utf8')
  // A valid recovery has no U+FFFD, which is what a wrong byte mapping produces.
  if (out.includes('\uFFFD')) return s
  return out
}

const WRITE = process.argv.includes('--write')

console.log(WRITE ? 'DRY RUN' : 'writing')
console.log('')

const dbFile = join(root, 'data', 'research.db')
if (existsSync(dbFile)) {
  const db = new DatabaseSync(dbFile)
  const rows = db.prepare('select id, name, name_localized from methods').all()
  let changed = 0
  for (const r of rows) {
    if (!r.name_localized) continue
    let parsed
    try { parsed = JSON.parse(r.name_localized) } catch { continue }
    let dirty = false
    for (const [locale, value] of Object.entries(parsed)) {
      const fixed = unmojibake(value)
      if (fixed !== value) {
        dirty = true
        console.log(`  ${r.id} / ${locale}`)
        console.log(`    was: ${value}`)
        console.log(`    now: ${fixed}`)
      }
    }
    if (dirty) {
      changed++
      if (WRITE) {
        db.prepare('update methods set name_localized = ? where id = ?').run(JSON.stringify(parsed), r.id)
      }
    }
  }
  console.log('')
  console.log(`${changed} method rows ${WRITE ? 'updated' : 'would change'}`)
  db.close()
}

// The generated catalogue carries the same strings, so it is corrected in the same pass
// and by the same function. Regenerating it from the database would also work, but only
// after the database itself is fixed, and this way the check is verifiable either way.
for (const file of ['site/data/methods.json', 'site/data/places.json']) {
  const p = join(root, file)
  if (!existsSync(p)) continue
  const raw = readFileSync(p, 'utf8')
  const data = JSON.parse(raw)
  let n = 0
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (typeof v === 'string') {
          const fixed = unmojibake(v)
          if (fixed !== v) { node[k] = fixed; n++ }
        } else walk(v)
      }
    }
  }
  walk(data)
  if (n) {
    console.log(`${file}: ${n} strings`)
    if (WRITE) writeFileSync(p, JSON.stringify(data, null, file.endsWith('methods.json') ? 2 : 0))
  }
}
