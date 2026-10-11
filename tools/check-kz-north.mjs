// Does the solved Kazakh method still hold north of 48 degrees?
//
// The angle fit in tools/solve-dumk.mjs deliberately restricted itself to
// |lat| < 48, because beyond that a fixed twilight angle can become unreachable
// in summer. Kazakhstan reaches 55.4 N and Astana sits at 51.13 N, and an
// earlier research pass reported that DUMK visibly reduces its angles there in
// May, June and July. So the method may only be correct in the south, and the
// northern half of the country may be unmodelled.

import { computePrayerTimes, formatTime } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'
import { julianDay, sunAngleTime } from '../src/core/solar.mjs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const kz = JSON.parse(await (await import('node:fs/promises')).readFile('data/kz-places.json', 'utf8'))

const wanted = ['Астана', 'Павлодар', 'Петропавл', 'Алматы']
const places = wanted.map((w) => kz.places.find((p) => p.name.startsWith(w))).filter(Boolean)

const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
function diff (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}
const st = (xs) => {
  const v = xs.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return 'n=0'
  return `n=${v.length} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2)} max=${v[v.length - 1].toFixed(2)}`
}

for (const p of places) {
  const url = `https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`
  const r = await fetch(url, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`${p.name}  HTTP ${r.status}`); continue }
  const days = (await r.json()).result ?? []
  if (!days.length) { console.log(`${p.name}  empty`); continue }

  const buckets = { fajr: [], sunrise: [], dhuhr: [], asr: [], maghrib: [], isha: [] }
  const byMonth = {}

  for (const d of days) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    const date = { year: y, month: m, day: dd }
    const t = computePrayerTimes({
      latitude: p.lat, longitude: p.lng,
      utcOffset: utcOffsetHours('Asia/Almaty', date),
      date, method: 'kazakhstan', allowUnconfirmed: true,
    })
    const got = { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha }
    for (const k of Object.keys(buckets)) {
      const e = diff(((got[k] % 24) + 24) % 24, dec(d[k]))
      buckets[k].push(e)
      if (!byMonth[m]) byMonth[m] = []
      byMonth[m].push({ k, e })
    }
  }

  console.log('')
  console.log(`${p.name}  lat=${p.lat}  days=${days.length}`)
  for (const k of Object.keys(buckets)) console.log(`   ${k.padEnd(8)} ${st(buckets[k])}`)

  // The dangerous window: the months where the sun barely dips.
  const worst = []
  for (const [m, arr] of Object.entries(byMonth)) {
    const bad = arr.filter((x) => x.e != null && Math.abs(x.e) > 1)
    if (bad.length) worst.push(`   month ${m}: ${bad.length} field(s) off by more than 1 min, worst ${Math.max(...bad.map((x) => Math.abs(x.e))).toFixed(1)} min`)
  }
  if (worst.length) { console.log('   PROBLEM WINDOWS:'); for (const w of worst) console.log(w) }
  else console.log('   every month within 1 minute')
}

console.log('')
console.log('=== is the sun even reaching our 14.2 / 15.7 there? ===')
for (const p of places) {
  for (const m of [6, 7]) {
    const jd = julianDay(2026, m, 21)
    const f = sunAngleTime(jd, 14.2, p.lat, -1)
    const i = sunAngleTime(jd, 15.7, p.lat, 1)
    console.log(`  ${p.name.padEnd(12)} 2026-${String(m).padStart(2, '0')}-21  Fajr 14.2deg: ${Number.isFinite(f) ? 'reachable' : 'UNREACHABLE'}   Isha 15.7deg: ${Number.isFinite(i) ? 'reachable' : 'UNREACHABLE'}`)
  }
}
