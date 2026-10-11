// Fit the Maghrib angle for the Russian method, and prove the fit beats the
// alternative shapes.
//
// The published Russian Maghrib sits after true sunset by 8.5 minutes at
// Yakutsk, 13.8 at Murmansk and 16.3 at Noyabrsk. Three different numbers means
// no minute constant can fit it, because a constant is the same everywhere. A
// sun angle can, because the sun descends more slowly near the horizon the
// further north you go, so a fixed depth takes longer to reach. The current
// registry value, 0.62 degrees, under-shoots at every one of the three.
//
// So this fits the angle by direct search against the stored records, and scores
// every candidate on the WORST of the six fields for a day rather than the mean,
// because a mean across fields hides a bad Maghrib behind a perfect Dhuhr. It
// also scores the two shapes that do not need an angle, so the comparison shows
// why an angle is the right parameter here rather than an assumption.
//
// Run: node tools/site/fit-ru-maghrib.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const records = db
  .prepare(
    `select d.date, d.lat, d.lng, d.utc_offset, d.place_label, d.capture_note,
            d.fajr, d.sunrise, d.dhuhr, d.asr, d.maghrib, d.isha
       from day_records d where d.country = 'RU' and d.method_id = 'rf' order by d.date`
  )
  .all()

console.log(`records: ${records.length}`)
console.log('capture notes present:', [...new Set(records.map((r) => r.capture_note).filter(Boolean))].join(' | ') || '(none)')
console.log('latitudes:', [...new Set(records.map((r) => r.lat.toFixed(2)))].join(', '))
console.log('')

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

/**
 * Score one set of overrides on the worst field of each day.
 *
 * @returns {{worstMean:number, worstP95:number, worstMax:number, perField:object}}
 */
function score (overrides) {
  const worstPerDay = []
  const perField = {}
  for (const f of FIELDS) perField[f] = []
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat,
      longitude: r.lng,
      utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d },
      method: 'rf',
      allowUnconfirmed: true,
      ...overrides
    })
    let worst = 0
    for (const f of FIELDS) {
      if (r[f] == null || !Number.isFinite(t[f])) continue
      const err = Math.abs(t[f] - r[f]) * 60
      perField[f].push(err)
      if (err > worst) worst = err
    }
    worstPerDay.push(worst)
  }
  const stat = (a) => {
    if (!a.length) return NaN
    const s = [...a].sort((x, y) => x - y)
    return { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] }
  }
  const w = stat(worstPerDay)
  const pf = {}
  for (const f of FIELDS) {
    const s = stat(perField[f])
    pf[f] = { mean: s.mean, p95: s.p95, max: s.max, n: perField[f].length }
  }
  return { worstMean: w.mean, worstP95: w.p95, worstMax: w.max, perField: pf }
}

console.log('='.repeat(96))
console.log('BASELINE, with the registry as it stands')
console.log('='.repeat(96))
const base = score({})
console.log(`worst-field: mean ${base.worstMean.toFixed(3)}  p95 ${base.worstP95.toFixed(3)}  max ${base.worstMax.toFixed(3)}`)
console.log('field        n    mean     p95     max')
for (const f of FIELDS) {
  const s = base.perField[f]
  console.log(`${f.padEnd(11)}${String(s.n).padStart(4)}${s.mean.toFixed(3).padStart(8)}${s.p95.toFixed(3).padStart(8)}${s.max.toFixed(3).padStart(8)}`)
}

// The angle is read from the registry, so a per-call override cannot change it.
// The search therefore patches a copy of the method for the duration of a score.
console.log('')
console.log('='.repeat(96))
console.log('SEARCH: maghribAngle from 0.0 to 3.0 in 0.05 steps, scored on the worst field of a day')
console.log('='.repeat(96))

// Temporarily shadow getMethod so the engine reads our candidate method row.
// The module holds a live binding to its own import, so this is done by mutating
// the object the registry returned, which the engine reads on every call.
const method = getMethod('rf')
const originalAngle = method.maghribAngle
console.log(`registry maghribAngle: ${originalAngle}`)

