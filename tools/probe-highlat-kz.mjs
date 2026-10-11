// What does an authority actually do when the sun never reaches its twilight angle?
//
// The engine implements three documented fallbacks and has calibrated none of
// them. Kazakhstan above roughly 48 N and most of northern Russia sit in that
// regime for weeks each summer. The solar engine already returns NaN honestly
// in those cases rather than a fabricated time, so what is missing is not a
// formula but the choice of which fallback the local authority actually uses.
//
// This measures the choice, per authority, rather than assuming it.

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const wrap = (h) => ((h % 24) + 24) % 24

// Solved for the south and verified there: fajr 15.70, isha 14.33, offset 4.40.
const KZ = { fajr: 15.7, isha: 14.33, sunrise: 2.04, maghrib: 0.64, offset: 4.4 }
const base = (lng, solar) => solar - lng / 15 + 5 + KZ.offset / 60

/**
 * Night length in hours, sunset to the following sunrise.
 *
 * This must be sunset to sunrise, not sunrise to next sunrise. Sunrise to next
 * sunrise is the length of the DAY, which runs to nearly 24 hours at high
 * latitude in midsummer, so a difference of two sunrise times collapses to
 * almost nothing and every fraction-of-night rule then divides by zero. That
 * bug was live in the engine too, not only in this probe.
 */
function nightLength (jd, lat) {
  const rise = wrap(sunAngleTime(jd, KZ.sunrise, lat, -1))
  const set = wrap(sunAngleTime(jd, KZ.sunrise, lat, 1))
  if (!Number.isFinite(rise) || !Number.isFinite(set)) return NaN
  return rise < set ? rise + 24 - set : rise - set
}

const RULES = {
  'night-middle': (night) => night / 2,
  'one-seventh': (night) => night / 7,
  'angle-based': (night, angle) => (night * angle) / 60,
}

const CITIES = [
  ['Aqtau', 50.995589], ['Astana', 51.133333],
  ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
  ['Kokshetau', 53.2], ['Saryaganda', 49.4],
]

const all = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`${label} HTTP ${r.status}`); continue }
  const days = (await r.json()).result ?? []
  for (const d of days) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    const jd = julianDay(y, m, dd)
    const night = nightLength(jd, p.lat)
    const fajrRaw = sunAngleTime(jd, KZ.fajr, p.lat, -1)
    const ishaRaw = sunAngleTime(jd, KZ.isha, p.lat, 1)
    all.push({
      city: label, lat: p.lat, lng: p.lng, jd, date: d.Date, month: m, night,
      fajrReachable: Number.isFinite(fajrRaw), ishaReachable: Number.isFinite(ishaRaw),
      fajrRaw, ishaRaw,
      fajr: dec(d.fajr), isha: dec(d.isha), sunrise: dec(d.sunrise), maghrib: dec(d.maghrib),
    })
  }
}

const reachable = all.filter((r) => r.fajrReachable && r.ishaReachable)
const unreachable = all.filter((r) => !r.fajrReachable || !r.ishaReachable)

console.log(`records ${all.length}   angle reachable ${reachable.length}   unreachable ${unreachable.length}`)
console.log('')

if (reachable.length) {
  console.log('CONTROL: when the angle IS reachable, the south model must still hold.')
  const err = reachable.map((r) => Math.abs(wrap(base(r.lng, r.fajrRaw)) - r.fajr) * 60)
  err.sort((a, b) => a - b)
  console.log(`  fajr  median ${err[Math.floor(err.length / 2)].toFixed(2)}  p95 ${err[Math.floor(err.length * 0.95)].toFixed(2)}  max ${err[err.length - 1].toFixed(2)} min`)
  console.log('  If this is not small, the model is wrong everywhere and the high-latitude')
  console.log('  question is not worth asking until it is fixed.')
  console.log('')
}

if (!unreachable.length) { console.log('no unreachable days in this sample'); process.exit(0) }

console.log('Which fallback reproduces the published times when the angle is unreachable?')
console.log('')
const scores = {}
for (const [rule, fn] of Object.entries(RULES)) scores[rule] = []
const reducedAngles = []
for (const r of unreachable) {
  const noon = wrap(base(r.lng, midDay(r.jd)))
  for (const [rule, fn] of Object.entries(RULES)) {
    const f = wrap(noon - fn(r.night, KZ.fajr))
    const i = wrap(noon + fn(r.night, KZ.isha))
    const e = (Math.abs(f - r.fajr) + Math.abs(i - r.isha)) * 30
    scores[rule].push(e)
  }
  // Alternative hypothesis: they reduce the angle rather than switching rule.
  let bestA = null, bestE = Infinity
  for (let a = 0; a <= KZ.isha; a += 0.02) {
    const fr = sunAngleTime(r.jd, a, r.lat, -1)
    const ir = sunAngleTime(r.jd, a, r.lat, 1)
    if (!Number.isFinite(fr) || !Number.isFinite(ir)) continue
    const e = (Math.abs(wrap(base(r.lng, fr)) - r.fajr) + Math.abs(wrap(base(r.lng, ir)) - r.isha)) * 30
    if (e < bestE - 1e-9) { bestE = e; bestA = a }
  }
  reducedAngles.push(bestA)
}

for (const [rule, xs] of Object.entries(scores)) {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b)
  const exact = v.filter((x) => x <= 1).length
  console.log(`  ${rule.padEnd(14)} n=${v.length}  median ${v[Math.floor(v.length / 2)].toFixed(1).padStart(6)} min   within 1 min: ${exact}/${v.length}`)
}
const ra = reducedAngles.filter((x) => x != null).sort((a, b) => a - b)
if (ra.length) {
  console.log(`  ${'reduced-angle'.padEnd(14)} solved angle per day: median ${ra[Math.floor(ra.length / 2)].toFixed(2)} deg  min ${ra[0].toFixed(2)}  max ${ra[ra.length - 1].toFixed(2)}`)
  const hist = {}
  for (const a of ra) { const k = a.toFixed(1); hist[k] = (hist[k] ?? 0) + 1 }
  console.log(`                      modes: ${Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}deg x${v}`).join(', ')}`)
}

console.log('')
console.log('Worked example, Astana, the worst months:')
for (const r of all.filter((x) => x.city === 'Astana' && x.month >= 5 && x.month <= 8).filter((_, i) => i % 12 === 0)) {
  const noon = wrap(base(r.lng, midDay(r.jd)))
  const nm = r.night.toFixed(3)
  console.log(`  ${r.date}  night ${nm}h  noon ${String(Math.floor(noon)).padStart(2, '0')}:${String(Math.round((noon % 1) * 60)).padStart(2, '0')}`)
  console.log(`      published   fajr ${String(Math.floor(r.fajr)).padStart(2, '0')}:${String(Math.round((r.fajr % 1) * 60)).padStart(2, '0')}   isha ${String(Math.floor(r.isha)).padStart(2, '0')}:${String(Math.round((r.isha % 1) * 60)).padStart(2, '0')}`)
  for (const [rule, fn] of Object.entries(RULES)) {
    const f = wrap(noon - fn(r.night, KZ.fajr))
    const i = wrap(noon + fn(r.night, KZ.isha))
    const fs = `${String(Math.floor(f)).padStart(2, '0')}:${String(Math.round((f % 1) * 60)).padStart(2, '0')}`
    const is = `${String(Math.floor(i)).padStart(2, '0')}:${String(Math.round((i % 1) * 60)).padStart(2, '0')}`
    console.log(`      ${rule.padEnd(13)} fajr ${fs}   isha ${is}`)
  }
}
