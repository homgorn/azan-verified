// Was adopting the new Russian high-latitude calibration justified, given that it
// was fitted on fewer records than the values it replaced?
//
// The fit adopted threshold -21, fajrFrac 0.27, ishaFrac 0.255, replacing -21.55,
// 0.26606, 0.25048. The gate was "ahead of the registry by over 0.3 minutes on the
// same days". That gate was written when the Russian data was 147 records from six
// months. The data is now 90 records from three months, including Noyabrsk, and
// the margin passed.
//
// A smaller sample fitted with a looser gate is not automatically a better
// answer. So the candidate is scored on its own merits and against the values it
// replaced, over the records that exist, and the question asked is whether the
// improvement is bigger than the disagreement between the two would be on a day
// neither has seen.

import { open } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)

const CANDIDATE = { threshold: -21, fajrFrac: 0.27, ishaFrac: 0.255 }
const REGISTRY = { threshold: -21.55, fajrFrac: 0.26606, ishaFrac: 0.25048 }

const records = db.prepare(`
  SELECT * FROM day_records WHERE method_id = 'rf' AND fajr IS NOT NULL AND isha IS NOT NULL ORDER BY date
`).all()

function score (params) {
  const per = { fajr: [], isha: [] }
  let engaged = 0
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: 'rf', allowUnconfirmed: true,
      highLatsThreshold: params.threshold, highLatsFajrFrac: params.fajrFrac, highLatsIshaFrac: params.ishaFrac,
    })
    let used = false
    for (const f of ['fajr', 'isha']) {
      if (r[f] == null || !Number.isFinite(t[f])) continue
      per[f].push(circ(t[f] - r[f]))
      if (r.debug === undefined) { /* debug is not enabled, use the residual directly */ }
    }
  }
  return per
}

// The engaged-day count comes from the engine's own predicate rather than a second
// implementation of it.
function engagedDays (params) {
  let n = 0
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: 'rf', allowUnconfirmed: true, debug: true,
      highLatsThreshold: params.threshold, highLatsFajrFrac: params.fajrFrac, highLatsIshaFrac: params.ishaFrac,
    })
    if (t.debug.useFallback) n++
  }
  return n
}

const stat = (v) => {
  const a = v.map(Math.abs).sort((x, y) => x - y)
  return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1] }
}

const c = score(CANDIDATE)
const g = score(REGISTRY)
const cAll = stat([...c.fajr, ...c.isha])
const gAll = stat([...g.fajr, ...g.isha])

console.log(`  ${records.length} Russian day-records`)
console.log('')
console.log('  parameter        engaged   meanAbs    p95     max')
console.log(`  candidate  ${String(engagedDays(CANDIDATE)).padStart(6)}  ${cAll.mean.toFixed(3).padStart(8)}  ${cAll.p95.toFixed(2).padStart(5)}  ${cAll.max.toFixed(2).padStart(5)}   threshold -21, 0.27 / 0.255`)
console.log(`  registry   ${String(engagedDays(REGISTRY)).padStart(6)}  ${gAll.mean.toFixed(3).padStart(8)}  ${gAll.p95.toFixed(2).padStart(5)}  ${gAll.max.toFixed(2).padStart(5)}   threshold -21.55, 0.26606 / 0.25048`)
console.log('')
console.log(`  the candidate is ${(gAll.mean - cAll.mean).toFixed(3)} min better per comparison, on ${cAll.n} comparisons`)

console.log('')
console.log('  per field:')
for (const f of ['fajr', 'isha']) {
  const a = stat(c[f])
  const b = stat(g[f])
  console.log(`    ${f.padEnd(5)} candidate mean ${a.mean.toFixed(3)} p95 ${a.p95.toFixed(2)} max ${a.max.toFixed(2)}`)
  console.log(`    ${''.padEnd(5)} registry  mean ${b.mean.toFixed(3)} p95 ${b.p95.toFixed(2)} max ${b.max.toFixed(2)}`)
}

// How far apart are the two parameter sets, expressed in minutes on a typical
// high-latitude night? If they differ by less than a minute in practice, adopting
// the newer one on a smaller sample is churn rather than improvement.
const nightHours = 8
console.log('')
console.log('  how far apart the two are in practice:')
for (const f of ['fajrFrac', 'ishaFrac']) {
  const d = Math.abs(CANDIDATE[f] - REGISTRY[f]) * nightHours * 60
  console.log(`    ${f.padEnd(9)} ${Math.abs(CANDIDATE[f] - REGISTRY[f]).toFixed(5)} of the night, which on an ${nightHours} hour night is ${d.toFixed(2)} minutes`)
}
const dThresh = Math.abs(CANDIDATE.threshold - REGISTRY.threshold)
console.log(`    threshold  ${dThresh.toFixed(2)} degrees of sun altitude at midnight`)

db.close()
