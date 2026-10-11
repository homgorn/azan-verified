// Localise the two page types the verifier found in English: the locale home and the
// region hub.
//
// The verifier reported 576 pages whose answer sentence was English on a translated
// address. The strings for all of it were added by `add-hub-strings.mjs`; this rewrites the
// templates to read them, and adds the one key that script did not include.
//
// Every replacement is located by a substring of the line it replaces and the span is
// rebuilt from the file's own lines. Four separate attempts at scripted edits in this
// project failed because a hand-typed search string drifted from the source — twice on
// indentation — so nothing here depends on reproducing the original text.
//
// Run: node tools/site/localise-hub-pages.mjs

import { readFileSync, writeFileSync } from 'node:fs'

// ---------------------------------------------------------------------------
// 1. The one missing key: the accuracy clause on a region answer.
// ---------------------------------------------------------------------------
{
  const path = 'src/lib/strings.mjs'
  const lines = readFileSync(path, 'utf8').split('\n')

  if (lines.some((l) => /^ {2}regionAccuracyClause:/.test(l))) {
    console.log('  regionAccuracyClause: already present')
  } else {
    const at = lines.findIndex((l) => /^ {2}regionAnswer:/.test(l))
    if (at < 0) {
      console.log('  regionAccuracyClause: REFUSING, regionAnswer not found')
      process.exit(1)
    }
    // After regionAnswer's closing brace, which is the first `  },` at or after it.
    let close = at
    while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

    const block = [
      '',
      '  /**',
      '   * The accuracy clause appended to a region answer, and empty when the country has',
      '   * no comparable published times. Kept separate from `regionAnswer` because `t()`',
      '   * substitutes one level deep: a placeholder inside a placeholder is left in place,',
      '   * so nesting one string inside another needs two calls, and the caller has to know',
      '   * that is what it is doing.',
      '   */',
      '  regionAccuracyClause: {',
      "    en: 'Against {records} published times in this country the worst field of a day averaged {mean} minutes.',",
      "    ru: 'По {records} опубликованным временам этой страны худшее поле дня в среднем составило {mean} минуты.',",
      "    tg: 'Аз рӯи {records} вақтҳои нашршудаи ин давлат бадтарин майдони як рӯз ба мувофинат {mean} дақиқа шуд.',",
      "    uz: 'Mamlakatning {records} nashr etilgan vaqti boʻyicha bir kunlik eng yomon maydon oʻrtacha {mean} daqiqa boʻldi.',",
      "    ar: 'مقابل {records} وقتًا منشورًا في هذا البلد، بلغ أسوأ حقل في اليوم {mean} دقيقة بالمعدل.'",
      '  },'
    ]
    lines.splice(close + 1, 0, ...block)
    writeFileSync(path, lines.join('\n'), 'utf8')
    console.log(`  regionAccuracyClause: added after line ${close + 1}`)
  }
}

// ---------------------------------------------------------------------------
// 2. Helpers for the template rewrites.
// ---------------------------------------------------------------------------
/** Add an import of `t` and `label` from the right relative depth, once. */
function ensureImports (file, up) {
  let src = readFileSync(file, 'utf8')
  if (src.includes("from '" + up + "lib/strings.mjs'")) {
    console.log(`  ${file.split('/').pop()}: imports already present`)
    return
  }
  const rel = `${up}lib/`
  const add = `import { t } from '${rel}strings.mjs'\n`
  const anchor = `import Base from '${up}layouts/Base.astro'`
  if (!src.includes(anchor)) {
    console.log(`  ${file.split('/').pop()}: REFUSING, cannot find the Base import`)
    process.exit(1)
  }
  src = src.replace(anchor, `${add}${anchor}`)
  writeFileSync(file, src, 'utf8')
  console.log(`  ${file.split('/').pop()}: added the t() import`)
}

