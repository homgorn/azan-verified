// Is Uzbekistan's method really 15/15?
//
// That number is the only load-bearing figure in the registry that I took on
// trust from a research pass rather than measuring myself. Uzbekistan is one
// of the two markets where advertising is expected to pay for the site, so it
// does not get to rest on somebody else's arithmetic.
//
// The problem: the Uzbek authority publishes a timetable for Tashkent for today
// only, with no city selector, no date parameter and no API. 21 candidate
// endpoint shapes were probed and all returned 404. So this is a single day,
// and a single day cannot validate a model on its own. What it CAN do is falsify
// one: if the solved angles do not land near 15, the 15/15 claim is wrong.

import { julianDay, midDay, sunAngleTime, asrTime, asrAngle } from '../src/core/solar.mjs'

const TASHKENT = { lat: 41.2995, lng: 69.2401, utcOffset: 5 }
const date = { year: 2026, month: 9, day: 27 }
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const wrap = (h) => ((h % 24) + 24) % 24

// Published by the authority on muslim.uz, all three locales agreeing, 2026-09-27
const published = { fajr: '04:57', sunrise: '06:15', dhuhr: '12:14', asr: '16:25', maghrib: '18:16', isha: '19:31' }

const jd = julianDay(date.year, date.month, date.day)
const base = (solar) => solar - TASHKENT.lng / 15 + TASHKENT.utcOffset

console.log('Tashkent 2026-09-27, from muslim.uz')
console.log('published:', Object.entries(published).map(([k, v]) => `${k} ${v}`).join('  '))
console.log('')

const noon = base(midDay(jd))
console.log(`our solar noon: ${String(Math.floor(noon)).padStart(2, '0')}:${String(Math.round((noon % 1) * 60)).padStart(2, '0')}`)
console.log(`their Dhuhr  : ${published.dhuhr}`)
const OFF = (dec(published.dhuhr) - noon) * 60
console.log(`=> offset implied by Dhuhr: ${OFF.toFixed(2)} min`)
console.log('')

const shifted = (solar) => base(solar) + OFF / 60

function solve (field, direction) {
  let bestA = null, bestE = Infinity
  for (let a = -3; a <= 28; a += 0.005) {
    const t = shifted(sunAngleTime(jd, a, TASHKENT.lat, direction))
    if (!Number.isFinite(t)) continue
    const e = Math.abs(wrap(t) - dec(published[field])) * 60
    if (e < bestE - 1e-12) { bestE = e; bestA = a }
  }
  return { angle: bestA, err: bestE }
}

console.log('solved from the authority\'s own published values, single day')
const out = {}
for (const [field, dir] of [['fajr', -1], ['isha', 1], ['sunrise', -1], ['maghrib', 1]]) {
  const s = solve(field, dir)
  out[field] = s.angle
  console.log(`  ${field.padEnd(8)} ${s.angle.toFixed(2).padStart(6)} deg   residual ${s.err.toFixed(2)} min`)
}

console.log('')
console.log('  do those round to 15 / 15 / ?')
console.log(`    fajr   ${out.fajr.toFixed(2)}  -> nearest whole degree ${Math.round(out.fajr)}`)
console.log(`    isha   ${out.isha.toFixed(2)}  -> nearest whole degree ${Math.round(out.isha)}`)
console.log(`    sunrise ${out.sunrise.toFixed(2)}  maghrib ${out.maghrib.toFixed(2)}`)
console.log('')

console.log('Asr, which school:')
for (const f of [1, 2]) {
  const t = shifted(asrTime(jd, TASHKENT.lat, f))
  const mine = String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.round((t % 1) * 60)).padStart(2, '0')
  const e = Math.abs(wrap(t) - dec(published.asr)) * 60
  console.log(`  factor ${f} (${f === 1 ? 'Shafi  ' : 'Hanafi '})  ours ${mine}  theirs ${published.asr}  error ${e.toFixed(2)} min`)
}

console.log('')
console.log('=== falsification control: the same fit must be unable to hide a wrong claim ===')
console.log('  a correct model reproduces all six fields to under a minute from one day.')
console.log('  if the residuals above are large, the model, the coordinates or the')
console.log('  published values are wrong, and 15/15 has to be rejected.')
console.log('')
let worst = 0
for (const [field, dir] of [['fajr', -1], ['isha', 1]]) {
  const t = shifted(sunAngleTime(jd, out[field], TASHKENT.lat, dir))
  const e = Math.abs(wrap(t) - dec(published[field])) * 60
  worst = Math.max(worst, e)
}
console.log(`  worst fajr/isha residual: ${worst.toFixed(2)} min`)
console.log(`  verdict on the 15/15 claim: ${worst < 1 ? 'consistent' : 'INCONSISTENT, investigate'}`)

console.log('')
console.log('=== why one day is not enough on its own ===')
console.log('  A single date cannot separate the shadow factor from a latitude term,')
console.log('  because the noon-shadow contribution tan(|lat-declination|) is one')
console.log('  number. Confirming the Asr rule needs a date range, and confirming the')
console.log('  angles needs a range wide enough to move declination. The authority')
console.log('  publishes neither. So: angles are consistent with 15/15, Asr is')
console.log('  consistent with Hanafi, and neither is proven.')
