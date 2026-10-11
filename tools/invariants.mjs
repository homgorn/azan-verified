// Engine invariants across every method, every latitude, every date.
//
// Spot checks only cover the places someone thought to look. A method is a
// parameter set, and a parameter set can be wrong in a combination nobody tried:
// an angle so wide it is unreachable at a moderate latitude, a shadow factor
// that puts Asr after Maghrib, an interval-based Isha that runs past midnight, a
// leap day, a year boundary, a timezone with a half-hour offset.
//
// Everything here is offline and deterministic, so it can run on every change.

import { METHODS } from '../src/core/methods.mjs'
import { computePrayerTimes } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'
import { midDay, julianDay } from '../src/core/solar.mjs'

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const ZONES = ['UTC', 'Asia/Almaty', 'Asia/Yakutsk', 'Europe/Moscow', 'Asia/Kabul', 'Asia/Kolkata', 'Australia/Adelaide', 'Pacific/Chatham']

/** Signed minute difference the short way round the clock. */
function circ (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return d
}

/**
 * Unwrapped value of a prayer, for collision tests.
 *
 * Fajr and Isha can be exactly 24 hours apart, which is correct: under
 * night-middle they are symmetric about the middle of the night, and when the
 * night straddles midnight they land a day apart on the clock. fixHour then
 * folds them onto the same displayed minute. Comparing the folded values
 * reported 777 false collisions; the engine was right and the test was wrong.
 */
function unwrapped (t, field) {
  if (field === 'fajr' && Number.isFinite(t.debug?.fajrUnwrapped)) return t.debug.fajrUnwrapped
  if (field === 'isha' && Number.isFinite(t.debug?.ishaUnwrapped)) return t.debug.ishaUnwrapped
  return t[field]
}

let failures = 0
let polarDayOk = 0
let cases = 0
const byKind = new Map()
function fail (kind, detail) {
  failures++
  byKind.set(kind, (byKind.get(kind) ?? 0) + 1)
  if ((byKind.get(kind) ?? 0) <= 3) console.log(`  ${kind.padEnd(34)} ${detail}`)
}

const LATITUDES = [-89, -66.5, -55, -41.3, -23.5, -0.01, 0, 0.01, 23.5, 41.3, 51.13, 55.4, 62.03, 66.5, 68.97, 78, 85, 89]
const LONGITUDES = [-179, -120, -75, -30, 0, 30, 60, 90, 120, 151.2, 179]

/**
 * Places whose timezone is far from their own meridian. These are the cases that
 * broke the engine: it used to subtract one day's sunset from the next day's
 * sunrise after both had been shifted into local time, and at a large offset
 * those two sit on different local calendar days, so the night wrapped and
 * Fajr and Isha collapsed onto the same minute. All of these are real.
 */
const MISMATCHED = [
  ['Kashgar, China on Beijing time', 39.47, 75.99, 8],
  ['Urumqi, China on Beijing time', 43.83, 87.62, 8],
  ['Anchorage, Alaska', 61.22, -149.9, -9],
  ['Las Palmas, Canary Islands', 28.12, -15.43, 0],
  ['Madrid, Spain', 40.42, -3.70, 1],
  ['Lhasa, China on Beijing time', 29.65, 91.14, 8],
  ['Quito, Ecuador', -0.18, -78.47, -5],
  ['Nome, Alaska', 64.5, -165.4, -9],
  ['Petropavlovsk-Kamchatsky', 53.02, 158.65, 12],
  ['Kyzylorda, Kazakhstan', 44.59, 65.18, 5],
  ['Astana, Kazakhstan', 51.13, 71.43, 5],
  ['Yakutsk, Russia', 62.03, 129.73, 9],
  ['Murmansk, Russia', 68.97, 33.08, 3],
  ['Almaty, Kazakhstan', 43.24, 76.89, 5],
  ['Atyrau, Kazakhstan', 47.10, 51.92, 5],
]
const DATES = [
  { year: 2024, month: 2, day: 29 },
  { year: 1900, month: 2, day: 28 }, { year: 2000, month: 2, day: 29 },
  { year: 2100, month: 2, day: 28 },
  { year: 2026, month: 1, day: 1 }, { year: 2026, month: 12, day: 31 },
  { year: 2026, month: 6, day: 21 }, { year: 2026, month: 9, day: 23 },
  { year: 2026, month: 3, day: 29 }, { year: 2026, month: 10, day: 25 },
]

