// Which Murmansk field is 89 minutes out, and is the data or the engine at fault?
//
// Murmansk is the hardest city in the set. It is the one where the sun fails to
// set, where azan.su publishes rows that no latitude permits, and where the
// previous-sunset Maghrib fallback was fitted. A large residual there has three
// possible causes and they need separating: the fallback, a corrupt row, or the
// engine.
//
// The engine is the thing under test, so it cannot be the explanation by
// assumption. The published row is compared field by field, and where the engine
// and the authority disagree by more than the tolerance the day is examined on its
// own terms.

import { open } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

const rows = db.prepare(`
  SELECT d.date, d.place_label, ${FIELDS.map((f) => `d.${f} AS auth_${f}`).join(', ')},
         ${FIELDS.map((f) => `o.${f} AS our_${f}`).join(', ')},
         ${FIELDS.map((f) => `r.${f}_delta AS ${f}`).join(', ')}
  FROM residuals r
  JOIN day_records d ON d.id = r.day_record_id
  JOIN engine_output o ON o.id = r.day_record_id
  WHERE d.country = 'RU' AND d.place_label = 'murmansk'
  ORDER BY d.date
`).all()

console.log(`  ${rows.length} Murmansk day-records, ${rows[0].date} to ${rows[rows.length - 1].date}`)
console.log('')
console.log('  per field:')
for (const f of FIELDS) {
  const v = rows.map((r) => r[f]).filter(Number.isFinite).map(Math.abs)
  const a = v.sort((x, y) => x - y)
  console.log(`    ${f.padEnd(8)} n=${String(a.length).padStart(3)}  mean ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2).padStart(6)}  p95 ${a[Math.floor(a.length * 0.95)].toFixed(2).padStart(6)}  max ${a[a.length - 1].toFixed(2).padStart(7)}`)
}

const worst = rows.slice().sort((a, b) => Math.max(...FIELDS.map((f) => Math.abs(b[f] ?? 0))) - Math.max(...FIELDS.map((f) => Math.abs(a[f] ?? 0)))).slice(0, 5)
console.log('')
console.log('  the five worst days, in full:')
for (const r of worst) {
  console.log(`    ${r.date}`)
  for (const f of FIELDS) {
    const auth = r['auth_' + f]
    const our = r['our_' + f]
    const d = r[f]
    if (auth == null) { console.log(`      ${f.padEnd(8)} not published`); continue }
    const hhmm = (v) => v == null ? 'n/a' : `${String(Math.floor(((v % 24) + 24) % 24)).padStart(2, '0')}:${String(Math.round((v * 60)) % 60).padStart(2, '0')}`
    console.log(`      ${f.padEnd(8)} authority ${hhmm(auth)}   engine ${hhmm(our)}   delta ${(d ?? 0).toFixed(2).padStart(8)} min`)
  }
}

console.log('')
console.log('  is the sun up all day on these dates? Murmansk is at 68.96 N, so the')
console.log('  polar day runs from about 18 May to 27 July. These are April dates, so')
console.log('  the sun should rise and set normally and no fallback should engage.')
const [y, m] = rows[0].date.split('-').map(Number)
const probe = computePrayerTimes({
  latitude: 68.9585, longitude: 33.0827, utcOffset: 3,
  date: { year: y, month: m, day: Number(rows[0].date.slice(8)) },
  method: 'rf', allowUnconfirmed: true, debug: true,
})
console.log('')
console.log(`  probe on ${rows[0].date}: midnight altitude ${probe.debug.midnightAltitude.toFixed(2)}, useFallback ${probe.debug.useFallback}, night length ${probe.debug.nightLength.toFixed(2)} h`)

db.close()