/**
 * Replace the span from the line containing `startIn` to the line containing `endIn`,
 * inclusive, with `replacement`. Throws rather than guessing if either end is missing —
 * a rewrite that silently does nothing is the failure this project has hit repeatedly.
 */
function replaceSpan (file, startIn, endIn, replacement, { required = true } = {}) {
  const lines = readFileSync(file, 'utf8').split('\n')
  const from = lines.findIndex((l) => l.includes(startIn))
  if (from < 0) {
    if (required) throw new Error(`${file}: no line contains ${JSON.stringify(startIn)}`)
    return false
  }
  let to = from
  while (to < lines.length && !lines[to].includes(endIn)) to++
  if (to >= lines.length) {
    if (required) throw new Error(`${file}: no line after ${JSON.stringify(startIn)} contains ${JSON.stringify(endIn)}`)
    return false
  }
  const indent = lines[from].length - lines[from].trimStart().length
  const pad = ' '.repeat(indent)
  lines.splice(from, to - from + 1, ...replacement.map((l) => (l === '' ? '' : pad + l)))
  writeFileSync(file, lines.join('\n'), 'utf8')
  console.log(`  ${file.split('/').pop()}: replaced lines ${from + 1}..${to + 1}`)
  return true
}

/** Replace whole lines identified by substring, keeping their indentation. */
function replaceLines (file, pairs) {
  const lines = readFileSync(file, 'utf8').split('\n')
  let n = 0
  const missed = []
  for (const [find, body] of pairs) {
    const at = lines.findIndex((l) => l.includes(find))
    if (at < 0) { missed.push(find); continue }
    if (body === null) continue
    const indent = lines[at].length - lines[at].trimStart().length
    lines[at] = ' '.repeat(indent) + body
    n++
  }
  writeFileSync(file, lines.join('\n'), 'utf8')
  if (missed.length) console.log(`  ${file.split('/').pop()}: NOT FOUND — ${missed.map((m) => JSON.stringify(m)).join(', ')}`)
  console.log(`  ${file.split('/').pop()}: ${n}/${pairs.length} lines rewritten`)
}

// ---------------------------------------------------------------------------
// 3. The region hub — 571 addresses.
// ---------------------------------------------------------------------------
const region = 'src/pages/[locale]/[country]/[region]/index.astro'
ensureImports(region, '../../../../')

replaceSpan(region, '<h1>Prayer times in {regionName}</h1>', '<h1>Prayer times in {regionName}</h1>', [
  "<h1>{t(locale, 'regionTitle', { name: regionName })}</h1>"
])

replaceSpan(region, '<p class="answer">', '</p>', [
  '<p class="answer">',
  "  {t(locale, 'regionAnswer', { places: here.length, name: regionName, seats: seats.length, method, madhhab: anchor.madhhab })}",
  '  {accuracy?.meanMinutes != null && (',
  "    <> {t(locale, 'regionAccuracyClause', { records: accuracy.verifiedRecords, mean: accuracy.meanMinutes })}</>",
  '  )}',
  '</p>'
])

replaceLines(region, [
  ['<h2>What has been checked here</h2>', "<h2>{t(locale, 'regionChecked')}</h2>"],
  ['<h2>Administrative centres</h2>', "<h2>{t(locale, 'regionSeats')}</h2>"],
  [
    'other places</h2>',
    "<h2>{t(locale, 'regionOtherPlaces', { count: ordered.length - seats.length })}</h2>"
  ],
  [
    "{p.population ? `${p.population.toLocaleString('en-GB')} people`",
    "{p.population ? t(locale, 'placePeople', { count: p.population.toLocaleString('en-GB') }) : t(locale, 'placeSeat')}"
  ],
  [
    "{p.population ? p.population.toLocaleString('en-GB') : 'settlement'}",
    "{p.population ? p.population.toLocaleString('en-GB') : t(locale, 'placeSettlement')}"
  ],
  ["{p.proof.verifiedNearby ? ' · checked nearby' : ''}", "{p.proof.verifiedNearby && <> · {t(locale, 'placeCheckedNearby')}</>}"],
  ['>All of {anchor.country}</a>', "> {t(locale, 'regionAllOf', { country: anchor.country })}</a>"],
  ['>accuracy, per country</a>', ">{t(locale, 'regionAccuracyLink')}</a>"]
])

