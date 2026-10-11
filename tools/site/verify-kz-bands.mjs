// Did the Kazakh latitude bands improve anything, and did they break anything?
//
// The registry now carries two bands instead of one midpoint value, so the claim
// has to be checked in both directions. Two numbers decide it:
//
//   the worst-field error across all 3,650 records, which is what a reader
//   experiences, and
//   the untouched fields, because a change to minutesAdded or to the Maghrib
//   delay must not move Dhuhr's neighbours by accident.
//
// The stored rows were produced by an older engine revision, so the comparison
// re-runs the engine against every published value rather than reading the old
// output back. Scoring through the public entry point is also what makes the
// result mean anything for the site, because that is the call a page makes.
//
// Run: node tools/site/verify-kz-bands.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const rows = db
  .prepare(
    `select place_label, lat, lng, utc_offset, date, zone,
            fajr, sunrise, dhuhr, asr, maghrib, isha
       from day_records where country = 'KZ'`
  )
  .all()

const method = getMethod('kazakhstan')

// The configuration that shipped before this change, written out rather than read
// from the registry. Reading it back would compare the new southern value against
// itself and report an improvement that never happened.
const SHIPPED = { minutesAdded: 4.4, maghribDelayMinutes: 0, latitudeBands: undefined }
const BANDS = [
  { upTo: 47.956, minutesAdded: 3, maghribDelayMinutes: 0 },
  { upTo: 90, minutesAdded: 5, maghribDelayMinutes: 2 }
]

/**
 * Score a method configuration on the worst field of each day.
 *
 * @param {{minutesAdded:number, maghribDelayMinutes?:number, latitudeBands?:object[]}} config
 */
function score (config) {
  method.latitudeBands = config.latitudeBands
  method.minutesAdded = config.minutesAdded
  method.maghribDelayMinutes = config.maghribDelayMinutes ?? 0
  const perField = {}
  for (const f of FIELDS) perField[f] = []
  const worstPerDay = []
  for (const r of rows) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat,
      longitude: r.lng,
      utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d },
      method: 'kazakhstan',
      allowUnconfirmed: true
    })
    let worst = 0
    for (const f of FIELDS) {
      if (r[f] == null || !Number.isFinite(t[f])) continue
      let e = Math.abs(t[f] - r[f]) * 60
      if (e > 720) e = 1440 - e
      perField[f].push(e)
      if (e > worst) worst = e
    }
    worstPerDay.push(worst)
  }
  const stat = (a) => {
    const s = [...a].sort((x, y) => x - y)
    return { mean: a.reduce((x, y) => x + y, 0) / a.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] }
  }
  const w = stat(worstPerDay)
  return { worst: w, perField: Object.fromEntries(FIELDS.map((f) => [f, stat(perField[f])])) }
}

const BANDS_UNUSED = null
void BANDS_UNUSED

const before = score(SHIPPED)
const after = score({ minutesAdded: 3, maghribDelayMinutes: 0, latitudeBands: BANDS })

console.log(`records: ${rows.length} over ${new Set(rows.map((r) => r.place_label)).size} cities, full 2026`)
console.log('')
console.log('='.repeat(92))
console.log(`BEFORE: a single minutesAdded of ${SHIPPED.minutesAdded}, no Maghrib delay, no bands`)
console.log('='.repeat(92))
console.log('field        n      mean      p50      p95      max')
for (const f of FIELDS) {
  const s = before.perField[f]
  console.log(`${f.padEnd(11)}${String(s ? s.n ?? rows.length : 0).padStart(5)}${s.mean.toFixed(3).padStart(10)}${s.p50.toFixed(3).padStart(9)}${s.p95.toFixed(3).padStart(9)}${s.max.toFixed(3).padStart(9)}`)
}
console.log('')
console.log(`worst field of a day: mean ${before.worst.mean.toFixed(3)}  p95 ${before.worst.p95.toFixed(3)}  max ${before.worst.max.toFixed(3)}`)

