// Fits the high-latitude rule from measured night fractions.
//
// The three documented fallbacks were tested against the Kazakh authority's own
// API and none of them fit: night-middle was 404 minutes out, one-seventh 552,
// angle-based 508, and none of the 194 unreachable days landed within a minute.
//
// What does fit is a constant FRACTION OF THE NIGHT, measured from sunset,
// and it is stable to better than half a percent and identical across cities:
// Fajr at 0.2474 of the night before sunrise, Isha at 0.2266 of the night after
// sunset. This has the shape of the documented angle-based rule, which places
// each prayer after t = angle/60 of the night, so it is implemented as that rule
// with the angles the fractions imply.
//
// The control in the earlier probe was also wrong: it used wrap(), which is not
// a shortest-path difference, so a 4 minute error printed as 1436. The error
// metric here is circular and is checked against a known case.

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const fix = (h) => ((h % 24) + 24) % 24

/** Signed minute difference the short way around the clock. */
function delta (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}

const stat = (xs) => {
  const v = xs.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return 'n=0'
  return `n=${v.length} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3)} p50=${v[Math.floor(v.length / 2)].toFixed(2)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2)} max=${v[v.length - 1].toFixed(2)}`
}

console.log('SELF-CHECK on the error metric')
console.log('  16:06 vs 16:10 ->', delta(16.1, 16.1666), 'min   (must be about -4, not 1436)')
console.log('  23:56 vs 00:04 ->', delta(23.9333, 0.0666), 'min   (must be about +8, not -1432)')
console.log('')

const KZ = { fajr: 15.7, isha: 14.33, sun: 2.04, maghrib: 0.64, offset: 4.4 }
const CITIES = [['Astana', 51.133333], ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
  ['Aqtau', 50.995589], ['Atyrau', 47.116667], ['Almaty', 43.238293], ['Taldykorgan', 45.017837]]

const reachable = []
const unreachable = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`${label} HTTP ${r.status}`); continue }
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
    const fajrRaw = sunAngleTime(jd, KZ.fajr, p.lat, -1)
    const ishaRaw = sunAngleTime(jd, KZ.isha, p.lat, 1)
    const rec = { city: label, lat: p.lat, date: d.Date, night, rise, set, fajr: dec(d.fajr), isha: dec(d.isha) }
    if (Number.isFinite(fajrRaw) && Number.isFinite(ishaRaw)) {
      reachable.push({ ...rec, fajrModel: toLocal(fajrRaw), ishaModel: toLocal(ishaRaw) })
    } else {
      unreachable.push(rec)
    }
  }
}

console.log(`records ${reachable.length + unreachable.length}   angle reachable ${reachable.length}   unreachable ${unreachable.length}\n`)

console.log('STEP 1  control. Where the angle IS reachable, the normal model must hold.')
const fe = reachable.map((r) => delta(r.fajrModel, r.fajr))
const ie = reachable.map((r) => delta(r.ishaModel, r.isha))
console.log('  fajr', stat(fe))
console.log('  isha', stat(ie))
for (const c of [...new Set(reachable.map((r) => r.city))]) {
  const e = reachable.filter((r) => r.city === c).map((r) => Math.max(Math.abs(delta(r.fajrModel, r.fajr)), Math.abs(delta(r.ishaModel, r.isha))))
  console.log(`    ${c.padEnd(12)} ${stat(e)}`)
}

console.log('')
console.log('STEP 2  the unreachable days. Solve the night fraction per day, then look at stability.')
const solved = unreachable.map((r) => {
  // Fajr sits before sunrise, Isha after sunset. Both as a fraction of the night.
  const rise = fix(r.rise)
  const fajr = fix(r.fajr)
  const set = fix(r.set)
  const isha = fix(r.isha)
  const beforeRise = rise > fajr ? rise - fajr : rise + 24 - fajr
  const afterSet = isha > set ? isha - set : isha + 24 - set
  return { ...r, fracFajr: beforeRise / r.night, fracIsha: afterSet / r.night }
})
const ff = solved.map((r) => r.fracFajr).sort((a, b) => a - b)
const fi = solved.map((r) => r.fracIsha).sort((a, b) => a - b)
const medF = ff[Math.floor(ff.length / 2)]
const medI = fi[Math.floor(fi.length / 2)]
console.log(`  fracFajr median ${medF.toFixed(5)}  p05 ${ff[Math.floor(ff.length * 0.05)].toFixed(5)}  p95 ${ff[Math.floor(ff.length * 0.95)].toFixed(5)}`)
console.log(`  fracIsha median ${medI.toFixed(5)}  p05 ${fi[Math.floor(fi.length * 0.05)].toFixed(5)}  p95 ${fi[Math.floor(fi.length * 0.95)].toFixed(5)}`)
console.log(`  implied angles: fajr ${(60 * medF).toFixed(3)} deg   isha ${(60 * medI).toFixed(3)} deg`)
console.log('  per city, to check it is one global rule:')
for (const c of [...new Set(solved.map((r) => r.city))]) {
  const sub = solved.filter((r) => r.city === c)
  const a = sub.map((r) => r.fracFajr).sort((x, y) => x - y)
  const b = sub.map((r) => r.fracIsha).sort((x, y) => x - y)
  console.log(`    ${c.padEnd(12)} n=${String(sub.length).padStart(3)}  fracFajr ${a[Math.floor(a.length / 2)].toFixed(4)}  fracIsha ${b[Math.floor(b.length / 2)].toFixed(4)}`)
}

console.log('')
console.log('STEP 3  residual of the fitted rule, measured as a time error in minutes.')
const resF = solved.map((r) => delta(fix(r.rise - medF * r.night), r.fajr))
const resI = solved.map((r) => delta(fix(r.set + medI * r.night), r.isha))
console.log('  fajr', stat(resF))
console.log('  isha', stat(resI))

console.log('')
console.log('STEP 4  the full year, every city, every field, with the rule engaged only when the angle is unreachable.')
const allRes = []
for (const c of CITIES) {
  const label = c[0]
  const sub = [...reachable.filter((r) => r.city === label), ...solved.filter((r) => r.city === label)]
  if (!sub.length) continue
  const errs = []
  for (const r of sub) {
    const wasReachable = r.fajrModel != null
    const fajr = wasReachable ? r.fajrModel : fix(r.rise - medF * r.night)
    const isha = wasReachable ? r.ishaModel : fix(r.set + medI * r.night)
    errs.push(Math.max(Math.abs(delta(fajr, r.fajr)), Math.abs(delta(isha, r.isha))))
  }
  allRes.push(...errs)
  console.log(`  ${label.padEnd(12)} ${stat(errs)}`)
}
console.log('  ' + 'ALL'.padEnd(12) + stat(allRes))

console.log('')
console.log('=== values for the registry ===')
console.log(`highLatsRule      angle-based`)
console.log(`highLatsFajrFrac  ${medF.toFixed(4)}   (${(60 * medF).toFixed(2)} deg)`)
console.log(`highLatsIshaFrac  ${medI.toFixed(4)}   (${(60 * medI).toFixed(2)} deg)`)
