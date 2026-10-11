// Are the archived Russian rows dated correctly?
//
// The archived records say Maghrib lands 8.5 minutes after sunset at Yakutsk in
// April, 13.8 at Murmansk in April, and 16.3 at Noyabrsk in June, while the live
// September capture says 5.7 to 6.6 for all three. A 16 minute delay after
// sunset is not a delay any authority applies, so one of two things is true: the
// month label is wrong, or the rows are not what they claim to be.
//
// A wrong month label is testable. If a row printed in one month was filed under
// another, then scoring it against every month of the year should show a single
// month where the whole row set fits and the labelled month should not be that
// one. The previous session already recorded that the Wayback snapshot stamps
// were wrong and that months were identified from the published times instead,
// so this is the check that was never run against all twelve months.
//
// Run: node tools/site/ru-month-identification.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const rows = db
  .prepare(`select * from day_records where country='RU' order by place_label, date`)
  .all()

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const labels = [...new Set(rows.map((r) => r.place_label))]

console.log('='.repeat(100))
console.log('FOR EACH ARCHIVED SET, SCORE IT AGAINST EVERY MONTH OF 2026 AND SEE WHICH FITS')
console.log('='.repeat(100))

for (const label of labels) {
  const set = rows.filter((r) => r.place_label === label)
  const labelled = [...new Set(set.map((r) => r.date.slice(0, 7)))]
  const lat = set[0].lat
  const lng = set[0].lng
  const utc = set[0].utc_offset

  console.log('')
  console.log(`${label}  lat ${lat} lng ${lng} utc ${utc}`)
  console.log(`  stored as: ${labelled.join(', ')}   days in the set: ${set.length}`)
  console.log('  month   worst-field-mean   maghrib-mean   fajr-mean   dhuhr-mean   fit?')
  const scored = []
  for (let m = 1; m <= 12; m++) {
    const perField = {}
    for (const f of FIELDS) perField[f] = []
    const worst = []
    for (const r of set) {
      const day = Number(r.date.slice(8))
      const t = computePrayerTimes({
        latitude: r.lat, longitude: r.lng, utcOffset: utc,
        date: { year: 2026, month: m, day }, method: 'rf', allowUnconfirmed: true
      })
      let w = 0
      for (const f of FIELDS) {
        if (r[f] == null || !Number.isFinite(t[f])) continue
        const e = Math.abs(t[f] - r[f]) * 60
        perField[f].push(e)
        if (e > w) w = e
      }
      worst.push(w)
    }
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
    const row = {
      month: String(m).padStart(2, '0'),
      worst: mean(worst),
      maghrib: mean(perField.maghrib),
      fajr: mean(perField.fajr),
      dhuhr: mean(perField.dhuhr)
    }
    scored.push(row)
    const isLabelled = labelled.some((l) => l.endsWith(String(m).padStart(2, '0')))
    console.log(
      `  ${row.month}      ${row.worst.toFixed(3).padStart(12)}${row.maghrib.toFixed(3).padStart(16)}${row.fajr.toFixed(3).padStart(12)}` +
      `${row.dhuhr.toFixed(3).padStart(13)}   ${isLabelled ? '<- stored' : ''}`
    )
  }
  const best = [...scored].sort((a, b) => a.worst - b.worst)[0]
  const atLabel = scored.find((r) => labelled.some((l) => l.endsWith(r.month)))
  console.log('')
  console.log(`  best month: ${best.month} at ${best.worst.toFixed(3)};  stored month ${atLabel.month} at ${atLabel.worst.toFixed(3)}`)
  if (best.month !== atLabel.month) {
    console.log(`  => MISLABELLED: these rows fit ${best.month} and are filed under ${atLabel.month}.`)
  } else {
    console.log('  => The stored month is the best fit, so the month label is not the problem.')
  }
  console.log(`  note on the rows: ${[...new Set(set.map((r) => r.capture_note).filter(Boolean))].join(' | ') || '(none)'}`)
}

console.log('')
console.log('='.repeat(100))
console.log('WHAT A SINGLE COORDINATE SAYS ABOUT THE SET')
console.log('='.repeat(100))
console.log('')
for (const label of labels) {
  const set = rows.filter((r) => r.place_label === label)
  const uniq = new Set(set.map((r) => `${r.lat},${r.lng},${r.utc_offset},${r.zone}`))
  console.log(`${label}: ${set.length} rows, ${uniq.size} distinct coordinate/zone tuples, dates ${set[0].date} .. ${set[set.length - 1].date}`)
  if (uniq.size > 1) {
    for (const u of uniq) console.log(`   ${u}`)
  }
}

db.close()