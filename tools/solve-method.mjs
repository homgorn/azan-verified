// Fits the unconfirmed calculation methods against captured azan.su output.
//
// azan.su publishes its own prayer times but never states the sun angles it
// uses for the Russian authority method. Rather than guess, this solves for
// them from the baseline fixture, one prayer at a time, in dependency order:
//
//   1. Dhuhr is method-independent. If it matches, the solar engine and the
//      timezone handling are both right, and everything after this is sound.
//   2. Asr error identifies the shadow rule, which is a discrete choice.
//   3. Fajr and Isha error then identify the two sun angles.
//
// Run: node tools/solve-method.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE = join(ROOT, 'baseline', 'azan-su-baseline.json')

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

function toDecimal (hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null
  const [h, m] = hhmm.trim().split(':').map(Number)
  return h + m / 60
}

/** UTC offset in hours for an IANA zone on a given local calendar date. */
function offsetHours (tz, y, m, d) {
  const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  const dtf = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
  const p = Object.fromEntries(dtf.formatToParts(probe).map((x) => [x.type, x.value]))
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return (asUTC - probe.getTime()) / 3600000
}

function parseDate (iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return { year: y, month: m, day: d }
}

const baseline = JSON.parse(await readFile(BASELINE, 'utf8'))
const cities = Object.values(baseline.cities).filter((c) => c.days?.length)
console.log(`baseline: ${cities.length} cities, ${cities.reduce((a, c) => a + c.days.length, 0)} days`)
console.log(`captured: ${baseline.capturedAt}\n`)

// Flatten into records the solver can work on.
const records = []
for (const c of cities) {
  const lat = Number(c.coords.lat)
  const lng = Number(c.coords.lng)
  const tz = c.coords.timezone
  for (const d of c.days) {
    const date = parseDate(d.date)
    records.push({
      city: c.slug, lat, lng, tz, date,
      iso: d.date,
      jDate: julianDay(date.year, date.month, date.day),
      utcOffset: offsetHours(tz, date.year, date.month, date.day),
      madhhab: c.defaultMadhhab,
      actual: Object.fromEntries(FIELDS.map((f) => [f, toDecimal(d[f])])),
    })
  }
}

const usable = records.filter((r) => FIELDS.every((f) => r.actual[f] != null))
console.log(`usable records: ${usable.length}/${records.length}\n`)

// Signed error in minutes, measured the short way around the 24-hour circle.
// A linear subtraction reports a 23-hour error when a prayer falls either side
// of midnight, which is how an early version of this harness reported a
// 1315-minute Isha discrepancy that did not exist.
function err (got, want) {
  if (!Number.isFinite(got) || !Number.isFinite(want)) return null
  let d = (got - want) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return d
}

function stats (samples) {
  const v = samples.filter((x) => Number.isFinite(x)).map(Math.abs)
  if (!v.length) return { n: 0, note: 'no finite samples' }
  v.sort((a, b) => a - b)
  return {
    n: v.length,
    meanAbs: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3),
    p50: +v[Math.floor(v.length * 0.5)].toFixed(2),
    p95: +v[Math.floor(v.length * 0.95)].toFixed(2),
    max: +v[v.length - 1].toFixed(2),
  }
}

// ---- Step 1: Dhuhr. Method-independent, so it tests the engine itself. ----
const dhuhrErr = usable.map((r) => {
  const noon = midDay(r.jDate) - r.lng / 15 + r.utcOffset
  return err(((noon % 24) + 24) % 24, r.actual.dhuhr)
})
console.log('STEP 1  Dhuhr (method-independent, tests solar engine + timezone)')
console.log('  ', stats(dhuhrErr))

// ---- Step 2: Asr. Identifies the shadow rule. ----
console.log('\nSTEP 2  Asr, testing both shadow rules')
for (const factor of [1, 2]) {
  const e = usable.map((r) => {
    const t = asrTime(r.jDate, r.lat, factor) - r.lng / 15 + r.utcOffset
    return err(((t % 24) + 24) % 24, r.actual.asr)
  })
  console.log(`   factor=${factor} (${factor === 1 ? 'Shafi' : 'Hanafi'})`, stats(e))
}

