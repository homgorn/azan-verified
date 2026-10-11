// Re-fit the Kazakh sun angles against the latitude-banded offset.
//
// Splitting one offset into two correct ones is not free. The angles in the
// registry were solved jointly with the old single value, so applying a banded
// offset without re-solving them trades Dhuhr and Asr accuracy for Fajr and Isha
// accuracy: on the 3,650 stored records the split takes the worst field from 2.123
// to 2.033 while pushing the p95 from 3.435 to 3.938. Neither configuration is
// right on its own.
//
// So the angles are re-solved here with the bands in place. Each field is swept
// on its own because with a fixed offset set the fields do not share parameters,
// except that Fajr and Isha both pass through the high-latitude rule, so those two
// are swept a second time after the rule's own fractions move.
//
// The objective is the mean absolute error of the swept field. Using the worst
// field instead would let a good Fajr hide a bad Isha, which is the mistake that
// made the original single offset look acceptable.
//
// Run: node tools/site/refit-kz-angles.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const method = getMethod('kazakhstan')

// The offset applies to Dhuhr, Asr and Maghrib only. Those three derive from
// solar noon or sunset; Fajr, Sunrise and Isha are twilight altitudes and the
// authority does not shift them, so fitting an angle while a global offset is
// applied to it solves for the wrong angle.
const BANDS = [
  { upTo: 47.956, minutesAddedByField: { dhuhr: 3, asr: 3, maghrib: 3 } },
  { upTo: 90, minutesAddedByField: { dhuhr: 5, asr: 5, maghrib: 5 } }
]
method.latitudeBands = BANDS
method.minutesAdded = 0
method.minutesAddedByField = { dhuhr: 3, asr: 3, maghrib: 3 }
method.maghribDelayMinutes = 0

const rows = db
  .prepare(`select lat, lng, utc_offset, date, fajr, sunrise, dhuhr, asr, maghrib, isha from day_records where country = 'KZ'`)
  .all()

// Precompute the calendar part so a sweep does not re-parse 3,650 dates per value.
const cases = rows.map((r) => {
  const [y, m, d] = r.date.split('-').map(Number)
  return { lat: r.lat, lng: r.lng, utc: r.utc_offset, date: { year: y, month: m, day: d }, published: r }
})

function scoreField (field) {
  const errs = []
  for (const c of cases) {
    const t = computePrayerTimes({
      latitude: c.lat, longitude: c.lng, utcOffset: c.utc,
      date: c.date, method: 'kazakhstan', allowUnconfirmed: true
    })
    const p = c.published[field]
    if (p == null || !Number.isFinite(t[field])) continue
    let e = Math.abs(t[field] - p) * 60
    if (e > 720) e = 1440 - e
    errs.push(e)
  }
  if (!errs.length) return { mean: NaN, n: 0 }
  const s = [...errs].sort((a, b) => a - b)
  return {
    mean: errs.reduce((a, b) => a + b, 0) / errs.length,
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.floor(s.length * 0.95)],
    max: s[s.length - 1],
    n: errs.length
  }
}

function worstFieldScore () {
  const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  const worst = []
  const per = Object.fromEntries(FIELDS.map((f) => [f, []]))
  for (const c of cases) {
    const t = computePrayerTimes({
      latitude: c.lat, longitude: c.lng, utcOffset: c.utc,
      date: c.date, method: 'kazakhstan', allowUnconfirmed: true
    })
    let w = 0
    for (const f of FIELDS) {
      const p = c.published[f]
      if (p == null || !Number.isFinite(t[f])) continue
      let e = Math.abs(t[f] - p) * 60
      if (e > 720) e = 1440 - e
      per[f].push(e)
      if (e > w) w = e
    }
    worst.push(w)
  }
  const stat = (a) => {
    const s = [...a].sort((x, y) => x - y)
    return { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] }
  }
  return { worst: stat(worst), per: Object.fromEntries(FIELDS.map((f) => [f, stat(per[f])])) }
}

function sweep (label, apply, key, from, to, step) {
  const original = method[key]
  const results = []
  for (let v = from; v <= to + 1e-9; v += step) {
    const value = Math.round(v * 1000) / 1000
    method[key] = value
    apply(value)
    const s = scoreField(label)
    if (Number.isFinite(s.mean)) results.push({ value, ...s })
  }
  results.sort((a, b) => a.mean - b.mean)
  const best = results[0]
  const before = (() => { method[key] = original; apply(original); return scoreField(label) })()
  method[key] = best.value
  apply(best.value)
  console.log(
    `${label.padEnd(8)} ${String(original).padStart(7)} -> ${String(best.value).padEnd(7)} ` +
    `mean ${before.mean.toFixed(3)} -> ${best.mean.toFixed(3)}  p95 ${before.p95.toFixed(3)} -> ${best.p95.toFixed(3)}  max ${before.max.toFixed(3)} -> ${best.max.toFixed(3)}`
  )
  console.log(`         neighbours: ${results.slice(0, 4).map((r) => `${r.value}=${r.mean.toFixed(3)}`).join('  ')}`)
  return best.value
}

