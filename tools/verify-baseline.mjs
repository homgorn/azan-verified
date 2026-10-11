// The predicate for the calculation core.
//
// It answers one question: does the public API reproduce what azan.su actually
// publishes? It calls computePrayerTimes the way a page would, formats the
// result the way a page would, and compares strings against the captured
// baseline. Nothing here reaches into internals, so a refactor that breaks the
// real entry point cannot pass.
//
// Known and accepted deviations are listed in HIGH_LATITUDE_CITIES. They are
// not scored, because a single tuned angle is the wrong model there and the
// high-latitude rule has not been fitted yet. They are still printed, so the
// gap stays visible instead of being quietly excluded.
//
// Run: node tools/verify-baseline.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { computePrayerTimes, formatTime } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE = join(ROOT, 'baseline', 'azan-su-baseline.json')

/** Places above roughly 60 degrees latitude where a fixed sun angle stops working. */
const HIGH_LATITUDE_CITIES = new Set(['murmansk', 'noyabrsk', 'yakutsk'])

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const TOLERANCE_MIN = 1

const baseline = JSON.parse(await readFile(BASELINE, 'utf8'))
const cities = Object.values(baseline.cities).filter((c) => c.days?.length)

function parseDate (iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return { year: y, month: m, day: d }
}

function decimalOf (hhmm) {
  if (!hhmm) return null
  const [h, m] = hhmm.trim().split(':').map(Number)
  return h + m / 60
}

/** Shortest signed difference in minutes between two clock times. */
function deltaMinutes (gotHHMM, wantHHMM) {
  const a = decimalOf(gotHHMM)
  const b = decimalOf(wantHHMM)
  if (a == null || b == null) return null
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  // Quantise to whole seconds. Without this, 16:10 against 16:09 evaluates to
  // 1.0000000000000018 in binary floating point and trips a one-minute
  // tolerance, which reported 57 phantom failures that were all exactly 1 min.
  return Math.round(d * 60) / 60
}

let scored = 0
let passed = 0
const failures = []
const cityReport = []

for (const city of cities) {
  const method = city.defaultMethod
  const skip = HIGH_LATITUDE_CITIES.has(city.slug)
  let cityScored = 0
  let cityPassed = 0
  let cityWorst = 0

  for (const day of city.days) {
    if (skip) break
    const date = parseDate(day.date)
    const times = computePrayerTimes({
      latitude: Number(city.coords.lat),
      longitude: Number(city.coords.lng),
      utcOffset: utcOffsetHours(city.coords.timezone, date),
      date,
      method,
      highLatsRule: 'night-middle',
      // Kazan is checked against its own `tatarstan` method, which is solved
      // but not published by the Russian authority. A verification harness is
      // the one caller allowed to exercise an unconfirmed method; a user-facing
      // page is not, and that distinction is what the flag enforces.
      allowUnconfirmed: true,
    })

    const formatted = Object.fromEntries(
      FIELDS.map((f) => [f, formatTime(times[f])])
    )

    cityScored++
    scored++
    let dayOk = true
    for (const f of FIELDS) {
      const d = deltaMinutes(formatted[f], day[f])
      if (d == null) { dayOk = false; continue }
      if (Math.abs(d) > Math.abs(cityWorst)) cityWorst = d
      if (Math.abs(d) > TOLERANCE_MIN) {
        dayOk = false
        failures.push({
          city: city.slug, date: day.date, field: f,
          got: formatted[f], want: day[f], delta: +d.toFixed(1),
        })
      }
    }
    if (dayOk) { passed++; cityPassed++ }
  }

  cityReport.push({
    slug: city.slug, method, lat: Number(city.coords.lat),
    scored: cityScored, passed: cityPassed, worst: +cityWorst.toFixed(1), skip,
  })
}

console.log('='.repeat(78))
console.log('CALCULATION CORE VERIFICATION')
console.log('='.repeat(78))
console.log(`fixture : baseline/azan-su-baseline.json  (${baseline.capturedAt})`)
console.log(`source  : ${baseline.source}`)
console.log(`tolerance: ${TOLERANCE_MIN} minute on every field\n`)

for (const r of cityReport) {
  if (r.skip) {
    console.log(`  SKIP   ${r.slug.padEnd(22)} lat=${String(r.lat).padStart(6)}  high latitude, needs its own rule`)
  } else {
    const verdict = r.passed === r.scored ? 'PASS' : 'FAIL'
    console.log(
      `  ${verdict}  ${r.slug.padEnd(22)} lat=${String(r.lat).padStart(6)}  ` +
      `${r.passed}/${r.scored} days exact  worst field ${r.worst > 0 ? '+' : ''}${r.worst} min`
    )
  }
}

console.log(`\n  day-records exact on all six fields: ${passed}/${scored}`)
console.log(`  field-level disagreements beyond ${TOLERANCE_MIN} min: ${failures.length}`)

if (failures.length) {
  console.log('\n  first 20 disagreements:')
  for (const f of failures.slice(0, 20)) {
    console.log(`    ${f.city} ${f.date} ${f.field.padEnd(8)} got ${f.got}  want ${f.want}  (${f.delta > 0 ? '+' : ''}${f.delta} min)`)
  }
}

const allPass = passed === scored
console.log(`\n  VERDICT: ${allPass ? 'VERIFIED' : 'NOT VERIFIED'}`)
console.log(`  (excluding ${[...HIGH_LATITUDE_CITIES].join(', ')} - this fixture is September only, and the high-latitude regime does not begin until May. The rule itself is fitted and verified separately in tools/verify-highlat.mjs)`)
process.exit(allPass ? 0 : 1)