// ---- Step 3: Fajr and Isha. Solve the sun angle per record. ----
function solveAngle (records, field, direction) {
  const best = []
  for (const r of records) {
    const want = r.actual[field]
    if (want == null) continue
    let bestAngle = null
    let bestErr = Infinity
    for (let a = -2; a <= 24; a += 0.02) {
      const t = sunAngleTime(r.jDate, a, r.lat, direction) - r.lng / 15 + r.utcOffset
      const e = Math.abs((((t % 24) + 24) % 24) - want) * 60
      if (e < bestErr - 1e-9) { bestErr = e; bestAngle = a }
    }
    best.push({ angle: bestAngle, err: bestErr })
  }
  const angles = best.map((b) => b.angle).sort((a, b) => a - b)
  const median = angles[Math.floor(angles.length / 2)]
  const exact = best.filter((b) => b.err < 0.6).length
  const hist = {}
  for (const b of best) {
    const k = b.angle.toFixed(1)
    hist[k] = (hist[k] ?? 0) + 1
  }
  const top = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 6)
  return { median, exact, total: best.length, residual: stats(best.map((b) => b.err)), top }
}

for (const [field, dir] of [['fajr', -1], ['isha', 1], ['sunrise', -1], ['maghrib', 1]]) {
  const res = solveAngle(usable, field, dir)
  console.log(`\nSTEP 3  ${field}  (direction ${dir})`)
  console.log(`    median angle = ${res.median?.toFixed(2)}`)
  console.log(`    residual after fit =`, res.residual)
  console.log(`    top angle values:`, res.top.map(([k, v]) => `${k}deg x${v}`).join(', '))
}

// ---- Step 4: Per-city scatter, to see whether one angle fits everywhere. ----
function solveFor (r, field, direction) {
  const want = r.actual[field]
  if (want == null) return null
  let bestAngle = null, bestErr = Infinity
  for (let a = -2; a <= 24; a += 0.02) {
    const t = sunAngleTime(r.jDate, a, r.lat, direction) - r.lng / 15 + r.utcOffset
    const e = Math.abs((((t % 24) + 24) % 24) - want) * 60
    if (e < bestErr - 1e-9) { bestErr = e; bestAngle = a }
  }
  return { angle: bestAngle, err: bestErr }
}

const medianOf = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }

console.log('\nSTEP 4  per-city solved angles, grouped by the method azan.su itself reports')
const byCityMethod = new Map()
for (const r of usable) {
  const key = `${r.city}|${'method'}`
  if (!byCityMethod.has(key)) byCityMethod.set(key, { method: null, fajr: [], isha: [], sunrise: [] })
  const g = byCityMethod.get(key)
  const f = solveFor(r, 'fajr', -1)
  const i = solveFor(r, 'isha', 1)
  const s = solveFor(r, 'sunrise', -1)
  if (f && f.err < 0.6) g.fajr.push(f.angle)
  if (i && i.err < 0.6) g.isha.push(i.angle)
  if (s && s.err < 0.6) g.sunrise.push(s.angle)
}
const citiesBySlug = Object.fromEntries(cities.map((c) => [c.slug, c]))
for (const [key, g] of byCityMethod) {
  const slug = key.split('|')[0]
  const meta = citiesBySlug[slug]
  console.log(
    `    ${slug.padEnd(22)} m=${(meta.defaultMethod ?? '?').padEnd(10)} ` +
    `fajr=${medianOf(g.fajr).toFixed(2).padStart(6)}  ` +
    `isha=${medianOf(g.isha).toFixed(2).padStart(6)}  ` +
    `sunrise=${medianOf(g.sunrise).toFixed(3).padStart(7)}  ` +
    `(n=${g.fajr.length})`
  )
}

// ---- Step 5: the actual predicate. Full six-field check with fitted params. ----
console.log('\nSTEP 5  VERIFICATION against azan.su using fitted parameters')
console.log('        fajr=15.98 isha=14.78 sunrise/maghrib=0.833 shadowFactor=1 (Shafi)')
const FITTED = { fajrAngle: 16, ishaAngle: 14.8, maghribAngle: 0.833, shadowFactor: 1 }

const perField = {}
for (const f of FIELDS) perField[f] = []
let badRecords = 0
let unreachableRecords = 0
const mismatches = []

