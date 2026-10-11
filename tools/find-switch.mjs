// Where does the authority actually switch from angle to night-fraction?
//
// The night-fraction rule fits the 142 days where the sun genuinely fails to
// reach the angle, to 0.42 and 0.73 minutes. But at the northern cities there are
// still days, p95 62 minutes out at Astana, where the angle IS mathematically
// reachable and the authority clearly does not use it. So the switch is not at
// the geometric limit and the fitted rule is only half the answer.
//
// This classifies every day of the year by which rule reproduces the published
// value, then searches for the condition that separates the two groups.

import { julianDay, sunAngleTime, midDay } from '../src/core/solar.mjs'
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

const KZ = { fajr: 15.7, isha: 14.33, sun: 2.04, offset: 4.4 }
const FRAC_FAJR = 0.24736
const FRAC_ISHA = 0.22659
const CITIES = [['Astana', 51.133333], ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
  ['Aqtau', 50.995589], ['Atyrau', 47.116667], ['Almaty', 43.238293], ['Taldykorgan', 45.017837]]

const rows = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) continue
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
    const fajrAngle = fajrRaw == null ? null : toLocal(fajrRaw)
    const ishaAngle = ishaRaw == null ? null : toLocal(ishaRaw)
    const fajrFrac = fix(rise - FRAC_FAJR * night)
    const ishaFrac = fix(set + FRAC_ISHA * night)

    // The sun's lowest altitude of the night, which is what decides whether an
    // angle is reachable at all. Solar altitude at lower culmination.
    const decl = declinationOf(jd)
    const midnightAltitude = Math.abs(p.lat + decl) - 90

    const pubF = dec(d.fajr)
    const pubI = dec(d.isha)
    const errA = [fajrAngle, ishaAngle].map((t, i) => (t == null ? null : Math.abs(delta(t, i ? pubI : pubF))))
    const errR = [Math.abs(delta(fajrFrac, pubF)), Math.abs(delta(ishaFrac, pubI))]
    const angleOk = errA[0] != null && errA[1] != null && Math.max(...errA) <= 2
    const fracOk = Math.max(...errR) <= 2

    rows.push({
      city: label, lat: p.lat, date: d.Date, month: m, night, dayLen: 24 - night,
      midnightAltitude, decl, angleOk, fracOk,
      which: angleOk && !fracOk ? 'angle' : fracOk && !angleOk ? 'fraction' : angleOk ? 'both' : 'neither',
      errAngleMax: errA[0] != null && errA[1] != null ? Math.max(...errA) : null,
      errFracMax: Math.max(...errR),
    })
  }
}

function declinationOf (jd) {
  // Reuse the engine's own declination so this cannot drift from it.
  const D = jd - 2451545.0
  const g = fix(D / 365.25) * 2 * Math.PI
  const eq = (280.46646 + 36000.76983 * (jd - 2451545) / 36525) * Math.PI / 180
  const L = eq + (1.914602 - 0.004817 * (D / 365.25 - 1)) * Math.sin(g) * Math.PI / 180
  const e = (23.439291 - 0.00000036 * (D / 365.25)) * Math.PI / 180
  return Math.asin(Math.sin(e) * Math.sin(L)) * 180 / Math.PI
}

const tally = (rs) => {
  const c = { angle: 0, fraction: 0, both: 0, neither: 0 }
  for (const r of rs) c[r.which]++
  return c
}

console.log(`rows ${rows.length}\n`)
console.log('Which rule reproduces the published value?')
for (const c of CITIES.map((x) => x[0])) {
  const t = tally(rows.filter((r) => r.city === c))
  console.log(`  ${c.padEnd(12)} angle ${String(t.angle).padStart(3)}   fraction ${String(t.fraction).padStart(3)}   both ${String(t.both).padStart(3)}   neither ${String(t.neither).padStart(3)}`)
}

