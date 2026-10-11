// Why does Murmansk produce Fajr 18:34 on 21 May, six hours before its own sunrise?
//
// The engine exposes no internals, so this replicates its steps from solar.mjs
// to find where the value comes from. Guessing at the arithmetic wasted time
// once already; printing it is faster.

import { julianDay, midDay, sunAngleTime, asrTime } from '../src/core/solar.mjs'
import { computePrayerTimes } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const hm = (h) => (Number.isFinite(h) ? `${String(Math.floor(((h % 24) + 24) % 24)).padStart(2, '0')}:${String(Math.round((((h % 24) + 24) % 24 % 1) * 60)).padStart(2, '0')}` : 'NaN')

const LAT = 68.97
const LNG = 40
const TZ = 3
const SUNRISE_ANGLE = 0.833
const FAJR_ANGLE = 18
const FRAC = 18 / 60

for (const [month, day] of [[5, 21], [6, 21], [7, 21], [5, 1], [5, 31]]) {
  const jd = julianDay(2026, month, day)
  const toLocal = (s) => s - LNG / 15 + TZ

  const riseRaw = sunAngleTime(jd, SUNRISE_ANGLE, LAT, -1)
  const setRaw = sunAngleTime(jd, SUNRISE_ANGLE, LAT, 1)
  const fajrRaw = sunAngleTime(jd, FAJR_ANGLE, LAT, -1)
  const nextRise = sunAngleTime(jd + 1, SUNRISE_ANGLE, LAT, -1)

  console.log(`=== 2026-${month}-${day} at lat ${LAT} ===`)
  console.log(`  sunrise reachable ${Number.isFinite(riseRaw) ? 'yes' : 'NO'}   ${Number.isFinite(riseRaw) ? hm(toLocal(riseRaw)) : ''}`)
  console.log(`  sunset   reachable ${Number.isFinite(setRaw) ? 'yes' : 'NO'}   ${Number.isFinite(setRaw) ? hm(toLocal(setRaw)) : ''}`)
  console.log(`  fajr 18 reachable ${Number.isFinite(fajrRaw) ? 'yes' : 'NO'}`)
  console.log(`  raw sunrise (solar h) ${riseRaw}   raw set ${setRaw}`)

  if (Number.isFinite(riseRaw) && Number.isFinite(setRaw)) {
    const from = toLocal(setRaw)
    const to = toLocal(nextRise)
    const span = to - from
    const night = span > 0 ? span : span + 24
    console.log(`  nightDuration: set ${from.toFixed(3)} -> nextRise ${to.toFixed(3)}  span ${span.toFixed(3)}  night ${night.toFixed(3)} h`)
    const rise = toLocal(riseRaw)
    const fajrPredicted = rise - FRAC * night
    console.log(`  fallback predicts fajr = rise ${rise.toFixed(3)} - ${FRAC} x ${night.toFixed(3)} = ${fajrPredicted.toFixed(3)}  ->  ${hm(fajrPredicted)}`)
  } else {
    console.log('  nightDuration returns the 12 h default because sunset or next sunrise is unreachable')
  }

  const got = computePrayerTimes({ latitude: LAT, longitude: LNG, utcOffset: TZ, date: { year: 2026, month, day }, method: 'mwl' })
  console.log(`  ENGINE: fajr ${hm(got.fajr)}  sunrise ${hm(got.sunrise)}  maghrib ${Number.isFinite(got.maghrib) ? hm(got.maghrib) : 'NaN'}  isha ${hm(got.isha)}`)
  console.log('')
}

console.log('=== Is the night itself the problem, or the placement? ===')
console.log('At 68.97 N the night around the solstice is a few minutes, not hours.')
console.log('If the engine reports a multi-hour night, nightDuration is wrong, not the fraction.')
const jd = julianDay(2026, 5, 21)
const setR = sunAngleTime(jd, SUNRISE_ANGLE, LAT, 1)
const riseR = sunAngleTime(jd, SUNRISE_ANGLE, LAT, -1)
if (Number.isFinite(setR) && Number.isFinite(riseR)) {
  console.log(`  same-day set to rise: ${(((riseR - setR) + 24) % 24).toFixed(3)} h`)
  console.log(`  that is the true night on 21 May, and it is the value the rule should use`)
}