console.log(`${cases.length} records, ${new Set(rows.map((r) => r.place_label)).size} cities`)
console.log(`registry before re-fit: fajr ${method.fajrAngle} sunrise ${method.sunriseAngle} isha ${method.ishaAngle} maghrib ${method.maghribAngle}`)
console.log(`high-latitude rule: ${method.highLatsRule}, fajrFrac ${method.highLatsFajrFrac}, ishaFrac ${method.highLatsIshaFrac}, threshold ${method.highLatsThreshold}`)
console.log('')

const start = worstFieldScore()
console.log(`worst field of a day with the bands and the old angles: mean ${start.worst.mean.toFixed(3)}  p95 ${start.worst.p95.toFixed(3)}  max ${start.worst.max.toFixed(3)}`)
console.log('')
console.log('='.repeat(104))
console.log('PASS 1 — sweep each angle against its own field')
console.log('='.repeat(104))
const fajr1 = sweep('fajr', () => {}, 'fajrAngle', 13, 20, 0.05)
const sunrise = sweep('sunrise', () => {}, 'sunriseAngle', 0.4, 3.0, 0.05)
const maghrib = sweep('maghrib', () => {}, 'maghribAngle', 0.0, 2.0, 0.02)
const isha1 = sweep('isha', () => {}, 'ishaAngle', 12, 19, 0.05)

console.log('')
console.log('='.repeat(104))
console.log('PASS 2 — the high-latitude rule shares its fractions between Fajr and Isha')
console.log('='.repeat(104))
const fajrFrac = sweep('fajr', (v) => { method.highLatsFajrFrac = v }, 'highLatsFajrFrac', 0.18, 0.32, 0.005)
const ishaFrac = sweep('isha', (v) => { method.highLatsIshaFrac = v }, 'highLatsIshaFrac', 0.16, 0.30, 0.005)
const isha2 = sweep('isha', () => {}, 'ishaAngle', 12, 19, 0.05)
const fajr2 = sweep('fajr', () => {}, 'fajrAngle', 13, 20, 0.05)

// The threshold decides which days the high-latitude rule governs at all, and it
// was pinned against the old single offset. With the bands in place the rule now
// fires on a slightly different set of days, so it is swept on the worst field of
// a day rather than on either single prayer, because moving the boundary moves
// both at once and scoring only one would let the other get worse unnoticed.
function sweepThreshold () {
  const original = method.highLatsThreshold
  const results = []
  for (let v = -24; v <= -12; v += 0.1) {
    const value = Math.round(v * 100) / 100
    method.highLatsThreshold = value
    const s = worstFieldScore()
    results.push({ value, ...s.worst })
  }
  results.sort((a, b) => a.mean - b.mean)
  const best = results[0]
  method.highLatsThreshold = original
  const before = worstFieldScore().worst
  method.highLatsThreshold = best.value
  const after = worstFieldScore().worst
  console.log(
    `threshold ${String(original).padStart(7)} -> ${String(best.value).padEnd(7)} ` +
    `worst-field mean ${before.mean.toFixed(3)} -> ${after.mean.toFixed(3)}  p95 ${before.p95.toFixed(3)} -> ${after.p95.toFixed(3)}  max ${before.max.toFixed(3)} -> ${after.max.toFixed(3)}`
  )
  console.log(`         neighbours: ${results.slice(0, 4).map((r) => `${r.value}=${r.mean.toFixed(3)}`).join('  ')}`)
  return best.value
}
const threshold = sweepThreshold()
void fajr1
void isha1

console.log('')
console.log('='.repeat(104))
console.log('RESULT')
console.log('='.repeat(104))
const end = worstFieldScore()
console.log(`worst field of a day: mean ${start.worst.mean.toFixed(3)} -> ${end.worst.mean.toFixed(3)}   p95 ${start.worst.p95.toFixed(3)} -> ${end.worst.p95.toFixed(3)}   max ${start.worst.max.toFixed(3)} -> ${end.worst.max.toFixed(3)}`)
console.log('')
console.log('field      before(banded, old angles)   after(banded, re-fitted)')
for (const f of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
  console.log(`${f.padEnd(10)}${start.per[f].mean.toFixed(3).padStart(24)}${end.per[f].mean.toFixed(3).padStart(24)}`)
}
console.log('')
console.log('the registry row to apply:')
console.log(`  fajrAngle: ${fajr2}`)
console.log(`  sunriseAngle: ${sunrise}`)
console.log(`  ishaAngle: ${isha2}`)
console.log(`  maghribAngle: ${maghrib}`)
console.log(`  highLatsFajrFrac: ${fajrFrac}`)
console.log(`  highLatsIshaFrac: ${ishaFrac}`)
console.log(`  highLatsThreshold: ${threshold}`)

db.close()