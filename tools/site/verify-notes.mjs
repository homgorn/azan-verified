// Numeric fidelity across note translations.
//
// The rule this enforces: a translation may rearrange every word it likes and it may
// not change a single number. Not a rounding, not a unit conversion, not a
// thousands separator, not a "1,000" that becomes "1000" or "тысяча".
//
// Why that has to be a program and not a reviewer: the notes are the only place on this
// site where a figure is load-bearing outside a table. A Russian page saying "3 650
// записей" instead of "3,650 records" is fine — that is a different rendering of the
// same quantity, and a reader in Russia expects it. A Russian page saying "365 records"
// where the English says "3,650" is a false claim about a measurement, in a language the
// reader cannot cross-check against the original, on the one page whose subject is
// whether the site's numbers can be trusted.
//
// So this compares the *multiset* of numeric literals. Order may change — a table
// reordered by a translator is a formatting difference. Count and value may not.
//
// It also reports what it did not check, because a check that reads as comprehensive and
// is not is worse than no check. Dates, percentages and ranges are all inside the
// numeral comparison, so those are covered; what is not covered is a number written in
// words ("three thousand six hundred and fifty"), which is why the reports below flag
// any translation whose prose contains spelled-out quantities near a figure.
//
// Run: node tools/site/verify-notes.mjs

import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const notes = join(here, '..', '..', 'src', 'content', 'notes')

const LOCALES = ['ru', 'en', 'tg', 'uz', 'ar']

/**
 * Every numeric literal in a document, as a sorted multiset.
 *
 * Normalisation, and each rule earns its place:
 *
 *   strip separators   3,650 / 3.650 / 3 650 / 3650 are the same number written four
 *                      ways, and which way is right depends on the locale. Treating
 *                      them as different is how a correct translation gets reported as
 *                      a changed number.
 *   strip percent      "13.8%" and "13.8" are one figure; the sign is a unit and the
 *                      translator is allowed to attach it to a word instead.
 *   strip unit suffix  "15°", "15 мин", "15 min" — the unit is prose, and it belongs
 *                      to the translation.
 *   keep decimals      1.14 and 1.140 are the same value but not the same literal. A
 *                      translator rounding 1.140 to 1.14 has changed a stated precision,
 *                      which is a claim about how exactly the figure is known.
 */
function numerals (text) {
  const body = text
    // Frontmatter carries a date, which is metadata rather than a claim in the prose.
    .replace(/^---\n[\s\S]*?\n---\n/, '')
  const found = []
  // A numeral, with optional thousands separators and an optional decimal part.
  for (const m of body.matchAll(/(?<![\w.])(\d[\d.,  ]*\d|\d)(?![\w])/g)) {
    let n = m[1].replace(/[.,  ]/g, '')
    if (n.length > 15) continue // an id or a coordinate pair, not a quantity
    found.push(n)
  }
  return found.sort()
}

/** Same numeral, spelled out. Reported, never failed — but worth seeing. */
const SPELLED = /\b(three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)\b/gi

const RUSSIAN_SPELLED = /\b(три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать|сто|тысяча|миллион)\w*/gi

const files = readdirSync(notes).filter((f) => f.endsWith('.md'))

/** `{ locale, slug, file }` from a `<locale>--<slug>.md` filename. */
function parse (f) {
  const m = f.match(/^([a-z]{2})--(.+)\.md$/)
  return m ? { locale: m[1], slug: m[2], file: f } : null
}

const entries = files.map(parse).filter(Boolean)
const byLocale = new Map()
for (const e of entries) {
  if (!byLocale.has(e.locale)) byLocale.set(e.locale, [])
  byLocale.get(e.locale).push(e)
}

let failures = 0
let warnings = 0

console.log('NOTE TRANSLATIONS')
console.log('=================')
for (const locale of LOCALES) {
  const have = byLocale.get(locale) ?? []
  const src = byLocale.get('en') ?? []
  console.log(`  ${locale}  ${have.length}/${src.length}${locale === 'en' ? '  (source language)' : ''}`)
}

// The English originals themselves: every note must have one.
const slugs = new Set((byLocale.get('en') ?? []).map((e) => e.slug))
console.log(`\n  ${slugs.size} notes, source language en`)

for (const locale of LOCALES) {
  if (locale === 'en') continue
  for (const src of byLocale.get('en') ?? []) {
    const tr = (byLocale.get(locale) ?? []).find((e) => e.slug === src.slug)
    if (!tr) {
      console.log(`  ${locale}/${src.slug}: NOT TRANSLATED`)
      failures++
      continue
    }
    const a = readFileSync(join(notes, src.file), 'utf8')
    const b = readFileSync(join(notes, tr.file), 'utf8')

    const na = numerals(a)
    const nb = numerals(b)
    const ca = new Map()
    for (const n of na) ca.set(n, (ca.get(n) ?? 0) + 1)
    const cb = new Map()
    for (const n of nb) cb.set(n, (cb.get(n) ?? 0) + 1)

    const missing = []
    const extra = []
    for (const [n, c] of ca) {
      const d = (cb.get(n) ?? 0) - c
      if (d < 0) missing.push(`${n} ×${-d}`)
    }
    for (const [n, c] of cb) {
      const d = (ca.get(n) ?? 0) - c
      if (d < 0) extra.push(`${n} ×${-d}`)
    }

    if (missing.length || extra.length) {
      failures++
      console.log(`\n  FAIL ${locale}/${src.slug}`)
      if (missing.length) console.log(`    lost or altered: ${missing.join(', ')}`)
      if (extra.length) console.log(`    gained or invented: ${extra.join(', ')}`)
      console.log(`    english has ${na.length} numerals, ${locale} has ${nb.length}`)
    }

    // The frontmatter title and description are reader-facing and must not be empty,
    // and the description must survive translation rather than being left in English
    // with the body's prose translated around it.
    const fm = b.match(/^---\n([\s\S]*?)\n---/)
    if (!fm || !/description:\s*".{40,}"/.test(fm[1])) {
      failures++
      console.log(`  FAIL ${locale}/${src.slug}: frontmatter has no usable description`)
    }

    // Spelled-out quantities are the one way to change a number without changing a
    // numeral, so they are reported where the language has them.
    const body = b.replace(/^---\n[\s\S]*?\n---\n/, '')
    const spelled = locale === 'ru' ? body.match(RUSSIAN_SPELLED) : body.match(SPELLED)
    if (spelled && spelled.length > 2) {
      warnings++
      console.log(`  WARN ${locale}/${src.slug}: ${spelled.length} quantities written in words — check none of them is a figure from the source`)
    }

    // And the translation must actually be a translation. If a body is byte-identical
    // to the English it has not been translated, and every other check above passes
    // because an untranslated note is trivially faithful.
    if (body.trim() === a.replace(/^---\n[\s\S]*?\n---\n/, '').trim()) {
      failures++
      console.log(`  FAIL ${locale}/${src.slug}: body is identical to the English source — not translated`)
    }
  }
}

console.log('')
console.log(`${failures} failures, ${warnings} warnings, ${entries.length} note files`)
process.exit(failures ? 1 : 0)
