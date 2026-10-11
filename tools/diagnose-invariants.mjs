// Which invariant failures are real engine defects and which are bad tests?
//
// The sweep flagged five kinds. Two of them are my test being wrong: a linear
// arithmetic mean of sunrise and maghrib is not solar noon, and it is
// meaningless when either is NaN or when the pair straddles midnight. The rest
// look like real behaviour at high latitude, which is exactly the range a
// Kazakhstan-plus-Russia product has to survive, so each is reproduced here
// with its intermediate values rather than just its failure line.

import { METHODS } from '../src/core/methods.mjs'
import { computePrayerTimes } from '../src/core/prayer-times.mjs'
import { midDay, sunAngleTime, sunPosition, julianDay } from '../src/core/solar.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const hm = (h) => (Number.isFinite(h) ? `${String(Math.floor(((h % 24) + 24) % 24)).padStart(2, '0')}:${String(Math.round((((h % 24) + 24) % 24 % 1) * 60)).padStart(2, '0')}` : 'NaN')
const circ = (a, b) => { let d = (a - b) * 60; d = ((d % 1440) + 1440) % 1440; if (d > 720) d -= 1440; return d }

console.log('=== A. Maghrib returns NaN when the sun never sets. Is that reachable in scope? ===')
console.log('Kazakhstan reaches 55.4 N. Russia reaches 68.97 N at Murmansk, inhabited.')
console.log('Maghrib has NO fallback in the engine, unlike Fajr and Isha.\n')
for (const [label, lat] of [['Murmansk', 68.97], ['Yakutsk', 62.03], ['Petropavl KZ', 54.86], ['Astana', 51.13]]) {
  for (const m of ['mwl', 'rf', 'kazakhstan']) {
    const bad = []
    for (let month = 5; month <= 8; month++) {
      for (const day of [1, 11, 21]) {
        const t = computePrayerTimes({ latitude: lat, longitude: 40, utcOffset: 3, date: { year: 2026, month, day }, method: m, allowUnconfirmed: true })
        for (const f of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
          if (!Number.isFinite(t[f])) bad.push(`${month}/${day} ${f}`)
        }
      }
    }
    if (bad.length) console.log(`  ${label.padEnd(12)} ${m.padEnd(11)} NON-FINITE: ${bad.slice(0, 6).join(', ')}${bad.length > 6 ? ` ... ${bad.length} total` : ''}`)
  }
}
console.log('')
console.log('  Is sunset genuinely unreachable at Murmansk in midsummer?')
for (const m of [6, 7]) {
  const jd = julianDay(2026, m, 21)
  const decl = sunPosition(jd).declination
  const midnightAlt = Math.abs(68.97 + decl) - 90
  const s = sunAngleTime(jd, 0.833, 68.97, 1)
  console.log(`    2026-${m}-21  declination ${decl.toFixed(2)}  sun lowest altitude ${midnightAlt.toFixed(2)} deg  sunset at -0.833 reachable: ${Number.isFinite(s) ? 'yes' : 'NO'}`)
}

console.log('')
console.log('=== B. Fajr later than sunrise. Reproduce at 68.97 with mwl. ===')
for (const lat of [66.5, 68.97]) {
  for (const month of [5, 6, 7]) {
    const t = computePrayerTimes({ latitude: lat, longitude: 40, utcOffset: 3, date: { year: 2026, month, day: 21 }, method: 'mwl', allowUnconfirmed: true })
    const jd = julianDay(2026, month, 21)
    const decl = sunPosition(jd).declination
    const riseRaw = sunAngleTime(jd, 0.833, lat, -1)
    const noonLocal = midDay(jd) - 40 / 15 + 3
    console.log(`  lat ${lat} 2026-${month}-21  fajr ${hm(t.fajr)}  sunrise ${hm(t.sunrise)}  night-midpoint-alternative ${hm(noonLocal - 6)}`)
    console.log(`      sun lowest ${(Math.abs(lat + decl) - 90).toFixed(2)} deg   sunrise at -0.833 reachable: ${Number.isFinite(riseRaw) ? 'yes' : 'NO'}`)
  }
}
console.log('')
console.log('  So when sunrise is unreachable, the engine substitutes noonLocal - 6 for the sunrise')
console.log('  it then measures the night from, and Fajr is placed a fraction of that night before it.')
console.log('  If the substituted sunrise is EARLIER than the real one, Fajr lands after real sunrise.')

console.log('')
console.log('=== C. The one-day discontinuity, kazakhstan at 68.97 ===')
let prev = null
for (let day = 1; day <= 31; day++) {
  const date = { year: 2026, month: 6, day }
  const t = computePrayerTimes({ latitude: 68.97, longitude: 71.43, utcOffset: 5, date, method: 'kazakhstan', allowUnconfirmed: true })
  if (prev) {
    const step = Math.abs(circ(t.fajr, prev.fajr))
    if (step > 25) {
      const jd = julianDay(2026, 6, day)
      const decl = sunPosition(jd).declination
      console.log(`  day ${day}: fajr ${hm(prev.fajr)} -> ${hm(t.fajr)}  step ${step.toFixed(1)} min`)
      console.log(`      sunrise ${hm(t.sunrise)}  isha ${hm(t.isha)}  sun lowest ${(Math.abs(68.97 + decl) - 90).toFixed(2)} deg`)
      console.log(`      rise reachable ${Number.isFinite(sunAngleTime(jd, 2.04, 68.97, -1)) ? 'yes' : 'NO'}   set reachable ${Number.isFinite(sunAngleTime(jd, 2.04, 68.97, 1)) ? 'yes' : 'NO'}`)
    }
  }
  prev = t
}

console.log('')
console.log('=== D. Does the engine expose night length, so this is diagnosable at all? ===')
const t = computePrayerTimes({ latitude: 68.97, longitude: 71.43, utcOffset: 5, date: { year: 2026, month: 6, day: 21 }, method: 'kazakhstan', allowUnconfirmed: true })
console.log(`  result keys: ${Object.keys(t).join(', ')}`)
console.log(`  midnight ${hm(t.midnight)}  (derived from sunset plus half the night, so it inherits every night bug)`)
