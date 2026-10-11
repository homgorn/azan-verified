// Guards on the calculation core: the things that must fail loudly.
//
// A control that looks live but does nothing is worse than no control, which is
// the finding recorded in wiki/09 about azan.su's inert madhhab selector. These
// assertions exist so the same failure cannot be introduced here.

import { computePrayerTimes, formatTime, minutesBetween } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'
import { METHODS, confirmedMethods, getMethod, isMethodValidAt } from '../src/core/methods.mjs'

let failures = 0
let checks = 0

function check (name, fn) {
  checks++
  try {
    const r = fn()
    if (r === true) { console.log(`  ok    ${name}`); return }
    failures++
    console.log(`  FAIL  ${name}  ${r === false ? '' : r}`)
  } catch (e) {
    failures++
    console.log(`  FAIL  ${name}  threw: ${e.message}`)
  }
}

function expectThrow (fn, substring) {
  try {
    fn()
  } catch (e) {
    return e.message.includes(substring) ? true : `wrong error: ${e.message}`
  }
  return 'did not throw'
}

const almaty = { latitude: 43.238293, longitude: 76.945465 }
const almatyDate = { year: 2026, month: 9, day: 27 }
const almatyOffset = utcOffsetHours('Asia/Almaty', almatyDate)

console.log('='.repeat(70))
console.log('CORE GUARDS')
console.log('='.repeat(70))

console.log('\nTimezone pairing cannot be got wrong')
// Kyrgyzstan runs UTC+6 while its neighbour Kazakhstan moved to UTC+5 in March
// 2024. Pairing the Kyrgyz method with Asia/Almaty put every prayer exactly 60
// minutes out, uniformly, which reads as a parameter error and is not one. The
// registry therefore records the zones a method is used in, so the pairing is
// data rather than a judgement call.
check('every country-scoped method declares at least one timezone', () => {
  const missing = METHODS.filter((m) => m.countries?.length && !m.timezones?.length).map((m) => m.id)
  return missing.length === 0 ? true : `no timezones on: ${missing.join(', ')}`
})
check('every declared timezone is a real IANA zone', () => {
  const bad = []
  for (const m of METHODS) {
    for (const z of m.timezones ?? []) {
      const off = utcOffsetHours(z, { year: 2026, month: 1, day: 15 })
      const summer = utcOffsetHours(z, { year: 2026, month: 7, day: 15 })
      if (!Number.isFinite(off) || !Number.isFinite(summer)) bad.push(`${m.id}:${z}`)
    }
  }
  return bad.length === 0 ? true : `unresolvable: ${bad.join(', ')}`
})
check('Kyrgyzstan is UTC+6 and Kazakhstan is UTC+5, and the registry says so', () => {
  const d = { year: 2026, month: 7, day: 15 }
  const kg = getMethod('kyrgyzstan')
  const kz = getMethod('kazakhstan')
  const kgOff = utcOffsetHours(kg.timezones[0], d)
  const kzOff = utcOffsetHours(kz.timezones[0], d)
  if (kgOff === 6 && kzOff === 5) return true
  return `expected KG 6 and KZ 5, got KG ${kgOff} (${kg.timezones[0]}) and KZ ${kzOff} (${kz.timezones[0]})`
})
check('the Kyrgyz zone list does not contain its neighbour, so the 60 min error is detectable', () => {
  const kg = getMethod('kyrgyzstan')
  return kg.timezones.includes('Asia/Almaty')
    ? 'Asia/Almaty is in the Kyrgyz list, so a wrong pairing cannot be caught'
    : true
})

console.log('\nThe high-latitude rule must be a real parameter set')
check('methods that declare a threshold also declare both fractions', () => {
  const bad = METHODS.filter((m) => m.highLatsThreshold != null &&
    (m.highLatsFajrFrac == null || m.highLatsIshaFrac == null)).map((m) => m.id)
  return bad.length === 0 ? true : `threshold without fractions: ${bad.join(', ')}`
})
check('no method declares a night fraction outside 0 to 0.5', () => {
  const bad = METHODS.filter((m) =>
    (m.highLatsFajrFrac != null && (m.highLatsFajrFrac <= 0 || m.highLatsFajrFrac > 0.5)) ||
    (m.highLatsIshaFrac != null && (m.highLatsIshaFrac <= 0 || m.highLatsIshaFrac > 0.5))
  ).map((m) => m.id)
  return bad.length === 0 ? true : `out of range: ${bad.join(', ')}`
})
check('Kazakhstan is bounded to its own country, and Astana is inside it', () => {
  const kz = getMethod('kazakhstan')
  if (kz.maxLatitude == null) return 'no maxLatitude declared'
  if (isMethodValidAt('kazakhstan', 51.133333) !== true) return 'Astana at 51.13 N should be valid'
  if (isMethodValidAt('kazakhstan', 68.97) !== false) return "Murmansk's latitude should be out of scope for the Kazakh method"
  return true
})

