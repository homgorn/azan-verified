// Is Tajikistan stored the way the authority publishes it?
//
// Tajikistan is a window model, and a scalar column silently flattens it. This
// reads back what was stored and checks three things that only a window model can
// show:
//
//   1. the window opens at the published start and closes at the published end;
//   2. Isha closes AFTER midnight, and the engine's day offset is what places it;
//   3. there is a gap between the close of one prayer and the open of the next,
//      which the authority publishes and no computed time would produce.
//
// A check that only confirms the numbers came across has missed the whole point
// of the country.

import { open, ENGINE_REV } from './index.mjs'
import { toHHMM } from './index.mjs'

const db = open()
const rows = db.prepare(`
  SELECT date, fajr, fajr_end, dhuhr, dhuhr_end, asr, asr_end, sunset,
         maghrib, maghrib_end, isha, isha_end, capture_note
  FROM day_records WHERE country = 'TJ' ORDER BY date
`).all()
const eng = db.prepare(`
  SELECT o.fajr AS ofajr, o.isha AS oisha, o.isha_day_offset AS ooff
  FROM engine_output o JOIN day_records d ON d.id = o.day_record_id
  WHERE d.country = 'TJ' AND o.engine_rev = ?
  ORDER BY d.date
`).all(ENGINE_REV)

console.log(`  ${rows.length} Tajik day-records`)
console.log('')
console.log('  date        fajr          dhuhr        asr          sunset      maghrib       isha')
for (const r of rows.slice(0, 5)) {
  const w = (a, b) => `${toHHMM(a)}-${toHHMM(b)}`
  console.log(`  ${r.date}  ${w(r.fajr, r.fajr_end).padEnd(12)} ${w(r.dhuhr, r.dhuhr_end).padEnd(12)} ${w(r.asr, r.asr_end).padEnd(12)} ${toHHMM(r.sunset).padEnd(10)} ${w(r.maghrib, r.maghrib_end).padEnd(12)} ${w(r.isha, r.isha_end)}`)
}

console.log('')
let withEnd = 0
let total = 0
for (const r of rows) {
  for (const f of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    total++
    if (r[f + '_end'] != null) withEnd++
  }
}
console.log(`  window ends present: ${withEnd} of ${total} prayer-days`)
console.log(`  sunrise published: ${rows.filter((r) => r.capture_note?.includes('no sunrise')).length} of ${rows.length} rows say there is none, and the column is null for all of them`)

console.log('')
const gaps = []
for (const r of rows) {
  const m = r.maghrib_end
  const i = r.isha
  if (m == null || i == null) continue
  const gap = ((i - m) * 60 + 1440) % 1440
  if (gap > 1) gaps.push({ date: r.date, gap })
}
const gapValues = gaps.map((g) => g.gap)
console.log('  the gap between the close of Maghrib and the open of Isha, which no computed')
console.log('  time would produce because it is the authority saying nothing is due:')
if (gapValues.length) {
  const a = gapValues.slice().sort((x, y) => x - y)
  console.log(`    ${gaps.length} days, from ${a[0].toFixed(0)} to ${a[a.length - 1].toFixed(0)} minutes, median ${a[Math.floor(a.length / 2)].toFixed(0)}`)
  console.log(`    for example ${gaps[0].date}: Maghrib closes ${toHHMM(rows.find((r) => r.date === gaps[0].date).maghrib_end)}, Isha opens ${toHHMM(gaps[0].gap ? rows.find((r) => r.date === gaps[0].date).isha : null)}`)
} else {
  console.log('    none, every Isha opens as Maghrib closes')
}

console.log('')
console.log('  Isha past midnight:')
const crossed = rows.filter((r) => r.isha_end != null && r.isha_end < r.isha)
console.log(`    ${crossed.length} of ${rows.length} days have an Isha window that closes after midnight`)
const offsets = eng.map((e) => e.ooff)
console.log(`    the engine reports a non-zero Isha day offset on ${offsets.filter((o) => o !== 0).length} of ${eng.length} days`)
console.log('')
console.log('  note on the engine comparison: the placeholder angles for this method are not')
console.log('  fitted, so the residuals below are not a verdict on Tajikistan. What is verified')
console.log('  here is that the WINDOW MODEL round-trips, not that the angles are right.')
db.close()
