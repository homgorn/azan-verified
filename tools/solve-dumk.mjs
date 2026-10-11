// Solves the Spiritual Administration of Muslims of Kazakhstan parameters from
// the authority's own API.
//
// Why this exists: DUMK publishes times but never its sun angles, the same way
// azan.su never published its angles. A guess here would make the product
// disagree with the local mosque by tens of minutes, so the numbers are solved
// instead, from a full year of official output across the country's latitude
// range.
//
// What the previous run already established, and what this run must explain:
//   - Asr follows the Hanafi shadow rule, not Shafi. Hanafi mean abs error
//     4.96 min against 56.47 for Shafi, so the inference drawn from shadow
//     geometry in earlier research was wrong.
//   - Every field sits about 5 minutes later than a plain solar solution, so
//     there is a constant offset to recover.
//   - Fajr and Isha diverge badly from MWL, and worse still in summer at
//     Astana, which is where the high-latitude regime begins.
//
// Run: node tools/solve-dumk.mjs

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const API = 'https://api.muftyat.kz'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const YEAR = 2026
const TZ = 'Asia/Almaty'

const dec = (s) => { if (!s) return null; const [h, m] = s.split(':').map(Number); return h + m / 60 }
const wrap = (h) => ((h % 24) + 24) % 24
function delta (got, want) {
  const a = typeof got === 'number' ? got : dec(got)
  const b = dec(want)
  if (a == null || b == null) return null
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}

// ---- Step 1: pull exact coordinates from the authority's own city list ----
console.log('STEP 1  city coordinates from api.muftyat.kz/cities/')
const wanted = ['Алматы', 'Астана', 'Шымкент', 'Ақтау', 'Атырау', 'Қарағанды',
  'Өскемен', 'Павлодар', 'Костанай', 'Петропавл', 'Талдықорған', 'Жезқазған',
  'Бейнеу', 'Тұркістан', 'Қостанай']

const cityIndex = new Map()
let page = 1
for (;;) {
  const r = await fetch(`${API}/cities/?limit=1000&page=${page}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`  page ${page} HTTP ${r.status}`); break }
  const j = await r.json()
  for (const c of j.results ?? []) {
    const key = String(c.title).trim()
    if (!cityIndex.has(key)) cityIndex.set(key, c)
  }
  if (!j.next && !j.results?.length) break
  if (!(j.results?.length)) break
  page++
  if (page > 8) break
}
console.log(`  fetched ${cityIndex.size} unique titles across ${page} page(s)`)

const PLACES = []
for (const w of wanted) {
  const hit = cityIndex.get(w) ?? [...cityIndex.values()].find((c) => String(c.title).startsWith(w))
  if (hit) PLACES.push([String(hit.title), Number(hit.lat), Number(hit.lng), String(hit.timezone), String(hit.region ?? '')])
  else console.log(`  not found: ${w}`)
}
console.log(`  matched ${PLACES.length} places`)

// ---- Step 2: pull a full year of official output for each ----
console.log(`\nSTEP 2  official prayer times for ${YEAR}`)
const records = []
for (const [name, lat, lng, tzField, region] of PLACES) {
  const url = `${API}/prayer-times/${YEAR}/${lat}/${lng}`
  const r = await fetch(url, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`  ${name.padEnd(16)} HTTP ${r.status}`); continue }
  const j = await r.json()
  const days = j.result ?? []
  if (!days.length) { console.log(`  ${name.padEnd(16)} empty`); continue }
  const off = utcOffsetHours(TZ, { year: YEAR, month: 1, day: 1 })
  for (const d of days) {
    const [y, mo, da] = d.Date.split('-').map(Number)
    records.push({
      city: name, region, lat, lng, tzField,
      jDate: julianDay(y, mo, da), utcOffset: off,
      official: d,
    })
  }
  console.log(`  ${name.padEnd(16)} ${String(days.length).padStart(3)} days   lat=${lat}`)
}
console.log(`  total day-records: ${records.length}`)

// ---- Step 3: the constant offset, from Dhuhr which no angle can change ----
console.log('\nSTEP 3  constant offset, measured on Dhuhr (angle-independent)')
const noonDeltas = records.map((r) => delta(wrap(midDay(r.jDate) - r.lng / 15 + r.utcOffset), r.official.dhuhr))
const finiteNoon = noonDeltas.filter(Number.isFinite)
finiteNoon.sort((a, b) => a - b)
const medianNoon = finiteNoon[Math.floor(finiteNoon.length / 2)]
console.log(`  n=${finiteNoon.length}  median offset = ${medianNoon} min  min=${finiteNoon[0]}  max=${finiteNoon[finiteNoon.length - 1]}`)
const offsets = {}
for (const d of finiteNoon) offsets[d] = (offsets[d] ?? 0) + 1
console.log('  distribution:', Object.entries(offsets).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} min x${v}`).join(', '))

