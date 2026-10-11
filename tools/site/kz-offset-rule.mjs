// The Kazakh authority applies a per-city offset that is either 3 or 5 minutes.
// Where is the boundary, and is it a rule or a lookup?
//
// The stored records showed Dhuhr at solar noon plus 3.00 for five cities between
// 42.9 and 47.1 degrees north and plus 5.00 for five between 51.0 and 54.9, with a
// standard deviation of 0.29 in both, which is only the rounding to the published
// minute. The live API then showed the same two values applied to Maghrib as an
// offset from sunset, so one per-city number drives two fields.
//
// That number is not something to infer from ten points when the authority serves
// it directly. This samples the city list across the whole latitude range, reads
// the offset from the API for each, and reports where the switch happens and
// whether latitude alone explains it. A gap in the middle would mean the rule is
// something other than a latitude threshold.
//
// Run: node tools/site/kz-offset-rule.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { julianDay, midDay, sunAngleTime } from '../../src/core/solar.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = join(here, '..', '..')
const UA = 'Mozilla/5.0 (compatible; verification/1.0)'

/** Round to the minute, exactly as the authority prints. */
const toMin = (h) => Math.round(h * 60) / 60

/**
 * The offset the authority is applying, recovered from its own published strings.
 *
 * Dhuhr is read against solar noon and Maghrib against the API's own sunset, so
 * neither depends on this project's sunset convention. If the Dhuhr offset and the
 * Maghrib offset agree per city, one number explains both fields.
 */
function offsetsFrom (row, lat, lng) {
  const hhmm = (s) => {
    const [h, m] = String(s).split(':').map(Number)
    return Number.isFinite(h) ? h + m / 60 : NaN
  }
  const noon = toMin(midDay(julianDay(2026, 6, 15)) - lng / 15 + 5)
  const sunset = toMin(sunAngleTime(julianDay(2026, 6, 15), 0, lat, 1) - lng / 15 + 5)
  const dhuhr = hhmm(row.dhuhr)
  const maghrib = hhmm(row.maghrib)
  const apiSunset = hhmm(row.sunset)
  return {
    dhuhrOffset: Number.isFinite(dhuhr) && Number.isFinite(noon) ? (dhuhr - noon) * 60 : NaN,
    maghribOffset: Number.isFinite(maghrib) && Number.isFinite(apiSunset) ? (maghrib - apiSunset) * 60 : NaN,
    sunsetMatches: Number.isFinite(apiSunset) && Number.isFinite(sunset) ? Math.round((apiSunset - sunset) * 60) : NaN
  }
}

const places = JSON.parse(await readFile(join(ROOT, 'data', 'kz-places.json'), 'utf8'))
const rows = Array.isArray(places) ? places : (places.places ?? places.results ?? [])
console.log(`city list entries: ${rows.length}`)
const sampleOf = rows[0]
console.log('entry shape:', JSON.stringify({ ...sampleOf, ...(sampleOf.coords ? { coords: sampleOf.coords } : {}) }).slice(0, 300))
console.log('')

// Spread the sample across latitude so the boundary is bracketed from both sides.
const byLat = [...rows]
  .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
  .sort((a, b) => Number(a.lat) - Number(b.lat))
console.log(`places with coordinates: ${byLat.length}, latitude ${byLat[0]?.lat} .. ${byLat[byLat.length - 1]?.lat}`)

const BANDS = 24
const perBand = Math.max(2, Math.floor(byLat.length / (BANDS * 6)))
const sampled = []
for (let i = 0; i < BANDS; i++) {
  const from = Math.floor((i * byLat.length) / BANDS)
  const to = Math.floor(((i + 1) * byLat.length) / BANDS)
  const slice = byLat.slice(from, to)
  for (let k = 0; k < Math.min(perBand, slice.length); k++) sampled.push(slice[k])
}
console.log(`sampling ${sampled.length} cities across ${BANDS} latitude bands, ${perBand} per band`)
console.log('')

console.log('='.repeat(96))
console.log('READING THE OFFSET FROM THE AUTHORITY, PER CITY')
console.log('='.repeat(96))
console.log('')
console.log('  lat      lng    name                     dhuhr_off  maghrib_off  agree  sunset_check')

