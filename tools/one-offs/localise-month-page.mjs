// Localise the four English sentences on the month page.
//
// It carries 8,210 addresses and all four of these were English template literals sitting
// on a page whose every other word was translated:
//
//   name: `Prayer times, ${named.name}, ${monthTitle}`
//   description: `Every prayer time for ${named.name} in ${monthTitle}, by local civil day.`
//   `… ${monthName(locale, year, month)} ${year} in ${named.name}: … on the ${…}th.`
//   <caption>{monthTitle}, {label(locale, 'localTime')} in {place.timezone}</caption>
//
// plus a literal `Home` breadcrumb that appears on every page of the site.
//
// The answer sentence is the expensive one: it is the single line a reader reads first and
// the single line an answer engine is meant to parse, and it rendered as
// `октябрь 2026 in Almaty: Фаджр 04:31, … Иша 18:53 on the 01th.` — not Russian, and with
// an English ordinal suffix on a zero-padded number, which is not a date in any language.
//
// Written as a script rather than as edits because the file's line endings are CRLF, and a
// replacement string carrying LF will not match CRLF text — which is exactly what happened
// when the same change was attempted with a text edit.
//
// Run: node tools/site/localise-month-page.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/pages/[locale]/[country]/[city]/[year]/[month].astro'
let src = readFileSync(path, 'utf8')

const EOL = src.includes('\r\n') ? '\r\n' : '\n'
console.log(`  line endings: ${EOL === '\r\n' ? 'CRLF' : 'LF'}`)

// Indentation is taken from the file rather than guessed. An earlier attempt at this
// change matched nothing because the search strings carried 4/2/6 spaces where the file
// has 2/0/4 — a dump that printed its own column padding was read as if it were the
// source's. Matching on exact indentation is fine as long as it is the source's.
const edits = [
  {
    what: 'Dataset name and description',
    from: `  name: \`Prayer times, \${named.name}, \${monthTitle}\`,
    description: \`Every prayer time for \${named.name} in \${monthTitle}, by local civil day.\`,`,
    to: `  name: t(locale, 'monthJsonName', { name: named.name, month: monthTitle }),
  description: t(locale, 'monthJsonDescription', { name: named.name, month: monthTitle }),`
  },
  {
    what: 'the answer sentence',
    from: `const answer = \`\${monthName(locale, year, month)} \${year} in \${named.name}: \${PRAYERS[0]} \${first.fajr}, \${PRAYERS[1]} \${first.sunrise}, \${PRAYERS[2]} \${first.dhuhr}, \${PRAYERS[3]} \${first.asr}, \${PRAYERS[4]} \${first.maghrib}, \${PRAYERS[5]} \${first.isha} on the \${first.date.slice(8)}th.\``,
    to: `/*
 * The answer sentence, assembled from strings rather than written here.
 *
 * It was one English template literal with translated prayer names spliced into it. Every
 * word of grammatical weight now lives in \`strings.mjs\`, so the claim-surface coverage
 * check covers this sentence the same way it covers the evidence block, and a missing
 * translation shows up as a missing string instead of as a plausible-looking page.
 *
 * The day phrase is a whole phrase per language rather than a suffix, because the five do
 * not agree on its shape: English needs 1st/2nd/3rd/4th, Russian 1-го, Tajik рӯзи 1,
 * Uzbek 1-kun, Arabic يوم 1.
 */
const dayNumber = Number(first.date.slice(8))
// English ordinals are irregular, and 11th/12th/13th/21st/22nd/23rd are why: the rule
// applies to the last digit unless the last two digits are 11-13. Only English uses this.
const englishOrdinal =
  dayNumber % 100 >= 11 && dayNumber % 100 <= 13
    ? 'th'
    : dayNumber % 10 === 1
      ? 'st'
      : dayNumber % 10 === 2
        ? 'nd'
        : dayNumber % 10 === 3
          ? 'rd'
          : 'th'

const dayPhrase = t(locale, 'monthDayPhrase', { day: dayNumber, ordinal: englishOrdinal })
const prayerTimes = [
  \`\${PRAYERS[0]} \${first.fajr}\`,
  \`\${PRAYERS[1]} \${first.sunrise}\`,
  \`\${PRAYERS[2]} \${first.dhuhr}\`,
  \`\${PRAYERS[3]} \${first.asr}\`,
  \`\${PRAYERS[4]} \${first.maghrib}\`,
  \`\${PRAYERS[5]} \${first.isha}\`
].join(', ')
const answer = t(locale, 'monthAnswer', {
  month: monthName(locale, year, month),
  year,
  name: named.name,
  prayers: prayerTimes,
  dayPhrase
})`
  },
  {
    what: 'the Home breadcrumb',
    from: `    { label: 'Home', href: \`/\${locale}/\` },`,
    to: `    { label: t(locale, 'breadcrumbHome'), href: \`/\${locale}/\` },`
  },
  {
    what: 'the table caption',
    from: `    <caption>\${monthTitle}, {label(locale, 'localTime')} in {place.timezone}</caption>`,
    to: `    <caption>{t(locale, 'monthCaption', { month: monthTitle, localTime: label(locale, 'localTime'), tz: place.timezone })}</caption>`
  }
]

let changed = 0
for (const edit of edits) {
  const from = edit.from.replace(/\n/g, EOL)
  const to = edit.to.replace(/\n/g, EOL)
  if (!src.includes(from)) {
    console.log(`  MISS  ${edit.what} — the source no longer reads as expected`)
    continue
  }
  if (src.includes(to)) {
    console.log(`  done  ${edit.what} — already localised`)
    continue
  }
  src = src.replace(from, to)
  changed++
  console.log(`  fixed ${edit.what}`)
}

if (changed) writeFileSync(path, src, 'utf8')
console.log(`\n  ${changed} of ${edits.length} edits applied`)