// ---- Step 4: Asr, after removing the constant offset ----
console.log('\nSTEP 4  Asr with the constant offset removed')
for (const factor of [1, 2]) {
  const ds = records
    .filter((r) => Math.abs(Number(r.lat)) < 48)
    .map((r) => delta(wrap(asrTime(r.jDate, r.lat, factor) - r.lng / 15 + r.utcOffset + medianNoon / 60), r.official.asr))
    .filter(Number.isFinite)
  ds.sort((a, b) => a - b)
  const mean = +(ds.reduce((a, b) => a + Math.abs(b), 0) / ds.length).toFixed(2)
  console.log(`  factor=${factor} (${factor === 1 ? 'Shafi' : 'Hanafi'})  n=${ds.length} meanAbs=${mean} p50=${ds[Math.floor(ds.length / 2)]} max=${Math.abs(ds[0])}..${Math.abs(ds[ds.length - 1])}`)
}

// ---- Step 5: solve the sun angles, city by city, on the offset-corrected model ----
function solveAngle (field, direction, latFilter) {
  const rows = []
  for (const r of records) {
    if (latFilter && Math.abs(r.lat) >= latFilter) continue
    const want = dec(r.official[field])
    if (want == null) continue
    let bestA = null, bestE = Infinity
    for (let a = -2; a <= 26; a += 0.02) {
      const t = sunAngleTime(r.jDate, a, r.lat, direction)
      if (!Number.isFinite(t)) continue
      const e = Math.abs(wrap(t - r.lng / 15 + r.utcOffset + medianNoon / 60) - want) * 60
      if (e < bestE - 1e-9) { bestE = e; bestA = a }
    }
    if (bestA != null) rows.push({ ...r, angle: bestA, err: bestE })
  }
  const angles = rows.map((x) => x.angle).sort((a, b) => a - b)
  const errs = rows.map((x) => x.err).sort((a, b) => a - b)
  const hist = {}
  for (const x of rows) { const k = x.angle.toFixed(1); hist[k] = (hist[k] ?? 0) + 1 }
  return {
    n: rows.length,
    median: angles[Math.floor(angles.length / 2)],
    p50err: errs[Math.floor(errs.length / 2)],
    p95err: errs[Math.floor(errs.length * 0.95)],
    top: Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 5),
  }
}

console.log('\nSTEP 5  solved sun angles, restricted to |lat| < 48 where every altitude is reachable')
for (const [field, dir] of [['fajr', -1], ['isha', 1], ['sunrise', -1], ['maghrib', 1], ['sunset', -1]]) {
  const s = solveAngle(field, dir, 48)
  console.log(`  ${field.padEnd(8)} n=${String(s.n).padStart(4)} median=${s.median?.toFixed(2)}  residual p50=${s.p50err.toFixed(2)} p95=${s.p95err.toFixed(2)}`)
  console.log(`           modes: ${s.top.map(([k, v]) => `${k}deg x${v}`).join(', ')}`)
}

console.log('\nSTEP 6  same, per city, to see whether one global pair fits the whole country')
for (const [name, lat, lng] of PLACES) {
  const sub = records.filter((r) => r.city === name && Math.abs(r.lat) < 48)
  if (!sub.length) continue
  const out = []
  for (const [field, dir] of [['fajr', -1], ['isha', 1], ['maghrib', 1]]) {
    const angles = []
    for (const r of sub) {
      const want = dec(r.official[field])
      let bestA = null, bestE = Infinity
      for (let a = -2; a <= 26; a += 0.02) {
        const t = sunAngleTime(r.jDate, a, r.lat, dir)
        if (!Number.isFinite(t)) continue
        const e = Math.abs(wrap(t - r.lng / 15 + r.utcOffset + medianNoon / 60) - want) * 60
        if (e < bestE - 1e-9) { bestE = e; bestA = a }
      }
      if (bestA != null && bestE < 1) angles.push(bestA)
    }
    angles.sort((a, b) => a - b)
    out.push(`${field}=${angles.length ? angles[Math.floor(angles.length / 2)].toFixed(2) : 'n/a'}(${angles.length})`)
  }
  console.log(`  ${name.padEnd(16)} lat=${String(lat).padStart(7)}  ${out.join('  ')}`)
}
