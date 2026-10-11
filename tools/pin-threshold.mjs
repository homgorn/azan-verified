// Pin down the switch threshold, and test it as a shipping rule.
//
// The previous probe found a clean separation on the sun's midnight altitude
// and an overlap on night length. But the flip was located by sorting across
// different cities, so latitude confounds it: Almaty at solstice sits at
// -23.32, only 0.25 degrees from the boundary, which is the kind of margin that
// usually means the predictor is a proxy for something else.
//
// The fix is to find each city's transition within that city. Nothing else
// varies across a single city's year except the date.

import { julianDay, sunAngleTime } from '../src/core/solar.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const fix = (h) => ((h % 24) + 24) % 24
function delta (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}
function declinationOf (jd) {
  const D = jd - 2451545.0
  const g = fix(D / 365.25) * 2 * Math.PI
  const eq = (280.46646 + 36000.76983 * (jd - 2451545) / 36525) * Math.PI / 180
  const L = eq + (1.914602 - 0.004817 * (D / 365.25 - 1)) * Math.sin(g) * Math.PI / 180
  const e = (23.439291 - 0.00000036 * (D / 365.25)) * Math.PI / 180
  return Math.asin(Math.sin(e) * Math.sin(L)) * 180 / Math.PI
}

const KZ = { fajr: 15.7, isha: 14.33, sun: 2.04, offset: 4.4 }
const FRAC_FAJR = 0.24736
const FRAC_ISHA = 0.22659
const TOL = 3
const CITIES = [['Astana', 51.133333], ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
  ['Aqtau', 50.995589], ['Atyrau', 47.116667], ['Almaty', 43.238293], ['Taldykorgan', 45.017837],
  ['Kokshetau', 53.2], ['Kostanay', 53.2], ['Taraz', 42.9], ['Aktobe', 50.28], ['Kyzylorda', 44.6]]

const rows = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { continue }
  for (const d of (await r.json()).result ?? []) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    const jd = julianDay(y, m, dd)
    const toLocal = (s) => fix(s - p.lng / 15 + 5 + KZ.offset / 60)
    const riseRaw = sunAngleTime(jd, KZ.sun, p.lat, -1)
    const setRaw = sunAngleTime(jd, KZ.sun, p.lat, 1)
    if (!Number.isFinite(riseRaw) || !Number.isFinite(setRaw)) continue
    const rise = toLocal(riseRaw)
    const set = toLocal(setRaw)
    const night = rise < set ? rise + 24 - set : rise - set
    if (!(night > 0)) continue

    const fA = sunAngleTime(jd, KZ.fajr, p.lat, -1)
    const iA = sunAngleTime(jd, KZ.isha, p.lat, 1)
    const pubF = dec(d.fajr)
    const pubI = dec(d.isha)

    const errAngle = fA != null && iA != null
      ? Math.max(Math.abs(delta(toLocal(fA), pubF)), Math.abs(delta(toLocal(iA), pubI)))
      : null
    const errFrac = Math.max(
      Math.abs(delta(fix(rise - FRAC_FAJR * night), pubF)),
      Math.abs(delta(fix(set + FRAC_ISHA * night), pubI)),
    )
    const decl = declinationOf(jd)
    rows.push({
      city: label, lat: p.lat, date: d.Date, night, decl,
      midnightAlt: Math.abs(p.lat + decl) - 90,
      errAngle, errFrac,
      regime: errAngle != null && errAngle <= TOL && errFrac > TOL ? 'angle'
        : errFrac <= TOL && (errAngle == null || errAngle > TOL) ? 'fraction'
          : errAngle != null && errAngle <= TOL && errFrac <= TOL ? 'agree' : 'unclear',
    })
  }
}

const tally = (rs) => {
  const c = { angle: 0, fraction: 0, agree: 0, unclear: 0 }
  for (const r of rs) c[r.regime]++
  return c
}

console.log(`rows ${rows.length}   tolerance ${TOL} min\n`)
console.log('Regime per city:')
const anyFraction = []
for (const city of [...new Set(rows.map((r) => r.city))]) {
  const t = tally(rows.filter((r) => r.city === city))
  const flag = t.fraction > 0 ? '' : '  <- never leaves the angle rule'
  if (t.fraction > 0) anyFraction.push(city)
  console.log(`  ${city.padEnd(12)} angle ${String(t.angle).padStart(3)}  fraction ${String(t.fraction).padStart(3)}  agree ${String(t.agree).padStart(3)}  unclear ${String(t.unclear).padStart(3)}${flag}`)
}