console.log('=== 1. every method, wide latitude sweep, strict invariants ===')
for (const m of METHODS) {
  for (const lat of LATITUDES) {
    for (const lng of LONGITUDES) {
      for (const date of DATES) {
        cases++
        // The sweep uses the geographically correct offset. Assigning an
        // arbitrary zone to an arbitrary longitude produced 671 false
        // positives, because longitude -179 in UTC+0 is a place that does not
        // exist. The real mismatched places are checked separately below.
        const geoOffset = Math.round(lng / 15)
        const zone = 'UTC'
        let t
        try {
          t = computePrayerTimes({
            latitude: lat, longitude: lng,
            utcOffset: geoOffset, date,
            method: m.id, allowUnconfirmed: true, debug: true,
          })
        } catch (e) {
          fail('THREW', `${m.id} lat ${lat} lng ${lng} ${date.year}-${date.month}-${date.day}: ${e.message}`)
          continue
        }
        for (const f of FIELDS) {
          const v = t[f]
          if (typeof v !== 'number') {
            fail('NOT A NUMBER', `${m.id} lat ${lat} lng ${lng} ${date.year}-${date.month}-${date.day} ${f} = ${v}`)
          } else if (!Number.isFinite(v)) {
            // A NaN is only honest where the sun does not rise or set, or where
            // the twilight angle is genuinely unreachable and no rule can supply
            // one. Anywhere else it is a defect. The first version of this test
            // allowed NaN only for the high-latitude prayers and so reported
            // 6,446 failures that were Asr at the poles, which has no shadow.
            const g = t.debug
            const polar = g && (g.nightAnchorIsSubstitute || g.midnightAltitude > g.threshold)
            if (polar) polarDayOk++
            else fail('NON-FINITE', `${m.id} lat ${lat} lng ${lng} ${date.year}-${date.month}-${date.day} ${f} = ${v}, midnightAlt ${g?.midnightAltitude?.toFixed(2)} threshold ${g?.threshold}`)
          } else if (v < 0 || v >= 24) {
            fail('OUT OF RANGE', `${m.id} lat ${lat} ${f} = ${v}`)
          }
        }
        // Order within the civil day, in circular terms.
        if (Number.isFinite(t.fajr) && Number.isFinite(t.sunrise) && circ(t.fajr, t.sunrise) > 0) fail('ORDER fajr>sunrise', `${m.id} lat ${lat}`)
        if (Number.isFinite(t.dhuhr) && Number.isFinite(t.asr) && circ(t.dhuhr, t.asr) > 0) fail('ORDER dhuhr>asr', `${m.id} lat ${lat}`)
        // Asr after Maghrib is a real inversion, but it is the correct and
        // expected reading on a day whose sunset does not exist and whose
        // Maghrib is therefore carried back from the previous evening. That case
        // is flagged in debug and allowed here; any other inversion is a defect.
        if (Number.isFinite(t.asr) && Number.isFinite(t.maghrib) && circ(t.asr, t.maghrib) > 0 && !t.debug?.maghribFromPreviousSunset) {
          fail('ORDER asr>maghrib', `${m.id} lat ${lat} lng ${lng}`)
        }
        // Dhuhr is solar noon plus the method's own constant and nothing else can
        // move it, so check it against an independently computed noon. A linear
        // average of sunrise and maghrib is NOT noon and was the first version of
        // this test, which reported 11,327 false failures.
        const noon = midDay(julianDay(date.year, date.month, date.day)) - lng / 15 + geoOffset + (m.minutesAdded ?? 0) / 60
        if (Number.isFinite(t.dhuhr) && Math.abs(circ(t.dhuhr, noon)) > 1) {
          fail('DHUHR NOT SOLAR NOON', `${m.id} lat ${lat} lng ${lng} off by ${circ(t.dhuhr, noon).toFixed(2)} min`)
        }
        // No two prayers may coincide. The comparison uses the UNWRAPPED values,
        // because a prayer placed 24 hours apart is correct and merely folds to
        // the same displayed minute once fixHour runs. That is a rendering
        // question, not a collision.
        for (let i = 0; i < FIELDS.length; i++) {
          for (let j = i + 1; j < FIELDS.length; j++) {
            if (!Number.isFinite(t[FIELDS[i]]) || !Number.isFinite(t[FIELDS[j]])) continue
            if (Math.abs(unwrapped(t, FIELDS[i]) - unwrapped(t, FIELDS[j])) * 60 < 0.05) {
              fail('TWO PRAYERS COINCIDE', `${m.id} lat ${lat} ${FIELDS[i]}/${FIELDS[j]} ${(Math.abs(unwrapped(t, FIELDS[i]) - unwrapped(t, FIELDS[j])) * 60).toFixed(2)} min apart`)
            }
          }
        }
      }
    }
  }
}
console.log(`  ${cases} method/place/date combinations, ${polarDayOk} NaN results accepted as honest polar behaviour`)

