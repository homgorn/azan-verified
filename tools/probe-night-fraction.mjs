// How does the authority actually place Fajr and Isha when its angle is unreachable?
//
// Three documented fallbacks were tested and none fit. The control also failed
// on days where the angle IS technically reachable, which says the method is
// not "one angle plus a switch" at all but varies continuously with latitude.
//
// This tests the other family of rules: place Fajr and Isha as a FRACTION OF
// THE NIGHT, measured from the boundaries of the night rather than from solar
// noon. If the fractions are stable, the rule is a fraction of the night. If
// they drift, something else is going on and the honest answer is that this
// authority does not use a documented rule at all.

import { julianDay, midDay, sunAngleTime } from '../src/core/solar.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const wrap = (h) => ((h % 24) + 24) % 24
const hm = (h) => `${String(Math.floor(wrap(h))).padStart(2, '0')}:${String(Math.round((wrap(h) % 1) * 60)).padStart(2, '0')}`

const KZ = { fajr: 15.7, isha: 14.33, sun: 2.04, offset: 4.4 }
const CITIES = [['Astana', 51.133333], ['Pavlodar', 52.315556], ['Petropavl', 54.862222], ['Aqtau', 50.995589], ['Almaty', 43.238293]]

const rows = []
for (const [label, wantLat] of CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) continue
  for (const d of (await r.json()).result ?? []) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    const jd = julianDay(y, m, dd)
    const toLocal = (s) => s - p.lng / 15 + 5 + KZ.offset / 60

    const riseRaw = sunAngleTime(jd, KZ.sun, p.lat, -1)
    const setRaw = sunAngleTime(jd, KZ.sun, p.lat, 1)
    if (!Number.isFinite(riseRaw) || !Number.isFinite(setRaw)) continue

    const rise = wrap(toLocal(riseRaw))
    const set = wrap(toLocal(setRaw))
    const night = rise < set ? rise + 24 - set : rise - set
    if (!(night > 0)) continue

    const fajr = dec(d.fajr)
    const isha = dec(d.isha)

    // How far is Fajr before sunrise, and Isha after sunset, as a fraction of
    // the night? Both measured forward from the start of the night, so Isha
    // is the fraction that matters for the end of the twilight window.
    const beforeRise = rise > fajr ? rise - fajr : rise + 24 - fajr
    const afterSet = isha > set ? isha - set : isha + 24 - set

    const fajrReachable = Number.isFinite(sunAngleTime(jd, KZ.fajr, p.lat, -1))
    const ishaReachable = Number.isFinite(sunAngleTime(jd, KZ.isha, p.lat, 1))

    rows.push({
      city: label, lat: p.lat, date: d.Date, month: m, night,
      rise, set, fajr, isha,
      fracFajr: beforeRise / night,
      fracIsha: afterSet / night,
      fajrReachable, ishaReachable,
      fajrModel: fajrReachable ? wrap(toLocal(sunAngleTime(jd, KZ.fajr, p.lat, -1))) : null,
      ishaModel: ishaReachable ? wrap(toLocal(sunAngleTime(jd, KZ.isha, p.lat, 1))) : null,
    })
  }
}

const stat = (xs) => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b)
  if (!v.length) return 'n=0'
  return `n=${v.length} median=${v[Math.floor(v.length / 2)].toFixed(4)} p05=${v[Math.floor(v.length * 0.05)].toFixed(4)} p95=${v[Math.floor(v.length * 0.95)].toFixed(4)} spread=${(v[v.length - 1] - v[0]).toFixed(4)}`
}

console.log(`rows ${rows.length}\n`)