console.log('\nEach city\'s own transition, read within the city so latitude cannot confound it:')
console.log('  last angle day -> first fraction day')
const boundaries = []
for (const city of anyFraction) {
  const sub = rows.filter((r) => r.city === city && (r.regime === 'angle' || r.regime === 'fraction'))
    .sort((a, b) => Math.abs(a.decl) - Math.abs(b.decl))
  for (let i = 1; i < sub.length; i++) {
    if (sub[i].regime !== sub[i - 1].regime && sub[i].regime === 'fraction') {
      const a = sub[i - 1]; const b = sub[i]
      boundaries.push({ city, a, b })
      console.log(`  ${city.padEnd(12)} lat ${String(a.lat).padStart(9)}   midnightAlt ${a.midnightAlt.toFixed(3)} (${a.regime}) -> ${b.midnightAlt.toFixed(3)} (${b.regime})   |decl| ${Math.abs(a.decl).toFixed(3)} -> ${Math.abs(b.decl).toFixed(3)}   night ${a.night.toFixed(2)}h -> ${b.night.toFixed(2)}h`)
      break
    }
  }
}

if (boundaries.length) {
  console.log('\nThe threshold window, from the transitions alone:')
  const lo = Math.max(...boundaries.map((x) => x.b.midnightAlt))
  const hi = Math.min(...boundaries.map((x) => x.a.midnightAlt))
  console.log(`  every city still uses the angle down to ${lo.toFixed(3)}`)
  console.log(`  every city has switched by ${hi.toFixed(3)}`)
  console.log(`  so the threshold is in (${lo.toFixed(3)}, ${hi.toFixed(3)}]`)
  console.log(`  width ${(hi - lo).toFixed(3)} degrees`)
  const mid = (lo + hi) / 2
  console.log(`  midpoint ${mid.toFixed(3)}`)
  for (const c of [-22, -22.5, -23, -21, -20.9]) {
    if (c > lo && c <= hi) console.log(`    candidate ${c} is inside the window`)
  }

  console.log('\nAlso check the same window on the OTHER predictors, to see which one is the real control.')
  for (const [name, get] of [
    ['night length', (r) => r.night],
    ['|declination|', (r) => Math.abs(r.decl)],
    ['day length', (r) => 24 - r.night],
  ]) {
    const aVals = boundaries.map((x) => get(x.a))
    const bVals = boundaries.map((x) => get(x.b))
    const glo = Math.max(...aVals); const ghi = Math.min(...bVals)
    const w = glo - ghi
    console.log(`  ${name.padEnd(14)} last-angle ${glo.toFixed(3)}  first-fraction ${ghi.toFixed(3)}  window width ${w.toFixed(3)} ${w > 0 ? ' OVERLAPS' : ''}`)
  }
}

console.log('\nSweep a threshold on midnight altitude and count misclassified days across all cities.')
const byAlt = rows.filter((r) => r.regime === 'angle' || r.regime === 'fraction')
let best = null
for (let t = -30; t <= -10; t += 0.01) {
  let bad = 0
  for (const r of byAlt) {
    const predicted = r.midnightAlt > t ? 'fraction' : 'angle'
    if (predicted !== r.regime) bad++
  }
  if (!best || bad < best.bad) best = { t, bad }
}
console.log(`  best threshold ${best.t.toFixed(2)}  misclassified ${best.bad}/${byAlt.length}`)
console.log(`  and the window that achieves zero misclassification, if any:`)
let firstZero = null
for (let t = -30; t <= -10; t += 0.01) {
  let bad = 0
  for (const r of byAlt) if ((r.midnightAlt > t ? 'fraction' : 'angle') !== r.regime) bad++
  if (bad === 0) { firstZero = t; break }
}
console.log(`    ${firstZero == null ? 'NO threshold on midnight altitude classifies every day correctly' : `from ${firstZero.toFixed(2)} upward`}`)