console.log('')
console.log('=== 2. determinism: the same input twice must be identical ===')
for (const m of METHODS) {
  const a = computePrayerTimes({ latitude: 51.13, longitude: 71.43, utcOffset: 5, date: { year: 2026, month: 6, day: 21 }, method: m.id, allowUnconfirmed: true })
  const b = computePrayerTimes({ latitude: 51.13, longitude: 71.43, utcOffset: 5, date: { year: 2026, month: 6, day: 21 }, method: m.id, allowUnconfirmed: true })
  for (const f of FIELDS) if (a[f] !== b[f]) fail('NON-DETERMINISTIC', `${m.id} ${f}: ${a[f]} then ${b[f]}`)
}

console.log('')
console.log('=== 3. neighbouring days must not jump ===')
// A one-day step beyond a couple of minutes means a discontinuity. The Kazakh
// method is only valid to 55.4 N, and above that its Maghrib falls back from the
// previous sunset, which does switch on and off as the sun's reachability flips
// from one day to the next. That is a property of a method used outside its
// country, not a defect, so each method is checked only where it applies.
for (const m of METHODS) {
  if (m.highLatsThreshold == null) continue
  const limit = m.maxLatitude ?? 70
  for (const lat of [51.13, 62.03, 68.97].filter((l) => l <= limit)) {
    let prev = null
    for (let day = 1; day <= 365; day++) {
      const date = { year: 2026, month: 1, day: 1 }
      date.day = day
      const d = new Date(Date.UTC(2026, 0, day))
      const real = { year: 2026, month: d.getUTCMonth() + 1, day: d.getUTCDate() }
      const t = computePrayerTimes({ latitude: lat, longitude: 71.43, utcOffset: 5, date: real, method: m.id, allowUnconfirmed: true })
      if (prev) {
        for (const f of ['fajr', 'isha', 'sunrise', 'dhuhr', 'asr', 'maghrib']) {
          const step = Math.abs(circ(t[f], prev[f]))
          const limit = f === 'dhuhr' ? 20 : 25
          if (step > limit) fail('DISCONTINUITY', `${m.id} lat ${lat} ${f} moved ${step.toFixed(1)} min in one day`)
        }
      }
      prev = t
    }
  }
}

