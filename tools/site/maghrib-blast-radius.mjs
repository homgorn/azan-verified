// Does fitting Maghrib for the three high-latitude cities break the rest of Russia?
//
// This is the blast radius check, and it exists because the two datasets disagree
// on purpose. The 90 stored day-records are Murmansk, Noyabrsk and Yakutsk, all
// above 62 degrees north, where a sun angle takes far longer to descend than it
// does in Moscow. The baseline is 2,153 pages captured from azan.su, which is
// dominated by ordinary latitudes, and the method's normal-regime angles were
// fitted against it.
//
// A single maghribAngle serves both regimes. So raising it to fit 62+ degrees
// could push every Russian city south of that off by minutes, and nothing in the
// 90 records would notice. The baseline is the only evidence that would catch it,
// so the sweep is run against both and the change is only admissible if the
// normal-regime cities do not get worse.
//
// Run: node tools/site/maghrib-blast-radius.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const baseline = JSON.parse(await readFile(join(here, '..', '..', 'baseline', 'azan-su-baseline.json'), 'utf8'))

const HIGH_LATITUDE = new Set(['murmansk', 'noyabrsk', 'yakutsk'])
const all = Object.values(baseline.cities).filter((c) => c.days?.length)
const normal = all.filter((c) => !HIGH_LATITUDE.has(c.slug))

const latOf = (c) => Number(c.coords?.lat)
const lngOf = (c) => Number(c.coords?.lng)

console.log(`baseline cities with days: ${all.length} total, ${normal.length} normal latitude, ${all.length - normal.length} high latitude (excluded)`)
const lats = normal.map(latOf).filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
console.log(`normal-latitude span: ${lats[0]?.toFixed(2)} .. ${lats[lats.length - 1]?.toFixed(2)} degrees north, median ${lats[Math.floor(lats.length / 2)]?.toFixed(2)}`)
console.log('')

const parseDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return { year: y, month: m, day: d }
}
const decimalOf = (hhmm) => {
  if (!hhmm) return null
  const [h, m] = hhmm.trim().split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return h + m / 60
}

/** Score Maghrib only, on the baseline's own published values. */
function scoreMaghrib (cities) {
  const errs = []
  let compared = 0
  for (const c of cities) {
    for (const day of c.days) {
      const published = decimalOf(day.maghrib)
      const lat = latOf(c)
      const lng = lngOf(c)
      if (published == null || !Number.isFinite(lat) || !Number.isFinite(lng)) continue
      const zone = c.coords?.timezone
      if (!zone) continue
      const offset = utcOffsetHours(zone, parseDate(day.date))
      const t = computePrayerTimes({
        latitude: lat,
        longitude: lng,
        utcOffset: offset,
        date: parseDate(day.date),
        method: 'rf',
        allowUnconfirmed: true
      })
      if (!Number.isFinite(t.maghrib)) continue
      compared++
      let e = Math.abs(t.maghrib - published) * 60
      if (e > 720) e = 1440 - e
      errs.push(e)
    }
  }
  if (!errs.length) return { n: 0 }
  const s = [...errs].sort((a, b) => a - b)
  return {
    n: compared,
    mean: errs.reduce((a, b) => a + b, 0) / errs.length,
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.floor(s.length * 0.95)],
    max: s[s.length - 1],
    over1: errs.filter((e) => e > 1).length
  }
}

const method = getMethod('rf')
const original = method.maghribAngle

console.log('='.repeat(92))
console.log('MAGHRIB SWEEP — scored separately on high latitude and on normal latitude')
console.log('='.repeat(92))
console.log('angle   high-lat n   mean     p95     max  |  normal n   mean     p95     max    >1min')
const rows = []
for (let a = 0; a <= 2.0001; a += 0.1) {
  method.maghribAngle = Math.round(a * 100) / 100
  const hi = scoreMaghrib(all.filter((c) => HIGH_LATITUDE.has(c.slug)))
  const no = scoreMaghrib(normal)
  rows.push({ angle: method.maghribAngle, hi, no })
}
for (const r of rows) {
  const mark = Math.abs(r.angle - original) < 1e-9 ? '  <- registry' : ''
  console.log(
    `${r.angle.toFixed(2).padStart(5)}` +
    `${String(r.hi.n).padStart(11)}${r.hi.mean.toFixed(3).padStart(8)}${r.hi.p95.toFixed(3).padStart(8)}${r.hi.max.toFixed(3).padStart(8)}  |` +
    `${String(r.no.n).padStart(9)}${r.no.mean.toFixed(3).padStart(8)}${r.no.p95.toFixed(3).padStart(8)}${r.no.max.toFixed(3).padStart(8)}` +
    `${String(r.no.over1).padStart(8)}${mark}`
  )
}
method.maghribAngle = original

console.log('')
console.log('='.repeat(92))
console.log('READ')
console.log('='.repeat(92))
const reg = rows.find((r) => Math.abs(r.angle - 0.62) < 0.051)
const cand = rows.find((r) => Math.abs(r.angle - 0.9) < 0.051)
if (reg && cand) {
  console.log(`registry 0.62 : high ${reg.hi.mean.toFixed(3)}  normal ${reg.no.mean.toFixed(3)}  normal >1min ${reg.no.over1}/${reg.no.n}`)
  console.log(`candidate 0.90: high ${cand.hi.mean.toFixed(3)}  normal ${cand.no.mean.toFixed(3)}  normal >1min ${cand.no.over1}/${cand.no.n}`)
  console.log('')
  const highBetter = cand.hi.mean < reg.hi.mean
  const normalWorse = cand.no.mean > reg.no.mean + 0.01
  console.log(`high latitude improves: ${highBetter ? 'yes' : 'no'}   (${reg.hi.mean.toFixed(3)} -> ${cand.hi.mean.toFixed(3)})`)
  console.log(`normal latitude worsens: ${normalWorse ? 'YES' : 'no'}   (${reg.no.mean.toFixed(3)} -> ${cand.no.mean.toFixed(3)})`)
  console.log('')
  if (highBetter && normalWorse) {
    console.log('=> The two regimes want different angles. A single maghribAngle cannot serve both,')
    console.log('   so the fix is a latitude-dependent rule, not a new constant.')
  } else if (highBetter && !normalWorse) {
    console.log('=> One angle serves both regimes. Raising it is admissible.')
  } else {
    console.log('=> The high-latitude gain does not hold up against the baseline.')
  }
}

console.log('')
console.log('per-latitude breakdown at the registry value, maghrib error by city:')
method.maghribAngle = original
const buckets = new Map()
for (const c of normal) {
  const band = Math.floor(latOf(c) / 5) * 5
  if (!buckets.has(band)) buckets.set(band, [])
  buckets.get(band).push(c)
}
console.log('  latitude band   cities   maghrib mean   p95     max')
for (const [band, list] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
  const s = scoreMaghrib(list)
  if (!s.n) continue
  console.log(`  ${String(band).padStart(9)}-${band + 5}   ${String(s.n).padStart(6)}${s.mean.toFixed(3).padStart(15)}${s.p95.toFixed(3).padStart(8)}${s.max.toFixed(3).padStart(8)}`)
}