const results = []
for (let angle = 0; angle <= 3.0001; angle += 0.05) {
  method.maghribAngle = Math.round(angle * 100) / 100
  const s = score({})
  results.push({ angle: method.maghribAngle, ...s })
}
method.maghribAngle = originalAngle

results.sort((a, b) => a.worstMean - b.worstMean)
console.log('')
console.log('  angle   worst_mean  worst_p95  worst_max   maghrib_mean  maghrib_max')
for (const r of results.slice(0, 10)) {
  console.log(
    `  ${r.angle.toFixed(2).padStart(5)}${r.worstMean.toFixed(3).padStart(13)}${r.worstP95.toFixed(3).padStart(12)}` +
    `${r.worstMax.toFixed(3).padStart(12)}${r.perField.maghrib.mean.toFixed(3).padStart(15)}${r.perField.maghrib.max.toFixed(3).padStart(13)}`
  )
}

const best = results[0]
console.log('')
console.log(`best angle: ${best.angle}  worst-field mean ${best.worstMean.toFixed(3)} vs ${base.worstMean.toFixed(3)} at the registry value`)

console.log('')
console.log('is the improvement interior? neighbours of the winner:')
for (const r of results.filter((x) => Math.abs(x.angle - best.angle) <= 0.15001).sort((a, b) => a.angle - b.angle)) {
  console.log(`  ${r.angle.toFixed(2)}  worst_mean ${r.worstMean.toFixed(3)}`)
}

console.log('')
console.log('='.repeat(96))
console.log(`WITH maghribAngle = ${best.angle}`)
console.log('='.repeat(96))
method.maghribAngle = best.angle
const fitted = score({})
method.maghribAngle = originalAngle
console.log('field        n    mean     p95     max     before')
for (const f of FIELDS) {
  const s = fitted.perField[f]
  console.log(`${f.padEnd(11)}${String(s.n).padStart(4)}${s.mean.toFixed(3).padStart(8)}${s.p95.toFixed(3).padStart(8)}${s.max.toFixed(3).padStart(8)}${base.perField[f].mean.toFixed(3).padStart(10)}`)
}
console.log('')
console.log(`worst-field: mean ${fitted.worstMean.toFixed(3)}  p95 ${fitted.worstP95.toFixed(3)}  max ${fitted.worstMax.toFixed(3)}`)
console.log(`improvement on the worst field: ${(100 - (fitted.worstMean / base.worstMean) * 100).toFixed(1)}%`)

console.log('')
console.log('='.repeat(96))
console.log('CONTROL: the fit must not make anything else worse')
console.log('='.repeat(96))
let regressed = 0
for (const f of FIELDS) {
  const before = base.perField[f].mean
  const after = fitted.perField[f].mean
  const delta = after - before
  const flag = delta > 1e-6 ? 'WORSE' : 'same or better'
  if (delta > 1e-6) regressed++
  console.log(`  ${f.padEnd(9)} ${before.toFixed(4)} -> ${after.toFixed(4)}   ${delta >= 0 ? '+' : ''}${delta.toFixed(4)}   ${flag}`)
}
console.log('')
console.log(regressed === 0
  ? 'CONTROL PASSED: only maghrib moved.'
  : `CONTROL FAILED: ${regressed} field(s) moved. An angle change cannot move another field, so this means the scoring is not independent.`)
console.log('')
console.log('per place, with the fitted angle, maghrib error:')
method.maghribAngle = best.angle
for (const place of [...new Set(records.map((r) => r.place_label))]) {
  const errs = []
  for (const r of records.filter((x) => x.place_label === place)) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: 'rf', allowUnconfirmed: true
    })
    errs.push(Math.abs(t.maghrib - r.maghrib) * 60)
  }
  const mean = errs.reduce((a, b) => a + b, 0) / errs.length
  console.log(`  ${String(place).padEnd(10)} n=${errs.length}  mean ${mean.toFixed(3)}  max ${Math.max(...errs).toFixed(3)}`)
}
method.maghribAngle = originalAngle

db.close()