for (const r of usable) {
  const raw = {
    fajr: sunAngleTime(r.jDate, FITTED.fajrAngle, r.lat, -1),
    sunrise: sunAngleTime(r.jDate, FITTED.maghribAngle, r.lat, -1),
    // midDay() is still in solar/UTC terms. Every entry here gets the same
    // longitude and offset correction applied below, exactly once.
    dhuhr: midDay(r.jDate),
    asr: asrTime(r.jDate, r.lat, FITTED.shadowFactor),
    maghrib: sunAngleTime(r.jDate, FITTED.maghribAngle, r.lat, 1),
    isha: sunAngleTime(r.jDate, FITTED.ishaAngle, r.lat, 1),
  }
  // Fajr and Isha are unreachable on days the sun never sets far enough below
  // the horizon. Those days are not a bug in the engine; they are the case a
  // high-latitude rule exists to handle, so they are counted separately.
  const unreachable = !Number.isFinite(raw.fajr) || !Number.isFinite(raw.isha)
  if (unreachable) unreachableRecords++

  const got = {}
  for (const f of FIELDS) {
    got[f] = Number.isFinite(raw[f]) ? raw[f] - r.lng / 15 + r.utcOffset : NaN
    perField[f].push(err(got[f], r.actual[f]))
  }

  const worst = FIELDS
    .map((f) => ({ f, d: perField[f][perField[f].length - 1] }))
    .reduce((a, b) => (Math.abs(a.d) >= Math.abs(b.d) ? a : b))
  if (Math.abs(worst.d) >= 1) {
    badRecords++
    mismatches.push({ city: r.city, date: r.iso, f: worst.f, delta: +worst.d.toFixed(2), unreachable })
  }
}

for (const f of FIELDS) console.log(`    ${f.padEnd(8)}`, stats(perField[f]))

console.log(`\n    day-records off by >= 1 min on any field : ${badRecords} / ${usable.length}`)
console.log(`    of those, days the sun never reaches the angle: ${unreachableRecords}`)
console.log(`    day-records matching within 1 min on all six fields: ${usable.length - badRecords} / ${usable.length}`)

const nonPolar = mismatches.filter((m) => !m.unreachable)
console.log(`\n    mismatches at latitudes where the angle IS reachable: ${nonPolar.length}`)
for (const m of nonPolar.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 12)) {
  console.log(`      ${m.city} ${m.date} ${m.f} ${m.delta > 0 ? '+' : ''}${m.delta} min`)
}

// ---- Step 6: per-city verdict. Separates genuine engine error from the
// high-latitude regime, which needs its own rule rather than a tuned angle. ----
console.log('\nSTEP 6  per-city verdict (worst field error across 30 days)')
const latByCity = Object.fromEntries(usable.map((r) => [r.city, r.lat]))
const worstByCity = new Map()
for (const r of usable) {
  const start = perField.dhuhr.length - 1 // placeholder, replaced below
  void start
}
// Recompute cleanly: track worst per city during a dedicated pass.
const worstPerCity = new Map()
for (const r of usable) {
  const noon = midDay(r.jDate)
  const got = {
    fajr: sunAngleTime(r.jDate, FITTED.fajrAngle, r.lat, -1) - r.lng / 15 + r.utcOffset,
    sunrise: sunAngleTime(r.jDate, FITTED.maghribAngle, r.lat, -1) - r.lng / 15 + r.utcOffset,
    dhuhr: noon - r.lng / 15 + r.utcOffset,
    asr: asrTime(r.jDate, r.lat, FITTED.shadowFactor) - r.lng / 15 + r.utcOffset,
    maghrib: sunAngleTime(r.jDate, FITTED.maghribAngle, r.lat, 1) - r.lng / 15 + r.utcOffset,
    isha: sunAngleTime(r.jDate, FITTED.ishaAngle, r.lat, 1) - r.lng / 15 + r.utcOffset,
  }
  for (const f of FIELDS) {
    const d = err(got[f], r.actual[f])
    if (!Number.isFinite(d)) continue
    const cur = worstPerCity.get(r.city)
    if (!cur || Math.abs(d) > Math.abs(cur.delta)) {
      worstPerCity.set(r.city, { field: f, delta: +d.toFixed(2), date: r.iso })
    }
  }
}
for (const [city, w] of [...worstPerCity].sort((a, b) => a[1].delta - b[1].delta)) {
  const lat = latByCity[city]
  const flag = Math.abs(w.delta) <= 1.5 ? 'OK      ' : Math.abs(lat) >= 60 ? 'HIGH-LAT' : 'CHECK   '
  console.log(
    `    ${flag} ${city.padEnd(22)} lat=${lat.toFixed(1).padStart(6)}  ` +
    `worst=${w.field.padEnd(7)} ${w.delta > 0 ? '+' : ''}${String(w.delta).padStart(7)} min  (${w.date})`
  )
}

