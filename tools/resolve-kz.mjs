// Joint re-solve of the Kazakh method under a corrected engine.
//
// Why this exists. The angles in the registry were fitted while the engine
// applied the authority's fixed offset to Dhuhr only. That makes a single
// consistent offset impossible: a per-field diagnostic showed Dhuhr and Asr
// implying about +3.0 minutes while the four sun-altitude fields implied about
// -4.6, a 7.6 minute split. Angles fitted against a mixed model cannot be
// right, and shipping them would have been wrong on every field except the one
// being checked.
//
// The method: take the offset from Dhuhr, which no sun angle can move, then
// solve every other angle under that one offset. If a single global set does
// not exist, the per-city residuals will say so.
//
// Cities are selected by coordinate, never by name. Cyrillic in a source file
// gets double-encoded by some editors, and a name that silently stops matching
// leaves the tool fitting on zero records while still printing a summary.

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const wrap = (h) => ((h % 24) + 24) % 24

const CITIES = [
  ['Almaty', 43.238293], ['Shymkent', 42.368009], ['Taldykorgan', 45.017837],
  ['Atyrau', 47.116667], ['Aqtau', 50.995589], ['Astana', 51.133333],
  ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
]
const SOUTH_ONLY = 48
const UTC = 5

const records = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((best, x) =>
    Math.abs(x.lat - wantLat) < Math.abs(best.lat - wantLat) ? x : best, kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`${label} HTTP ${r.status}`); continue }
  const days = (await r.json()).result ?? []
  for (const d of days) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    records.push({ city: label, lat: p.lat, lng: p.lng, jd: julianDay(y, m, dd), d })
  }
  console.log(`${label.padEnd(14)} lat=${String(p.lat).padStart(9)}  ${days.length} days`)
}
const cityCount = new Set(records.map((r) => r.city)).size
console.log(`\ntotal ${records.length} day-records across ${cityCount} cities`)
if (!records.length) { console.log('nothing to fit'); process.exit(1) }

const south = records.filter((r) => r.lat < SOUTH_ONLY)
console.log(`south of ${SOUTH_ONLY}N: ${south.length} day-records, ${new Set(south.map((r) => r.city)).size} cities\n`)

const offs = records.map((r) => (dec(r.d.dhuhr) - (midDay(r.jd) - r.lng / 15 + UTC)) * 60).sort((a, b) => a - b)
const OFF = offs[Math.floor(offs.length / 2)]
console.log(`STEP 1  offset from Dhuhr, angle-independent: median ${OFF.toFixed(3)} min`)
console.log(`        range ${offs[0].toFixed(2)} to ${offs[offs.length - 1].toFixed(2)} min over ${offs.length} records\n`)

const base = (r, solar) => solar - r.lng / 15 + UTC + OFF / 60

function solveAngle (field, direction) {
  const angles = []
  const resid = []
  for (const r of south) {
    let bestA = null
    let bestE = Infinity
    for (let a = -3; a <= 28; a += 0.01) {
      const t = base(r, sunAngleTime(r.jd, a, r.lat, direction))
      if (!Number.isFinite(t)) continue
      const e = Math.abs(wrap(t) - dec(r.d[field])) * 60
      if (e < bestE - 1e-12) { bestE = e; bestA = a }
    }
    if (bestA != null) { angles.push(bestA); resid.push(bestE) }
  }
  angles.sort((a, b) => a - b)
  resid.sort((a, b) => a - b)
  return {
    med: angles[Math.floor(angles.length / 2)],
    n: angles.length,
    p50: resid[Math.floor(resid.length / 2)],
    p95: resid[Math.floor(resid.length * 0.95)],
    max: resid[resid.length - 1],
  }
}

console.log(`STEP 2  angles re-solved at lat < ${SOUTH_ONLY}`)
const fitted = {}
for (const [field, dir] of [['fajr', -1], ['isha', 1], ['sunrise', -1], ['maghrib', 1]]) {
  const s = solveAngle(field, dir)
  fitted[field] = s.med
  console.log(`  ${field.padEnd(8)} ${s.med.toFixed(2).padStart(6)} deg   residual p50=${s.p50.toFixed(3)} p95=${s.p95.toFixed(3)} max=${s.max.toFixed(3)} min`)
}

console.log('')
console.log('STEP 3  Asr shadow factor under the same offset')
const asrErr = (f) => {
  let s = 0
  for (const r of south) s += Math.abs(wrap(base(r, asrTime(r.jd, r.lat, f))) - dec(r.d.asr)) * 60
  return s / south.length
}
let ASR = 1
let bestErr = Infinity
for (let f = 0.5; f <= 3; f += 0.001) {
  const e = asrErr(f)
  if (e < bestErr - 1e-9) { bestErr = e; ASR = f }
}
for (const f of [1, 2, ASR]) {
  const label = f === 1 ? 'Shafi  ' : f === 2 ? 'Hanafi ' : 'best   '
  console.log(`  ${label} factor ${f.toFixed(3)}  meanAbs ${asrErr(f).toFixed(2)} min`)
}

console.log('')
console.log('STEP 4  residual of the fitted set, by city, whole year')
console.log(`  fajr=${fitted.fajr.toFixed(2)} isha=${fitted.isha.toFixed(2)} sunrise=${fitted.sunrise.toFixed(2)} maghrib=${fitted.maghrib.toFixed(2)} asr=${ASR.toFixed(3)} offset=${OFF.toFixed(2)}`)
console.log('')
const byCity = new Map()
for (const r of records) {
  if (!byCity.has(r.city)) byCity.set(r.city, { lat: r.lat, errs: [] })
  const g = byCity.get(r.city)
  const out = {
    fajr: base(r, sunAngleTime(r.jd, fitted.fajr, r.lat, -1)),
    sunrise: base(r, sunAngleTime(r.jd, fitted.sunrise, r.lat, -1)),
    dhuhr: base(r, midDay(r.jd)),
    asr: base(r, asrTime(r.jd, r.lat, ASR)),
    maghrib: base(r, sunAngleTime(r.jd, fitted.maghrib, r.lat, 1)),
    isha: base(r, sunAngleTime(r.jd, fitted.isha, r.lat, 1)),
  }
  for (const k of Object.keys(out)) {
    const t = wrap(out[k])
    g.errs.push({ k, e: Number.isFinite(t) ? Math.abs(t - dec(r.d[k])) * 60 : 999 })
  }
}
for (const [city, g] of byCity) {
  const worst = g.errs.reduce((a, b) => (a.e >= b.e ? a : b))
  const over = g.errs.filter((x) => x.e > 1).length
  const verdict = g.lat < SOUTH_ONLY
    ? (worst.e <= 1.5 ? 'OK' : 'CHECK')
    : (worst.e <= 1.5 ? 'OK' : 'HIGH-LAT')
  console.log(`  ${verdict.padEnd(9)} ${city.padEnd(14)} lat=${String(g.lat).padStart(9)}  worst ${worst.k.padEnd(8)} ${worst.e.toFixed(1).padStart(7)} min   over 1 min: ${over}/${g.errs.length}`)
}

console.log('')
console.log('=== summary for the registry ===')
console.log(`fajrAngle    ${fitted.fajr.toFixed(2)}`)
console.log(`ishaAngle    ${fitted.isha.toFixed(2)}`)
console.log(`sunriseAngle ${fitted.sunrise.toFixed(2)}`)
console.log(`maghribAngle ${fitted.maghrib.toFixed(2)}`)
console.log(`shadowFactor ${ASR.toFixed(3)}`)
console.log(`minutesAdded ${OFF.toFixed(2)}`)
