// What coordinates is azan.su actually using for Noyabrsk?
//
// The page publishes a month of times for a city called Noyabrsk, and no month of
// any year reproduces its sunrise at the real coordinates of Noyabrsk. The best
// candidate month was 96.6 minutes out, which is about 24 degrees of longitude or
// a latitude error of several degrees. That is not a rounding problem and not a
// timezone problem, so the city entry itself is wrong.
//
// Two possibilities, and they have opposite consequences: the page is a different
// place that is also called Noyabrsk, or the page is Noyabrsk with bad
// coordinates. Searching for the coordinates that DO reproduce the times answers
// it, and whatever comes back is either a recognisable place or a data defect that
// should be reported rather than fitted around.
//
// Longitude is nearly free to solve for, since it shifts every time of the day by
// the same amount. Latitude is not, because it changes sunrise by a different
// amount at different times of year, and a full year of a single month's data
// gives one constraint per day rather than one per city. Both are searched.

import { readFileSync } from 'node:fs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'

const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)
const hhmm = (s) => {
  const m = String(s).match(/^(\d{1,2}):(\d{2})$/)
  return m ? Number(m[1]) + Number(m[2]) / 60 : null
}

const REAL_NOYABRSK = { lat: 65.9706, lng: 86.8472, zone: 'Asia/Yekaterinburg' }
const raw = JSON.parse(readFileSync('data/ru-highlat-raw.json', 'utf8'))
const rows = raw.noyabrsk[0].rows ?? []
console.log(`azan.su's Noyabrsk page, ${rows.length} rows`)
console.log(`the real city is at ${REAL_NOYABRSK.lat} N, ${REAL_NOYABRSK.lng} E, zone ${REAL_NOYABRSK.zone}`)
console.log('')

// The month is unknown, so it is searched together with the coordinates. Scoring
// only sunrise keeps the search cheap and the constraint strong.
const YEARS = [2024, 2025, 2026, 2027]
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

function score (lat, lng, year, month, zone) {
  const deltas = []
  for (const row of rows) {
    const day = Number((row.dateCell ?? '').match(/^(\d{1,2})/)?.[1])
    if (!day) continue
    let utc
    try { utc = utcOffsetHours(zone, { year, month, day }) } catch { return null }
    const t = computePrayerTimes({
      latitude: lat, longitude: lng, utcOffset: utc,
      date: { year, month, day }, method: 'rf', allowUnconfirmed: true,
    })
    const pub = hhmm(row.times[1])
    if (pub == null || !Number.isFinite(t.sunrise)) continue
    deltas.push(circ(t.sunrise - pub))
  }
  if (deltas.length < 20) return null
  const abs = deltas.map(Math.abs).sort((a, b) => a - b)
  return { n: deltas.length, mean: deltas.reduce((a, b) => a + b, 0) / deltas.length, meanAbs: abs.reduce((a, b) => a + b, 0) / abs.length, max: abs[abs.length - 1] }
}

console.log('=== first, confirm the real coordinates fail, and by how much')
const atReal = []
for (const y of YEARS) for (const m of MONTHS) {
  const s = score(REAL_NOYABRSK.lat, REAL_NOYABRSK.lng, y, m, REAL_NOYABRSK.zone)
  if (s) atReal.push({ y, m, ...s })
}
atReal.sort((a, b) => a.meanAbs - b.meanAbs)
const bestAtReal = atReal[0]
console.log(`  best month at the real coordinates: ${bestAtReal.y}-${String(bestAtReal.m).padStart(2, '0')}, sunrise mean abs ${bestAtReal.meanAbs.toFixed(1)} min, max ${bestAtReal.max.toFixed(1)}`)
console.log('  so the real coordinates cannot produce this page, in any month of 2024-2027')

console.log('')
console.log('=== search for the coordinates that do, coarse then fine')
let best = null
const LATS = []
for (let la = 55; la <= 70; la += 1) LATS.push(la)
const LNGS = []
for (let ln = 60; ln <= 110; ln += 1) LNGS.push(ln)

for (const y of YEARS) for (const m of MONTHS) {
  for (const lat of LATS) for (const lng of LNGS) {
    const s = score(lat, lng, y, m, REAL_NOYABRSK.zone)
    if (s && (!best || s.meanAbs < best.meanAbs)) best = { lat, lng, y, m, ...s }
  }
}
console.log(`  coarse: ${LATS.length} x ${LNGS.length} x ${YEARS.length * 12} = ${LATS.length * LNGS.length * YEARS.length * 12} combinations`)
console.log(`  best so far: ${best.lat} N ${best.lng} E, ${best.y}-${String(best.m).padStart(2, '0')}, mean abs ${best.meanAbs.toFixed(2)} min`)

if (best.meanAbs < 3) {
  // Refine around the winner.
  for (let la = best.lat - 1; la <= best.lat + 1; la += 0.1) {
    for (let ln = best.lng - 1; ln <= best.lng + 1; ln += 0.1) {
      for (const y of YEARS) for (const m of MONTHS) {
        const s = score(la, ln, y, m, REAL_NOYABRSK.zone)
        if (s && s.meanAbs < best.meanAbs) best = { lat: la, lng: ln, y, m, ...s }
      }
    }
  }
  console.log('')
  console.log(`  refined: ${best.lat.toFixed(2)} N ${best.lng.toFixed(2)} E, ${best.y}-${String(best.m).padStart(2, '0')}`)
  console.log(`  sunrise mean abs ${best.meanAbs.toFixed(2)} min over ${best.n} days, max ${best.max.toFixed(2)}`)
  console.log('')
  const dLat = best.lat - REAL_NOYABRSK.lat
  const dLng = best.lng - REAL_NOYABRSK.lng
  console.log(`  the real city is ${Math.abs(dLat).toFixed(2)} degrees of latitude and ${Math.abs(dLng).toFixed(2)} degrees of longitude away`)
  console.log(`  ${Math.abs(dLat * 111).toFixed(0)} km north-south, ${Math.abs(dLng * 111 * Math.cos((best.lat * Math.PI) / 180)).toFixed(0)} km east-west`)
  console.log('')
  console.log(best.meanAbs < 1.5
    ? '  the coordinates that reproduce the page are found to under 1.5 minutes on sunrise'
    : '  no coordinates reproduce this page to under 1.5 minutes, so it is not a coordinate error')
}
