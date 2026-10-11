// Localise the reader-facing prose of the method pages.
//
// Scope is deliberate and is recorded as backlog item B5. The verifier checks the `.answer`
// element and the `<caption>`, so those must be done for the gate to reach zero. Along with
// them this does the headings, the parameters table and the warning — everything a visitor
// reads on the way down.
//
// What is left in English is the `<dl class="evidence">` block and the "How close this lands"
// section. That is a real half-translation and it is called out in the backlog rather than
// glossed: an exact inventory is worth more than a vague "still to do".
//
// One thing is *not* translated and never will be here: `method.name`, `method.source`,
// `method.notes` and `method.highLatsRule` are registry values — the authority's own words —
// and stay Latin, as the brand and GeoNames transliterations stay Latin.
//
// Every replacement is located by a substring of the line it replaces, and the span is
// rebuilt from the file's own lines.
//
// Run: node tools/one-offs/localise-method-template.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/pages/[locale]/method/[method].astro'
const lines = readFileSync(path, 'utf8').split('\n')

let changed = 0

/** Replace whole lines whose content contains `find`, keeping indentation. */
function replaceLines (pairs, { required = true } = {}) {
  const missed = []
  for (const [find, body] of pairs) {
    const at = lines.findIndex((l) => l.includes(find))
    if (at < 0) { missed.push(find); continue }
    if (body === null) continue
    const indent = lines[at].length - lines[at].trimStart().length
    lines[at] = ' '.repeat(indent) + body
    changed++
  }
  if (missed.length) {
    for (const m of missed) console.log(`  NOT FOUND: ${JSON.stringify(m.slice(0, 70))}`)
    if (required) { console.log('  REFUSING to write: an expected line is missing'); process.exit(1) }
  }
}

/** Replace from the line containing `startIn` through the line containing `endIn`. */
function replaceSpan (startIn, endIn, replacement) {
  const from = lines.findIndex((l) => l.includes(startIn))
  if (from < 0) { console.log(`  NOT FOUND: ${JSON.stringify(startIn.slice(0, 70))}`); process.exit(1) }
  let to = from
  while (to < lines.length && !lines[to].includes(endIn)) to++
  if (to >= lines.length) { console.log(`  NO END for ${JSON.stringify(startIn.slice(0, 50))}`); process.exit(1) }
  const indent = lines[from].length - lines[from].trimStart().length
  lines.splice(from, to - from + 1, ...replacement.map((l) => (l === '' ? '' : ' '.repeat(indent) + l)))
  changed++
}

// ---------------------------------------------------------------- frontmatter
//
// `rows` is the parameters table, built as [label, value] pairs in English.
replaceSpan('const rows = [', "  ['Isha',", [
  'const rows = [',
  "  [PRAYERS[0], method.fajrAngle != null",
  "    ? t(locale, 'methodRowAngle', { angle: method.fajrAngle })",
  "    : t(locale, 'methodRowNotSet')],",
  "  [PRAYERS[1], method.sunriseAngle != null ? `${method.sunriseAngle}°` : t(locale, 'methodRowSunriseRefraction')],",
  "  [PRAYERS[2], t(locale, 'methodRowDhuhr')],",
  "  [PRAYERS[3], method.shadowFactor === 2",
  "    ? t(locale, 'methodRowAsrHanafi')",
  "    : t(locale, 'methodRowAsrShafi')],",
  "  [PRAYERS[4], method.maghribAngle != null",
  "    ? `${method.maghribAngle}°`",
  "    : method.maghribDelayMinutes != null",
  "      ? t(locale, 'methodRowMaghribDelay', { min: method.maghribDelayMinutes })",
  "      : t(locale, 'methodRowMaghribSunset')],",
  "  [PRAYERS[5], method.ishaAngle != null",
  "    ? t(locale, 'methodRowAngle', { angle: method.ishaAngle })",
  "    : method.ishaIntervalMinutes != null",
  "      ? t(locale, 'methodRowIshaDelay', { min: method.ishaIntervalMinutes })",
  "      : t(locale, 'methodRowNotSet')]",
  ']'
])

// The `['Isha', …]` line itself was folded into the block above; drop any leftover.
{
  const stale = lines.findIndex((l) => l.includes("['Isha',"))
  if (stale >= 0) { lines.splice(stale, 1); changed++ }
}

