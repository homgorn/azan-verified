// Re-verify Kyrgyzstan and Uzbekistan end to end, through the engine.
//
// Both were solved before the engine was corrected. The `toLocal` fix moved
// minutesAdded onto every prayer, the night moved into the solar frame, and
// Maghrib and sunrise gained fallbacks. Any of those could have moved their
// numbers without invalidating the claim, because the claim was made once and
// never re-run. This re-runs them against the authority.

import { computePrayerTimes } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'
import { readFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const fix = (h) => ((h % 24) + 24) % 24
function delta (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}
const st = (xs) => {
  const v = xs.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return 'n=0'
  return `n=${String(v.length).padStart(4)} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2).padStart(5)} p50=${v[Math.floor(v.length / 2)].toFixed(2).padStart(5)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2).padStart(5)} max=${v[v.length - 1].toFixed(2).padStart(5)}`
}

async function get (url, timeout = 45000) {
  const c = new AbortController()
  const timer = setTimeout(() => c.abort(), timeout)
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
    return { status: r.status, body: await r.text() }
  } catch (e) { return { status: 0, error: e.name === 'AbortError' ? 'TIMEOUT' : e.message } } finally { clearTimeout(timer) }
}

console.log('=== KYRGYZSTAN: the endpoint that actually answers ===')
// Two non-obvious requirements, and missing either one reads as "no API here":
//   - the path needs a trailing dot, /calendar/. not /calendar/
//   - the parameters are lat and lng, NOT latitude and longitude
// The 400 body says "Invalid coordinates", which is misleading: the coordinates
// were fine, the parameter names were not.
// It returns the CURRENT DAY only, so this is a one-day check, not a range.
const KG_URL = 'https://muftiyat.kg/ru/api/v1/calendar/.'
const BISHKEK = { lat: 42.8746, lng: 74.5698, zone: 'Asia/Bishkek' }
const kg = await get(`${KG_URL}?lat=${BISHKEK.lat}&lng=${BISHKEK.lng}`)
if (kg.status !== 200) {
  console.log(`  ${kg.status}  ${KG_URL}  ${kg.error ?? ''}`)
} else {
  const j = JSON.parse(kg.body)
  console.log(`  200  ${KG_URL}?lat=..&lng=..`)
  console.log('  top-level keys: ' + Object.keys(j).join(', '))
  const rec = j.prayertimes?.[0]
  if (!rec) { console.log('  no prayertimes array') } else {
    console.log(`  fields: ${Object.keys(rec).join(', ')}`)
    console.log(`  serves ${rec.date} only, and publishes sunset and tahajjud that the engine does not model`)
    const parts = rec.date.split('-').map(Number)
    const date = { year: parts[2], month: parts[1], day: parts[0] }
    // Asia/Bishkek, not Asia/Almaty. Kyrgyzstan stayed on UTC+6 while Kazakhstan
    // moved to UTC+5 in March 2024, and the two are neighbours. Using Almaty put
    // every single prayer 60 minutes out, uniformly, which is the signature of a
    // timezone error and not of a parameter error.
    const t = computePrayerTimes({
      latitude: BISHKEK.lat, longitude: BISHKEK.lng,
      utcOffset: utcOffsetHours(BISHKEK.zone, date), date, method: 'kyrgyzstan', allowUnconfirmed: true,
    })
    console.log('')
    console.log(`  Bishkek ${rec.date}, engine vs authority`)
    const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
    const errs = []
    for (const k of order) {
      const e = delta(fix(t[k]), dec(rec[k]))
      errs.push(e)
      const ours = `${String(Math.floor(fix(t[k]))).padStart(2, '0')}:${String(Math.round((fix(t[k]) % 1) * 60)).padStart(2, '0')}`
      console.log(`    ${k.padEnd(8)} ours ${ours}  authority ${rec[k]}  diff ${e >= 0 ? '+' : ''}${e.toFixed(2)} min`)
    }
    console.log('   ', st(errs))
    console.log('')
    console.log(`  sunset, authority only:  ${rec.sunset}`)
    console.log(`  tahajjud, authority only: ${rec.tahajjud}   (Qiyam, not modelled)`)
    console.log(`  maghrib minus sunset:    ${(delta(dec(rec.maghrib), dec(rec.sunset))).toFixed(2)} min, which is the precautionary delay`)
  }
}

console.log('')
console.log('=== UZBEKISTAN: the one published day the authority exposes ===')
for (const locale of ['ru', 'oz', 'en']) {
  const r = await get(`https://muslim.uz/${locale}`)
  if (r.status !== 200) { console.log(`  muslim.uz/${locale}  ${r.status}  ${r.error ?? ''}`); continue }
  const times = [...new Set([...r.body.matchAll(/\b([0-2]\d):([0-5]\d)\b/g)].map((m) => m[0]))]
  console.log(`  muslim.uz/${locale}  ${r.status}  ${r.body.length}B  first six times: ${times.slice(0, 6).join(' ')}`)
}
console.log('')
console.log('  The engine, for the same place and date, with the registry entry:')
const published = { fajr: '04:57', sunrise: '06:15', dhuhr: '12:14', asr: '16:25', maghrib: '18:16', isha: '19:31' }
const date = { year: 2026, month: 9, day: 27 }
const t = computePrayerTimes({ latitude: 41.2995, longitude: 69.2401, utcOffset: 5, date, method: 'uzbekistan', allowUnconfirmed: true })
const errs = []
for (const k of Object.keys(published)) {
  const e = delta(fix(t[k]), dec(published[k]))
  errs.push(e)
  const ours = `${String(Math.floor(fix(t[k]))).padStart(2, '0')}:${String(Math.round((fix(t[k]) % 1) * 60)).padStart(2, '0')}`
  console.log(`    ${k.padEnd(8)} ours ${ours}  published ${published[k]}  diff ${e >= 0 ? '+' : ''}${e.toFixed(2)} min`)
}
console.log('   ', st(errs))
console.log('')
console.log('  Note the columns are named Shuruk, not sunrise, in the Uzbek publication.')
console.log('  Our field ordering matches: fajr, sunrise, dhuhr, asr, maghrib, isha.')