console.log('A) Days where BOTH angles are reachable. Does the south model hold?')
const both = rows.filter((r) => r.fajrReachable && r.ishaReachable)
const fe = both.map((r) => Math.abs(wrap(r.fajr - r.fajrModel)) * 60).filter(Number.isFinite)
const ie = both.map((r) => Math.abs(wrap(r.ishaModel - r.isha)) * 60).filter(Number.isFinite)
fe.sort((a, b) => a - b); ie.sort((a, b) => a - b)
console.log(`   fajr model error: median ${fe[Math.floor(fe.length / 2)].toFixed(2)} p95 ${fe[Math.floor(fe.length * 0.95)].toFixed(2)} max ${fe[fe.length - 1].toFixed(2)} min`)
console.log(`   isha model error: median ${ie[Math.floor(ie.length / 2)].toFixed(2)} p95 ${ie[Math.floor(ie.length * 0.95)].toFixed(2)} max ${ie[ie.length - 1].toFixed(2)} min`)
console.log(`   by city:`)
for (const c of [...new Set(both.map((r) => r.city))]) {
  const e = both.filter((r) => r.city === c).map((r) => Math.max(Math.abs(wrap(r.fajr - r.fajrModel)), Math.abs(wrap(r.ishaModel - r.isha))) * 60).filter(Number.isFinite)
  e.sort((a, b) => a - b)
  console.log(`     ${c.padEnd(11)} n=${String(e.length).padStart(3)}  median ${e[Math.floor(e.length / 2)].toFixed(2).padStart(6)}  p95 ${e[Math.floor(e.length * 0.95)].toFixed(2).padStart(7)}  max ${e[e.length - 1].toFixed(1).padStart(7)} min`)
}

console.log('\nB) Days where an angle is unreachable. Are the night-fractions stable?')
const unreach = rows.filter((r) => !r.fajrReachable || !r.ishaReachable)
console.log('   Fajr, fraction of the night between sunrise and Fajr:')
console.log('     ' + stat(unreach.map((r) => r.fracFajr)))
console.log('   Isha, fraction of the night between Isha and sunrise:')
console.log('     ' + stat(unreach.map((r) => r.fracIsha)))
console.log('   for reference, angle/60 of the night:')
console.log(`     fajr ${(KZ.fajr / 60).toFixed(4)}   isha ${(KZ.isha / 60).toFixed(4)}`)

console.log('\nC) Are the fractions stable WITHIN each city, or do they drift by month?')
for (const c of [...new Set(unreach.map((r) => r.city))]) {
  for (let mo = 1; mo <= 12; mo++) {
    const sub = unreach.filter((r) => r.city === c && r.month === mo)
    if (sub.length < 3) continue
    const ff = sub.map((r) => r.fracFajr).sort((a, b) => a - b)
    const fi = sub.map((r) => r.fracIsha).sort((a, b) => a - b)
    console.log(`   ${c.padEnd(11)} m${String(mo).padStart(2, '0')}  n=${String(sub.length).padStart(2)}  fracFajr ${ff[Math.floor(ff.length / 2)].toFixed(4)}  fracIsha ${fi[Math.floor(fi.length / 2)].toFixed(4)}  night ${sub[0].night.toFixed(2)}h`)
  }
}

console.log('\nD) What does the model currently do, versus what is published, at Astana?')
for (const r of rows.filter((x) => x.city === 'Astana' && x.month >= 5 && x.month <= 8).filter((_, i) => i % 14 === 0)) {
  console.log(`   ${r.date}  night ${r.night.toFixed(2)}h  rise ${hm(r.rise)}  set ${hm(r.set)}`)
  console.log(`      published  fajr ${hm(r.fajr)}  isha ${hm(r.isha)}`)
  console.log(`      model      fajr ${r.fajrModel == null ? 'unreachable' : hm(r.fajrModel)}  isha ${r.ishaModel == null ? 'unreachable' : hm(r.ishaModel)}`)
  console.log(`      night-middle  fajr ${hm(r.night / 2 + r.set - r.night / 2)}  isha ${hm(r.night / 2 + r.set)}`)
  console.log(`      1/7 of night    fajr ${hm(r.rise - r.night / 7)}  isha ${hm(r.set + r.night / 7)}`)
}
