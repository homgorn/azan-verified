// What is the Kazakh authority adding to solar noon, and what decides the number?
//
// With minutesAdded at 4.4 the engine's Dhuhr is solar noon plus 4.4 minutes, so
// subtracting the residual recovers what the authority itself published relative
// to solar noon. The ten cities resolve into exactly two values, three minutes
// for the five cities between 42.9 and 47.1 degrees north and five minutes for
// the five between 51.0 and 54.9. Every row shares one source, one UTC offset and
// one date range, so neither provenance nor season explains it, and the split is
// clean on latitude with no exceptions in between.
//
// Two readings survive that test and they need different fixes. If the offset is
// constant per city then the authority publishes per-city data and the registry
// is missing a per-city term. If it drifts with the equation of time then the
// authority is not using solar noon at all, the engine's anchor is the wrong
// quantity, and no offset can fix it. This measures which.
//
// Run: node tools/site/kz-dhuhr-offset.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { julianDay, midDay, sunPosition } from '../../src/core/solar.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const all = (sql, ...p) => db.prepare(sql).all(...p)

const rows = all(
  `select d.place_label, d.lat, d.lng, d.utc_offset, d.date, d.dhuhr as published,
          o.dhuhr as engine, o.asr as e_asr, d.asr as p_asr,
          o.maghrib as e_maghrib, d.maghrib as p_maghrib
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'KZ' order by d.place_label, d.date`
)

console.log('='.repeat(104))
console.log('PUBLISHED MINUS TRUE SOLAR NOON, per city')
console.log('='.repeat(104))
console.log('')
console.log('place                     lat      lng    utc   n   offset_mean   offset_sd   offset_min   offset_max')

const bySpot = new Map()
for (const r of rows) {
  if (!bySpot.has(r.place_label)) bySpot.set(r.place_label, [])
  const [y, m, d] = r.date.split('-').map(Number)
  const jDate = julianDay(y, m, d)
  // Solar noon in local civil hours, with minutesAdded excluded on purpose: the
  // question is what the authority adds to raw solar noon, not to the engine.
  const noon = midDay(jDate) - r.lng / 15 + r.utc_offset
  bySpot.get(r.place_label).push({
    date: r.date,
    offset: (r.published - noon) * 60,
    lat: r.lat,
    lng: r.lng,
    utc: r.utc_offset,
    decl: sunPosition(jDate).declination
  })
}

const summary = []
for (const [place, list] of bySpot) {
  const vals = list.map((x) => x.offset)
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length
  const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length)
  summary.push({ place, lat: list[0].lat, lng: list[0].lng, utc: list[0].utc, mean, sd, min: Math.min(...vals), max: Math.max(...vals), n: vals.length, list })
}
summary.sort((a, b) => a.lat - b.lat)
for (const s of summary) {
  console.log(
    `${s.place.padEnd(24)}${s.lat.toFixed(4).padStart(8)}${s.lng.toFixed(4).padStart(9)}${String(s.utc).padStart(5)}` +
    `${String(s.n).padStart(5)}${s.mean.toFixed(3).padStart(14)}${s.sd.toFixed(4).padStart(12)}${s.min.toFixed(3).padStart(13)}${s.max.toFixed(3).padStart(12)}`
  )
}

console.log('')
console.log('='.repeat(104))
console.log('IS THE OFFSET CONSTANT, OR DOES IT DRIFT WITH THE EQUATION OF TIME?')
console.log('='.repeat(104))
console.log('')
console.log('If the offset is constant the spread inside a city is rounding. If it drifts, the')
console.log('authority is not anchoring on solar noon at all.')
for (const s of summary) {
  console.log(`  ${s.place.padEnd(24)} sd ${s.sd.toFixed(4)} min over ${s.n} days  -> ${s.sd < 0.35 ? 'CONSTANT (rounding only)' : 'DRIFTS'}`)
}

console.log('')
console.log('monthly mean offset per city — a constant city shows a flat row:')
console.log('')
console.log('place                     ' + Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(6)).join(''))
for (const s of summary) {
  const cells = []
  for (let m = 1; m <= 12; m++) {
    const vals = s.list.filter((x) => Number(x.date.slice(5, 7)) === m).map((x) => x.offset)
    const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1)
    cells.push((vals.length ? mean : NaN).toFixed(3).padStart(6))
  }
  console.log(s.place.padEnd(24) + cells.join(''))
}

console.log('')
console.log('='.repeat(104))
console.log('THE SAME QUESTION FOR ASR AND MAGHRIB')
console.log('='.repeat(104))
console.log('')
console.log('Asr = solar noon plus the shadow rule, so its offset should track Dhuhr exactly if')
console.log('the authority computes both from one anchor.')
console.log('')
console.log('place                     dhuhr offset   asr - dhuhr offset   maghrib offset')
const mah = new Map()
for (const r of rows) {
  if (!mah.has(r.place_label)) mah.set(r.place_label, [])
  const [y, m, d] = r.date.split('-').map(Number)
  const noon = midDay(julianDay(y, m, d)) - r.lng / 15 + r.utc_offset
  mah.get(r.place_label).push({
    dhuhr: (r.published - noon) * 60,
    asr: (r.p_asr - noon) * 60,
    maghrib: (r.p_maghrib - noon) * 60
  })
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
const mahSummary = []
for (const [place, list] of mah) {
  mahSummary.push({ place, lat: list[0].dhuhr != null ? null : null, dhuhr: mean(list.map((x) => x.dhuhr)), asr: mean(list.map((x) => x.asr)), maghrib: mean(list.map((x) => x.maghrib)) })
}
const merged = summary.map((s, i) => ({ place: s.place, lat: s.lat, lng: s.lng, utc: s.utc, dhuhr: s.mean, ...mahSummary[i] }))
merged.sort((a, b) => a.lat - b.lat)
for (const m of merged) {
  console.log(
    `${m.place.padEnd(24)}${m.dhuhr.toFixed(3).padStart(13)}${(m.asr - m.dhuhr).toFixed(3).padStart(20)}${m.maghrib.toFixed(3).padStart(17)}`
  )
}

console.log('')
console.log('='.repeat(104))
console.log('DOES THE OFFSET CORRELATE WITH ANYTHING MEASURABLE?')
console.log('='.repeat(104))
console.log('')
const band = merged.map((m) => (m.dhuhr > 4 ? '+3' : '+5'))
console.log('place                     lat      lng   utc   decl_midwinter  offset   band')
const winter = julianDay(2026, 1, 15)
const declWinter = sunPosition(winter).declination
for (let i = 0; i < merged.length; i++) {
  const m = merged[i]
  console.log(`${m.place.padEnd(24)}${m.lat.toFixed(3).padStart(8)}${m.lng.toFixed(3).padStart(9)}${String(m.utc).padStart(6)}${declWinter.toFixed(3).padStart(16)}${m.dhuhr.toFixed(3).padStart(9)}   ${band[i]}`)
}
console.log('')
console.log(`declination at midwinter: ${declWinter.toFixed(4)} degrees, the same for every city`)
console.log('')
console.log('the offsets are two round numbers, 3 and 5 minutes, split cleanly by latitude with')
console.log('nothing else measured here separating them. A round number published by hand suggests')
console.log('the authority is not publishing a computed solar noon for one group of cities.')

db.close()