console.log('\nUnconfirmed methods must fail loudly')

check('kazakhstan refuses without allowUnconfirmed', () =>
  expectThrow(
    () => computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'kazakhstan' }),
    'not published by its authority'
  ))

check('kazakhstan computes when the caller opts in', () => {
  const t = computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'kazakhstan', allowUnconfirmed: true })
  return Number.isFinite(t.fajr) ? true : 'produced a non-finite time'
})

check('tatarstan refuses without allowUnconfirmed', () =>
  expectThrow(
    () => computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'tatarstan' }),
    'not published by its authority'
  ))

console.log('\nSourced methods must work with no ceremony')

for (const id of confirmedMethods().map((m) => m.id)) {
  check(`${id} computes`, () => {
    const t = computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: id })
    return Number.isFinite(t.fajr) && Number.isFinite(t.isha) ? true : 'non-finite'
  })
}

console.log('\nUnknown and incomplete methods must be rejected')

check('unknown method id is rejected', () =>
  expectThrow(
    () => computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'nope' }),
    'Unknown calculation method'
  ))

check('a method with no angles cannot be constructed', () =>
  expectThrow(() => getMethod('kazakhstan').fajrAngle, 'never') === true
    ? 'flagged as complete, which is wrong'
    : (getMethod('kazakhstan').fajrAngle == null ? 'flagged correctly but angles missing' : true))

console.log('\nThe unconfirmed flag must actually be load-bearing')

check('every method carrying unconfirmed is excluded from confirmedMethods()', () => {
  const confirmed = new Set(confirmedMethods().map((m) => m.id))
  const leaks = METHODS.filter((m) => m.unconfirmed && confirmed.has(m.id)).map((m) => m.id)
  return leaks.length === 0 ? true : `leaking: ${leaks.join(', ')}`
})

check('every sourced method has a source string', () => {
  const missing = METHODS.filter((m) => !m.unconfirmed && !m.source).map((m) => m.id)
  return missing.length === 0 ? true : `no source: ${missing.join(', ')}`
})

console.log('\nTimezone resolution')

check('Asia/Kathmandu resolves to 5.75, not 5', () =>
  utcOffsetHours('Asia/Kathmandu', almatyDate) === 5.75 ? true : `got ${utcOffsetHours('Asia/Kathmandu', almatyDate)}`)

check('Asia/Almaty resolves to 5', () =>
  utcOffsetHours('Asia/Almaty', almatyDate) === 5 ? true : `got ${utcOffsetHours('Asia/Almaty', almatyDate)}`)

check('Almaty resolves to 5 in January, when it was 6 before 2024', () => {
  const before = utcOffsetHours('Asia/Almaty', { year: 2023, month: 6, day: 1 })
  const after = utcOffsetHours('Asia/Almaty', { year: 2026, month: 6, day: 1 })
  return (before === 6 && after === 5) ? true : `before=${before} after=${after}`
})

console.log('\nFormatting and ordering')

check('formatTime rounds to the nearest minute', () => formatTime(12.9999) === '13:00' ? true : `got ${formatTime(12.9999)}`)
check('formatTime wraps past midnight', () => formatTime(24.5) === '00:30' ? true : `got ${formatTime(24.5)}`)
check('formatTime survives a non-finite input', () => formatTime(NaN) === '--:--' ? true : `got ${formatTime(NaN)}`)
check('minutesBetween wraps across midnight', () => minutesBetween(23.5, 0.5) === 60 ? true : `got ${minutesBetween(23.5, 0.5)}`)

check('prayers are ordered fajr < sunrise < dhuhr < asr < maghrib < isha', () => {
  const t = computePrayerTimes({ ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'rf' })
  const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha]
  for (let i = 1; i < order.length; i++) {
    if (!(order[i] > order[i - 1])) return `field ${i} out of order: ${order.map(formatTime).join(' ')}`
  }
  return true
})

console.log('\nHanafi Asr must be later than Shafi, and the gap must be large')

check('hanafi asr is later than shafi asr', () => {
  const base = { ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'rf' }
  const h = computePrayerTimes({ ...base, shadowFactor: 2 })
  const s = computePrayerTimes({ ...base, shadowFactor: 1 })
  return h.asr > s.asr ? true : 'hanafi not later'
})

check('the asr gap exceeds 20 minutes', () => {
  const base = { ...almaty, date: almatyDate, utcOffset: almatyOffset, method: 'rf' }
  const h = computePrayerTimes({ ...base, shadowFactor: 2 })
  const s = computePrayerTimes({ ...base, shadowFactor: 1 })
  const gap = minutesBetween(s.asr, h.asr)
  return gap > 20 ? true : `gap only ${gap} min`
})

console.log(`\n${'-'.repeat(70)}`)
console.log(`${checks - failures}/${checks} guards passed`)
process.exit(failures === 0 ? 0 : 1)