console.log('')
console.log('=== 4. timezone offsets are real offsets ===')
for (const zone of ZONES) {
  for (const date of [{ year: 2026, month: 1, day: 15 }, { year: 2026, month: 7, day: 15 }]) {
    const off = utcOffsetHours(zone, date)
    if (!Number.isFinite(off)) { fail('TZ NON-FINITE', `${zone} ${date.year}-${date.month}`); continue }
    if (off < -12 || off > 14) fail('TZ IMPLAUSIBLE', `${zone} = ${off}`)
    // Every real zone offset is a whole number of hours or a quarter-hour.
    const frac = Math.abs(off * 4 - Math.round(off * 4))
    if (frac > 1e-9) fail('TZ NOT QUARTER-HOUR', `${zone} = ${off}`)
  }
}

console.log('')
console.log('=== 5. the engine is not silently returning a constant ===')
// A method whose every output is the same number has collapsed, not solved.
for (const m of METHODS) {
  const vals = new Set()
  for (let day = 1; day <= 28; day++) {
    const t = computePrayerTimes({ latitude: 43.24, longitude: 76.89, utcOffset: 5, date: { year: 2026, month: 1, day }, method: m.id, allowUnconfirmed: true })
    for (const f of FIELDS) vals.add(`${f}:${t[f].toFixed(4)}`)
  }
  if (vals.size < FIELDS.length * 20) fail('TOO FEW DISTINCT VALUES', `${m.id} produced only ${vals.size}`)
}

console.log('')
console.log('=== 6. real places whose timezone is far from their meridian ===')
console.log('These are what broke the engine. Assigning an arbitrary zone to an')
console.log('arbitrary longitude hid it, because longitude -179 in UTC+0 is not a')
console.log('place. These are.')
for (const [label, lat, lng, off] of MISMATCHED) {
  const drift = Math.abs(off - lng / 15) * 60
  for (let month = 1; month <= 12; month++) {
    for (const day of [1, 15, 21]) {
      const date = { year: 2026, month, day }
      for (const m of METHODS) {
        const t = computePrayerTimes({ latitude: lat, longitude: lng, utcOffset: off, date, method: m.id, allowUnconfirmed: true, debug: true })
        for (let i = 0; i < FIELDS.length; i++) {
          for (let j = i + 1; j < FIELDS.length; j++) {
            if (!Number.isFinite(t[FIELDS[i]]) || !Number.isFinite(t[FIELDS[j]])) continue
            if (Math.abs(unwrapped(t, FIELDS[i]) - unwrapped(t, FIELDS[j])) * 60 < 0.05) {
              fail('MISMATCHED-COINCIDE', `${label} drift ${drift.toFixed(0)} min, ${m.id}, 2026-${month}-${day}: ${FIELDS[i]} == ${FIELDS[j]}`)
            }
          }
        }
        if (Number.isFinite(t.fajr) && Number.isFinite(t.sunrise) && circ(t.fajr, t.sunrise) > 0) {
          fail('MISMATCHED-ORDER', `${label} drift ${drift.toFixed(0)} min, ${m.id}, 2026-${month}-${day}: fajr after sunrise`)
        }
        const noon = midDay(julianDay(date.year, date.month, date.day)) - lng / 15 + off + (m.minutesAdded ?? 0) / 60
        if (Number.isFinite(t.dhuhr) && Math.abs(circ(t.dhuhr, noon)) > 1) {
          fail('MISMATCHED-DHUHR', `${label} drift ${drift.toFixed(0)} min, ${m.id}, 2026-${month}-${day}: off by ${circ(t.dhuhr, noon).toFixed(2)} min`)
        }
      }
    }
  }
  console.log(`  ${label.padEnd(36)} drift ${drift.toFixed(0).padStart(4)} min from its own meridian`)
}

console.log('')
console.log(`=== RESULT: ${failures} failures across ${cases} cases ===`)
if (failures) {
  console.log('by kind:')
  for (const [k, v] of [...byKind].sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(6)}  ${k}`)
  process.exit(1)
}
console.log('all invariants hold')