const results = []
for (const p of sampled) {
  const lat = Number(p.lat)
  const lng = Number(p.lng)
  const u = `https://api.muftyat.kz/prayer-times/2026/${lat}/${lng}`
  let row = null
  try {
    const res = await fetch(u, { headers: { 'user-agent': UA, accept: 'application/json' } })
    if (!res.ok) { console.log(`  ${lat.toFixed(3)}  ${lng.toFixed(3)}  ${String(p.name ?? p.title ?? '').slice(0, 22).padEnd(22)}  HTTP ${res.status}`); continue }
    const body = await res.json()
    const list = body.result ?? body.results ?? []
    row = Array.isArray(list) ? list.find((x) => String(x.Date ?? x.date) === '2026-06-15') ?? list[0] : null
    if (!row) continue
  } catch {
    console.log(`  ${lat.toFixed(3)}  ${lng.toFixed(3)}  request failed`)
    continue
  }
  const o = offsetsFrom(row, lat, lng)
  const agree = Math.abs(o.dhuhrOffset - o.maghribOffset) < 0.6
  results.push({ lat, lng, name: String(p.name ?? p.title ?? ''), ...o, agree })
  console.log(
    `  ${lat.toFixed(3)}  ${lng.toFixed(3)}  ${String(p.name ?? p.title ?? '').slice(0, 22).padEnd(22)}` +
    `${o.dhuhrOffset.toFixed(2).padStart(10)}${o.maghribOffset.toFixed(2).padStart(13)}   ${agree ? 'yes' : 'NO '}   ${Number.isFinite(o.sunsetMatches) ? o.sunsetMatches.toFixed(0) + ' min' : '-'}`
  )
  await new Promise((r) => setTimeout(r, 120))
}

console.log('')
console.log('='.repeat(96))
console.log('WHERE IS THE SWITCH?')
console.log('='.repeat(96))
const withOffset = results.filter((r) => Number.isFinite(r.dhuhrOffset))
console.log('')
const buckets = new Map()
for (const r of withOffset) {
  const band = (Math.floor(r.lat / 2) * 2).toFixed(0)
  if (!buckets.has(band)) buckets.set(band, [])
  buckets.get(band).push(r)
}
console.log('latitude band   cities   dhuhr offset values seen            maghrib offset values seen')
for (const [band, list] of [...buckets.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
  const d = [...new Set(list.map((r) => r.dhuhrOffset.toFixed(1)))].sort()
  const m = [...new Set(list.map((r) => r.maghribOffset.toFixed(1)))].sort()
  console.log(`  ${band.padStart(4)}-${String(Number(band) + 2).padEnd(8)}${String(list.length).padStart(4)}    ${d.join(', ').padEnd(28)}${m.join(', ')}`)
}

console.log('')
const three = withOffset.filter((r) => Math.abs(r.dhuhrOffset - 3) < 1)
const five = withOffset.filter((r) => Math.abs(r.dhuhrOffset - 5) < 1)
const other = withOffset.filter((r) => Math.abs(r.dhuhrOffset - 3) >= 1 && Math.abs(r.dhuhrOffset - 5) >= 1)
console.log(`offset 3 minutes: ${three.length} cities, latitude ${Math.min(...three.map((r) => r.lat)).toFixed(2)} .. ${Math.max(...three.map((r) => r.lat)).toFixed(2)}`)
if (five.length) console.log(`offset 5 minutes: ${five.length} cities, latitude ${Math.min(...five.map((r) => r.lat)).toFixed(2)} .. ${Math.max(...five.map((r) => r.lat)).toFixed(2)}`)
console.log(`anything else    : ${other.length} cities${other.length ? ' -> ' + other.map((r) => `${r.name} ${r.dhuhrOffset.toFixed(1)}`).join(', ') : ''}`)

console.log('')
if (three.length && five.length) {
  const top3 = Math.max(...three.map((r) => r.lat))
  const bottom5 = Math.min(...five.map((r) => r.lat))
  console.log(`highest 3-minute city: ${top3.toFixed(3)}`)
  console.log(`lowest  5-minute city: ${bottom5.toFixed(3)}`)
  console.log(bottom5 > top3
    ? '=> cleanly separable by latitude, with no overlap in this sample'
    : '=> the two ranges overlap, so latitude alone does not decide it')
}

console.log('')
console.log('does the Dhuhr offset equal the Maghrib offset for the same city?')
const agreeCount = withOffset.filter((r) => r.agree).length
console.log(`  ${agreeCount}/${withOffset.length} cities where one number explains both fields`)