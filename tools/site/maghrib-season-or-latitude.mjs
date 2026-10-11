// A single Maghrib angle fits September and misses April, or the reverse. Which
// variable explains the difference?
//
// Two captures of the same reference site disagree on Maghrib: the live baseline
// is September 2026 and agrees with the registry angle to 0.44 minutes, while the
// archived day-records are April to June and miss by about 4. The coordinates
// and the UTC offsets are the same in both, so the difference is not a data
// defect; it is either the season or the latitude.
//
// The distinction decides the model. A sun angle already accounts for how fast
// the sun descends, and that rate changes through the year, so if "published
// minus true sunset" holds steady per city across both captures then the
// authority applies a fixed delay and the angle is simply the wrong
// parameterisation. If it moves with the season, a single constant cannot fit
// it at all.
//
// Run: node tools/site/maghrib-season-or-latitude.mjs

import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { julianDay, sunAngleTime } from '../../src/core/solar.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const baseline = JSON.parse(readFileSync(join(here, '..', '..', 'baseline', 'azan-su-baseline.json'), 'utf8'))

const fmt = (h) => {
  if (h == null || !Number.isFinite(h)) return '--:--'
  let t = Math.round(h * 60)
  t = ((t % 1440) + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
const dec = (hhmm) => {
  if (!hhmm) return null
  const [h, m] = hhmm.trim().split(':').map(Number)
  return Number.isFinite(h) ? h + m / 60 : null
}

/** True sunset, angle 0, local civil hours. */
function sunset (lat, lng, offset, y, m, d) {
  const s = sunAngleTime(julianDay(y, m, d), 0, lat, 1)
  return Number.isFinite(s) ? s - lng / 15 + offset : NaN
}

console.log('='.repeat(104))
console.log('PUBLISHED MAGHRIB MINUS TRUE SUNSET — the same three cities, two captures, different months')
console.log('='.repeat(104))

const LABELS = { yakutsk: 'yakutsk', murmansk: 'murmansk', noyabrsk: 'noyabrsk' }

console.log('')
console.log('--- capture A: live baseline, September 2026')
console.log('city        lat      n   published-sunset: mean     sd   min    max')
const captureA = {}
for (const [slug, label] of Object.entries(LABELS)) {
  const c = Object.values(baseline.cities).find((x) => x.slug === slug)
  if (!c) continue
  const lat = Number(c.coords.lat)
  const lng = Number(c.coords.lng)
  const gaps = []
  for (const day of c.days) {
    const pub = dec(day.maghrib)
    if (pub == null) continue
    const [y, m, d] = day.date.split('-').map(Number)
    const ss = sunset(lat, lng, utcOffsetHours(c.coords.timezone, { year: y, month: m, day: d }), y, m, d)
    if (!Number.isFinite(ss)) continue
    gaps.push((pub - ss) * 60)
  }
  if (!gaps.length) continue
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length)
  captureA[slug] = { lat, mean, sd, n: gaps.length }
  console.log(`${slug.padEnd(11)}${lat.toFixed(2).padStart(6)}${String(gaps.length).padStart(6)}${mean.toFixed(3).padStart(18)}${sd.toFixed(3).padStart(8)}${Math.min(...gaps).toFixed(2).padStart(7)}${Math.max(...gaps).toFixed(2).padStart(7)}`)
}

console.log('')
console.log('--- capture B: archived day-records, April to June 2026')
console.log('city        lat      n   published-sunset: mean     sd   min    max')
const captureB = {}
for (const [slug, label] of Object.entries(LABELS)) {
  const rows = db.prepare(`select * from day_records where country='RU' and lower(place_label)=? order by date`).all(label)
  if (!rows.length) continue
  const gaps = []
  for (const r of rows) {
    if (r.maghrib == null) continue
    const [y, m, d] = r.date.split('-').map(Number)
    const ss = sunset(r.lat, r.lng, r.utc_offset, y, m, d)
    if (!Number.isFinite(ss)) continue
    gaps.push((r.maghrib - ss) * 60)
  }
  if (!gaps.length) continue
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length)
  captureB[slug] = { lat: rows[0].lat, mean, sd, n: gaps.length, months: [...new Set(rows.map((r) => r.date.slice(0, 7)))] }
  console.log(`${slug.padEnd(11)}${String(rows[0].lat).padStart(6)}${String(gaps.length).padStart(6)}${mean.toFixed(3).padStart(18)}${sd.toFixed(3).padStart(8)}${Math.min(...gaps).toFixed(2).padStart(7)}${Math.max(...gaps).toFixed(2).padStart(7)}   months ${captureB[slug].months.join(',')}`)
}

console.log('')
console.log('='.repeat(104))
console.log('READ: does the delay hold steady per city across the two captures?')
console.log('='.repeat(104))
console.log('')
console.log('city         latitude   capture A (Sep)   capture B (Apr-Jun)   difference')
for (const slug of Object.keys(LABELS)) {
  const a = captureA[slug]
  const b = captureB[slug]
  if (!a || !b) continue
  console.log(
    `${slug.padEnd(12)}${a.lat.toFixed(2).padStart(8)}${a.mean.toFixed(3).padStart(17)}${b.mean.toFixed(3).padStart(21)}` +
    `${(b.mean - a.mean).toFixed(3).padStart(15)}`
  )
}

console.log('')
console.log('spread within a single city, across the archived months:')
for (const [slug, b] of Object.entries(captureB)) {
  console.log(`  ${slug.padEnd(10)} sd ${b.sd.toFixed(3)} min over ${b.months.join(', ')}`)
}

console.log('')
console.log('interpretation:')
const deltas = Object.keys(LABELS)
  .filter((s) => captureA[s] && captureB[s])
  .map((s) => captureB[s].mean - captureA[s].mean)
if (deltas.length) {
  const maxDelta = Math.max(...deltas.map(Math.abs))
  console.log(`  largest shift between captures for the same city: ${maxDelta.toFixed(2)} minutes`)
  if (maxDelta < 2) {
    console.log('  => The delay is stable per city across seasons. The authority applies a delay that')
    console.log('     depends on latitude, not on season, so a single sun angle is the wrong shape and')
    console.log('     the September-only fit was luck rather than a rule.')
  } else {
    console.log('  => The delay moves with the season, so no single constant can fit it. Either the')
    console.log('     authority changes its own rule through the year, or one capture is not trustworthy.')
  }
}

db.close()