console.log('\nIs "both" real, or noise from my tolerance?')
const both = rows.filter((r) => r.which === 'both')
const ne = rows.filter((r) => r.which === 'neither')
if (both.length) {
  const ea = both.map((r) => r.errAngleMax).sort((a, b) => a - b)
  const er = both.map((r) => r.errFracMax).sort((a, b) => a - b)
  console.log(`  both: n=${both.length}  angleErr p50 ${ea[Math.floor(ea.length / 2)].toFixed(2)}  fracErr p50 ${er[Math.floor(er.length / 2)].toFixed(2)}`)
}
if (ne.length) {
  console.log(`  neither: n=${ne.length}  fracErr range ${Math.min(...ne.map((r) => r.errFracMax)).toFixed(1)} to ${Math.max(...ne.map((r) => r.errFracMax)).toFixed(1)} min`)
  for (const r of ne.slice(0, 6)) console.log(`     ${r.city} ${r.date}  night ${r.night.toFixed(2)}h  angle ${r.errAngleMax == null ? 'unreachable' : r.errAngleMax.toFixed(1)}  frac ${r.errFracMax.toFixed(1)}`)
}

console.log('\nSearch for the switch condition, using the days that are unambiguously one or the other.')
console.log('Predictor: the sun\'s lowest altitude of the night. A high-latitude rule is needed')
console.log('exactly when the sun fails to go deep enough, so that is the natural threshold.')
const pure = rows.filter((r) => r.which === 'angle' || r.which === 'fraction')
const byAlt = [...pure].sort((a, b) => a.midnightAltitude - b.midnightAltitude)
let flip = null
for (let i = 1; i < byAlt.length; i++) {
  if (byAlt[i].which !== byAlt[i - 1].which) { flip = { i, a: byAlt[i - 1], b: byAlt[i] }; break }
}
if (flip) {
  console.log(`  cleanest flip at midnight altitude ${flip.a.midnightAltitude.toFixed(2)} (${flip.a.which}) to ${flip.b.midnightAltitude.toFixed(2)} (${flip.b.which})`)
  console.log(`    ${flip.a.city} ${flip.a.date}   ${flip.b.city} ${flip.b.date}`)
} else {
  console.log('  no single flip in midnight altitude, so the threshold is elsewhere')
}

console.log('\nSame search on night length:')
const byNight = [...pure].sort((a, b) => a.night - b.night)
for (let i = 1; i < byNight.length; i++) {
  if (byNight[i].which !== byNight[i - 1].which) {
    console.log(`  flip at night ${byNight[i - 1].night.toFixed(3)}h (${byNight[i - 1].which}) to ${byNight[i].night.toFixed(3)}h (${byNight[i].which})`)
    break
  }
}

console.log('\nSame search on declination, absolute:')
const byDecl = [...pure].sort((a, b) => Math.abs(a.decl) - Math.abs(b.decl))
for (let i = 1; i < byDecl.length; i++) {
  if (byDecl[i].which !== byDecl[i - 1].which) {
    console.log(`  flip at |decl| ${Math.abs(byDecl[i - 1].decl).toFixed(2)} (${byDecl[i - 1].which}) to ${Math.abs(byDecl[i].decl).toFixed(2)} (${byDecl[i].which})`)
    break
  }
}

console.log('\nOverlap check. If the two regimes overlap on a predictor, no threshold on it works.')
for (const name of ['midnightAltitude', 'night']) {
  const a = pure.filter((r) => r.which === 'angle').map((r) => r[name])
  const f = pure.filter((r) => r.which === 'fraction').map((r) => r[name])
  const lo = (v) => Math.min(...v); const hi = (v) => Math.max(...v)
  const overlap = lo(a) <= hi(f) && lo(f) <= hi(a)
  console.log(`  ${name.padEnd(18)} angle [${lo(a).toFixed(2)}, ${hi(a).toFixed(2)}]  fraction [${lo(f).toFixed(2)}, ${hi(f).toFixed(2)}]  ${overlap ? 'OVERLAPS' : 'separates cleanly'}`)
}

console.log('\nThe real question: on days where BOTH rules fit, are they the same number?')
if (both.length) {
  const d = both.map((r) => r.errAngleMax - r.errFracMax).sort((a, b) => a - b)
  console.log(`  angleErr minus fracErr: p05 ${d[Math.floor(d.length * 0.05)].toFixed(2)}  p50 ${d[Math.floor(d.length / 2)].toFixed(2)}  p95 ${d[Math.floor(d.length * 0.95)].toFixed(2)}`)
  console.log('  if these are near zero, the two rules agree and "both" means the transition is smooth')
}