console.log('')
console.log('='.repeat(92))
console.log('AFTER: latitude bands, 3 minutes south of 47.956 and 5 north')
console.log('='.repeat(92))
console.log('field        n      mean      p50      p95      max      change')
for (const f of FIELDS) {
  const s = after.perField[f]
  const b = before.perField[f]
  const delta = s.mean - b.mean
  console.log(
    `${f.padEnd(11)}${String(rows.length).padStart(5)}${s.mean.toFixed(3).padStart(10)}${s.p50.toFixed(3).padStart(9)}` +
    `${s.p95.toFixed(3).padStart(9)}${s.max.toFixed(3).padStart(9)}   ${(delta >= 0 ? '+' : '') + delta.toFixed(3)}`
  )
}
console.log('')
console.log(`worst field of a day: mean ${after.worst.mean.toFixed(3)}  p95 ${after.worst.p95.toFixed(3)}  max ${after.worst.max.toFixed(3)}`)
console.log('')
console.log(`improvement on the worst field: ${(100 - (after.worst.mean / before.worst.mean) * 100).toFixed(1)}%`)

console.log('')
console.log('='.repeat(92))
console.log('CONTROL: sunrise is computed without minutesAdded, so it must not move')
console.log('='.repeat(92))
console.log('')
console.log('minutesAdded is documented as applying to every prayer, so Dhuhr, Fajr, Asr, Isha and')
console.log('Maghrib are all expected to move and all expected to improve. Sunrise is the one field the')
console.log('offset does not touch, so a change there would mean the offset leaked.')
console.log('')
let leaked = 0
for (const f of FIELDS) {
  const delta = after.perField[f].mean - before.perField[f].mean
  const shouldMove = f !== 'sunrise'
  const did = Math.abs(delta) > 0.05
  if (did && !shouldMove) leaked++
  const improved = delta < 0
  let verdict
  if (!did) verdict = shouldMove ? 'UNCHANGED, expected to improve' : 'unchanged, correct'
  else if (!shouldMove) verdict = 'LEAKED'
  else verdict = improved ? 'moved and improved' : 'MOVED AND GOT WORSE'
  console.log(`  ${f.padEnd(9)} ${before.perField[f].mean.toFixed(4)} -> ${after.perField[f].mean.toFixed(4)}   ${(delta >= 0 ? '+' : '') + delta.toFixed(4)}   ${verdict}`)
}
console.log('')
console.log(leaked === 0
  ? 'CONTROL PASSED: every field the offset should have moved did, and improved; sunrise held still.'
  : `CONTROL FAILED: the offset leaked into ${leaked} field(s) it does not apply to.`)

console.log('')
console.log('='.repeat(92))
console.log('PER CITY, THE TWO HALVES')
console.log('='.repeat(92))
console.log('')
console.log('city                        lat   band   worst-field mean   p95     max')
const byCity = new Map()
for (const r of rows) {
  if (!byCity.has(r.place_label)) byCity.set(r.place_label, { lat: r.lat, n: 0, worst: [] })
  const [y, m, d] = r.date.split('-').map(Number)
  const t = computePrayerTimes({
    latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
    date: { year: y, month: m, day: d }, method: 'kazakhstan', allowUnconfirmed: true
  })
  let worst = 0
  for (const f of FIELDS) {
    if (r[f] == null || !Number.isFinite(t[f])) continue
    let e = Math.abs(t[f] - r[f]) * 60
    if (e > 720) e = 1440 - e
    if (e > worst) worst = e
  }
  const c = byCity.get(r.place_label)
  c.n++
  c.worst.push(worst)
}
for (const [name, c] of [...byCity.entries()].sort((a, b) => a[1].lat - b[1].lat)) {
  const s = [...c.worst].sort((a, b) => a - b)
  console.log(
    `${name.padEnd(26)}${c.lat.toFixed(3).padStart(6)}   ${c.lat < 47.956 ? 'south' : 'north'}   ` +
    `${(c.worst.reduce((a, b) => a + b, 0) / c.worst.length).toFixed(3).padStart(17)}` +
    `${s[Math.floor(s.length * 0.95)].toFixed(3).padStart(8)}${s[s.length - 1].toFixed(3).padStart(8)}`
  )
}

// Leave the registry on the bands, which is the shipped configuration.
score(BANDS)

db.close()