// The checked-here paragraph is prose in the markup, so it is a span rather than a line.
replaceSpan(region, 'of {here.length} places sit within 25 km', 'which it is.', [
  '{t(locale, \'regionCheckedBody\', {',
  '    verified: verified.length,',
  '    total: here.length,',
  '    rest: here.length - verified.length',
  '  })}'
])

// ---------------------------------------------------------------------------
// 4. The locale home — 5 addresses.
// ---------------------------------------------------------------------------
const home = 'src/pages/[locale]/index.astro'
ensureImports(home, '../../')

replaceLines(home, [
  [
    '<h1>Prayer times, checked against published timetables</h1>',
    "<h1>{t(locale, 'homeTitle')}</h1>"
  ],
  ['<h2>Countries</h2>', "<h2>{label(locale, 'countries')}</h2>"],
  ['<h2>How far this has been checked</h2>', "<h2>{t(locale, 'homeChecked')}</h2>"],
  ['<h2>What this site does not do</h2>', "<h2>{t(locale, 'homeNotDo')}</h2>"],
  ['{r.count} places', "{t(locale, 'homePlaces', { count: r.count })}"],
  ['worst field of a day {r.accuracy.meanMinutes} min', " {t(locale, 'hubWorstField', { min: r.accuracy.meanMinutes })}"],
  ["<> · publishes intervals</>", "<> · {t(locale, 'hubPublishesWindows')}</>"],
  ["<> · one day of evidence</>", "<> · {t(locale, 'hubOneDayEvidence')}</>"],
  [
    'Largest: <a href=',
    "{t(locale, 'hubLargest', { name: '' })}<a href="
  ]
])

replaceSpan(home, '<p class="answer">', '</p>', [
  '<p class="answer">',
  '  {t(locale, \'homeAnswer\', {',
  '    places: places.length,',
  '    countries: countries.length,',
  '    languages: LOCALE_CODES.length,',
  '    records: totalRecords.toLocaleString(\'en-GB\'),',
  '    spots: totalSpots',
  '  })}',
  '</p>'
])

replaceSpan(home, 'Accuracy is stated per country', 'rather than averaged away.', [
  "{t(locale, 'homeCheckedBody')}"
])

replaceSpan(home, 'It does not rank a settlement', 'behind the numbers.', [
  "{t(locale, 'homeNotDoBody')}"
])

replaceSpan(home, 'Full accuracy figures, including what is <em>not</em> verified</a>',
  'Full accuracy figures, including what is <em>not</em> verified</a>', [
    "{t(locale, 'homeFullAccuracy')}</a>"
  ])

// ---------------------------------------------------------------------------
// 5. The per-country rows in the list, which are one template literal each.
// ---------------------------------------------------------------------------
replaceSpan(home, 'authority publishes intervals; our times sit inside', 'no published timetable held', [
  "    {r.accuracy",
  "      ? r.accuracy.publishesWindows",
  "        ? t(locale, 'homeRowWindows', { share: r.accuracy.windowInsideShare * 100 | 0 })",
  "        : t(locale, 'homeRowSingle', {",
  "            records: r.accuracy.verifiedRecords.toLocaleString('en-GB'),",
  '            spots: r.accuracy.verifiedSpots,',
  '            mean: r.accuracy.meanMinutes,',
  '            max: r.accuracy.worstMinutes != null ? `, max ${r.accuracy.worstMinutes}` : \'\'',
  '          })',
  "      : t(locale, 'homeRowNone')}",
  '    })}'
])

console.log('\n  done')