replaceLines([
  ['headline: method.name,', null],
  [
    'description: `Calculation method used for',
    "description: t(locale, 'methodJsonDescription', { countries: method.countries.join(', ') }),"
  ],
  [
    'description={`Angles, shadow factor',
    "description={t(locale, 'methodMetaDescription', { countries: method.countries.join(', '), status: method.unconfirmed ? t(locale, 'methodStatusSolved') : t(locale, 'methodStatusPublished') })}"
  ],
  ["{ label: 'Home', href: localePath(locale) },", "{ label: label(locale, 'home'), href: localePath(locale) },"]
])

// ---------------------------------------------------------------- body
replaceSpan('<p class="answer">', 'The angles below are the published parameters.', [
  '<p class="answer">',
  "  {t(locale, 'methodAnswer', { countries: method.countries.join(', '), madhhab: method.madhhab })}",
  "  {method.maxLatitude != null && t(locale, 'methodAnswerValidTo', { max: method.maxLatitude })}",
  "  {' ' + (method.unconfirmed",
  "    ? t(locale, 'methodAnswerSolved')",
  "    : t(locale, 'methodAnswerPublished'))}",
  '</p>'
])

replaceSpan('<strong>These parameters are not published by the authority.</strong>', 'would be a stronger claim than this.', [
  '<p class="warning">',
  "  {t(locale, 'methodWarning')}",
  '</p>'
])

replaceLines([
  ['<h2>The parameters</h2>', "<h2>{t(locale, 'methodHeadingParameters')}</h2>"],
  ['<caption>Each prayer as the calculation resolves it</caption>', "<caption>{t(locale, 'methodTableCaption')}</caption>"],
  // Both column headers sit on ONE line, so they cannot be replaced separately — the first
  // version looked for each and one matched, which would have silently left the other
  // English and reported success.
  [
    '<th scope="col">Prayer</th><th scope="col">Condition</th>',
    "<th scope=\"col\">{t(locale, 'methodColPrayer')}</th><th scope=\"col\">{t(locale, 'methodColCondition')}</th>"
  ],
  ['<h2>Offsets that depend on latitude</h2>', "<h2>{t(locale, 'methodHeadingLatitude')}</h2>"],
  ['<caption>Offsets by latitude band</caption>', "<caption>{t(locale, 'methodLatitudeCaption')}</caption>"],
  ['<th scope="col">Latitude</th>', "<th scope=\"col\">{t(locale, 'methodColLatitude')}</th>"],
  ['<th scope="row">up to {band.upTo}°</th>', "<th scope=\"row\">{t(locale, 'methodRowUpTo', { upTo: band.upTo })}</th>"],
  ["<td class=\"time\">{band.minutesAddedByField[f] ?? 0} min</td>", "<td class=\"time\">{t(locale, 'methodCellMin', { min: band.minutesAddedByField[f] ?? 0 })}</td>"]
])

replaceSpan('The authority applies a different offset north of', 'therefore an error in both.', [
  "{t(locale, 'methodLatitudeBody', { upTo: method.latitudeBands[0].upTo })}"
])

replaceSpan('Fajr, Sunrise and Isha are twilight altitudes', 'not closer.', [
  "{t(locale, 'methodLatitudeNote')}"
])

// ---------------------------------------------------------------- imports
{
  const hasT = /from '(\.\.\/)+lib\/strings\.mjs'/.test(lines.join('\n'))
  if (!hasT) {
    const at = lines.findIndex((l) => /^import Base from/.test(l))
    if (at < 0) { console.log('  REFUSING: no Base import to anchor on'); process.exit(1) }
    lines.splice(at, 0,
      "import { t } from '../../../../lib/strings.mjs'",
      "import { label } from '../../../../lib/i18n.mjs'"
    )
    changed += 2
    console.log('  added the t() and label() imports')
  } else {
    console.log('  imports already present')
  }
}

writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`  ${changed} replacements written`)

// Prove the file still mentions every key it uses.
const src = readFileSync(path, 'utf8')
const { STRINGS } = await import('../../src/lib/strings.mjs')
const used = [...new Set([...src.matchAll(/\bt\(locale,\s*'([A-Za-z0-9]+)'/g)].map((m) => m[1]))]
const missing = used.filter((k) => !STRINGS[k])
console.log(`  t() keys used: ${used.length}${missing.length ? `, MISSING: ${missing.join(', ')}` : ', all present'}`)
if (missing.length) process.exit(1)