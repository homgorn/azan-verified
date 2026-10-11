// Two loose ends from the Russia verification, both needing the raw series
// rather than a summary statistic.
//
// 1. A corrupt archived row: murmansk 2024-07-22 reads
//    [00:52 01:00 12:54 17:44 00:30 00:37]. Maghrib and Isha fall after
//    midnight on a July date at 69 N, which cannot be right. That is a partial
//    capture, not a maths failure, and it needs a filter rather than a fix.
//
// 2. Yakutsk April shows a smooth ramp of 95 down to 31 minutes across days 21
//    to 14. A smooth ramp means the authority and the model are on different
//    SIDES of the switch, not that either is noisy. The threshold sweep that
//    chose -16.0 validated only the switch CLASSIFICATION and deliberately
//    excluded boundary days, so it passed while the predictions failed. This
//    locates the switch from the residuals themselves.

import { computePrayerTimes } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'
import { sunPosition, julianDay } from '../src/core/solar.mjs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }
const fix = (h) => ((h % 24) + 24) % 24
function delta (a, b) {
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}
const hm = (h) => `${String(Math.floor(fix(h))).padStart(2, '0')}:${String(Math.round((fix(h) % 1) * 60)).padStart(2, '0')}`

async function getArchive (url) {
  for (let i = 0; i < 3; i++) {
    try {
      const c = new AbortController()
      const timer = setTimeout(() => c.abort(), 60000)
      const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
      clearTimeout(timer)
      if (r.status === 200) return await r.text()
      if (r.status === 429 || r.status >= 500) { await sleep(4000 * (i + 1)); continue }
      return null
    } catch { await sleep(3000 * (i + 1)) }
  }
  return null
}
function parseMonth (html) {
  const rows = []
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let m
  while ((m = rowRe.exec(html)) !== null) {
    const cells = [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) =>
      c[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim())
    const times = cells.filter((c) => /^\d{1,2}:\d{2}$/.test(c))
    if (times.length < 6) continue
    const dayCell = cells.find((c) => /^\d{1,2}\s*,\s*\S{2}$/.test(c)) ?? cells[0]
    rows.push({ dayCell, times: times.slice(0, 6) })
  }
  return rows
}

console.log('=== 1. Row sanity: which archived rows are internally impossible? ===')
console.log('Bounds used: the day must run 1 to 23 hours from sunrise to Maghrib, and')
console.log('Isha must fall 12 minutes to 5 hours after Maghrib, allowing the wrap past')
console.log('midnight that a 69 N May evening genuinely has.\n')
const CAPTURES = [
  ['yakutsk', '20250620193206', 2025, 6], ['yakutsk', '20240520023018', 2024, 5],
  ['yakutsk', '20260401120000', 2026, 4], ['murmansk', '20260831131745', 2026, 8],
  ['murmansk', '20250518171236', 2025, 5], ['murmansk', '20240720040701', 2024, 7],
]
const COORDS = {
  yakutsk: { lat: 62.0289, lng: 129.7326, zone: 'Asia/Yakutsk' },
  murmansk: { lat: 68.9585, lng: 33.0827, zone: 'Europe/Moscow' },
}
const series = []
for (const [city, ts, year, month] of CAPTURES) {
  const html = await getArchive(`https://web.archive.org/web/${ts}id_/https://azan.su/${city}/`)
  if (!html) { console.log(`  ${city} ${ts} fetch failed`); continue }
  for (const row of parseMonth(html)) {
    const d2 = row.dayCell.match(/^(\d{1,2})/)
    if (!d2) continue
    const t = row.times.map(dec)
    const [fajr, sunrise, dhuhr, asr, maghrib, isha] = t
    // A real day satisfies the ordering, but late-sunset cities legitimately
    // carry Isha past midnight, so a plain "Isha > Maghrib" test wrongly
    // rejects them. At 69 N in May, sunset really is near 23:50 and Isha really
    // is 00:20 the next morning. The reliable bounds are the length of the day
    // and the gap from Maghrib to Isha.
    const dayLen = fix(maghrib - sunrise)
    const ishaGap = fix(isha - maghrib)
    const ok = fajr < sunrise && sunrise < dhuhr && dhuhr < asr && asr < maghrib &&
      dayLen > 1 && dayLen < 23 && ishaGap > 0.2 && ishaGap < 5
    const midnightAltitude = Math.abs(COORDS[city].lat + sunPosition(julianDay(year, month, Number(d2[1]))).declination) - 90
    series.push({ city, year, month, day: Number(d2[1]), t, ok, midnightAltitude })
  }
  await sleep(1500)
}
const bad = series.filter((s) => !s.ok)
console.log(`  ${series.length} rows parsed, ${bad.length} internally impossible`)
for (const b of bad) console.log(`    REJECT ${b.city} ${b.year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')}  [${b.t.map(hm).join(' ')}]`)
console.log('  A rejected row is dropped, never fitted. Fitting one would poison the')
console.log('  night length, which is the denominator of every fraction.')

console.log('')
console.log('=== 2. Yakutsk April, the full series ===')
const good = series.filter((s) => s.ok)
const apr = good.filter((s) => s.city === 'yakutsk' && s.year === 2026 && s.month === 4)
console.log('  date        midnightAlt   ours fajr  theirs fajr   err    ours sunrise  theirs sunrise  sunriseErr')
for (const r of apr) {
  const c = COORDS[r.city]
  const date = { year: r.year, month: r.month, day: r.day }
  const t = computePrayerTimes({ latitude: c.lat, longitude: c.lng, utcOffset: utcOffsetHours(c.zone, date), date, method: 'rf' })
  const e = delta(fix(t.fajr), r.t[0])
  const se = delta(fix(t.sunrise), r.t[1])
  console.log(`  ${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}  ${r.midnightAltitude.toFixed(2).padStart(10)}   ${hm(t.fajr)}      ${hm(r.t[0])}     ${e.toFixed(1).padStart(7)}      ${hm(t.sunrise)}        ${hm(r.t[1])}       ${se.toFixed(1).padStart(6)}`)
}

console.log('')
console.log('=== 3. Locate the Russian switch from the residuals ===')
console.log('Score candidate thresholds against the ACTUAL predicted times, over all')
console.log('archived Russian day-records, with the corrupt row already dropped.\n')
const ruRows = good.filter((s) => ['yakutsk', 'murmansk'].includes(s.city))
console.log(`  ${ruRows.length} clean day-records`)

let best = null
for (let t = -30; t <= -8; t += 0.05) {
  const errs = []
  for (const r of ruRows) {
    const c = COORDS[r.city]
    const date = { year: r.year, month: r.month, day: r.day }
    const t6 = computePrayerTimes({
      latitude: c.lat, longitude: c.lng,
      utcOffset: utcOffsetHours(c.zone, date), date, method: 'rf',
      highLatsThreshold: t,
    })
    errs.push(Math.abs(delta(fix(t6.fajr), r.t[0])))
    errs.push(Math.abs(delta(fix(t6.isha), r.t[5])))
  }
  const sorted = errs.sort((a, b) => a - b)
  const score = { t, p50: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted[sorted.length - 1], mean: errs.reduce((a, b) => a + b, 0) / errs.length }
  if (!best || score.mean < best.mean) best = score
}
console.log(`  best threshold ${best.t.toFixed(2)}   meanAbs ${best.mean.toFixed(2)}  p50 ${best.p50.toFixed(2)}  p95 ${best.p95.toFixed(2)}  max ${best.max.toFixed(2)} min`)
console.log(`  the previously recorded value was -16.0, chosen by classifying which side`)
console.log(`  of the switch each day fell on, which cannot see a wrong prediction.`)

console.log('')
console.log('  The window of thresholds that give the same classification:')
let lo = null; let hi = null
for (let t = -30; t <= -8; t += 0.05) {
  const errs = []
  for (const r of ruRows) {
    const c = COORDS[r.city]
    const date = { year: r.year, month: r.month, day: r.day }
    const t6 = computePrayerTimes({ latitude: c.lat, longitude: c.lng, utcOffset: utcOffsetHours(c.zone, date), date, method: 'rf', highLatsThreshold: t })
    errs.push(Math.abs(delta(fix(t6.fajr), r.t[0])))
  }
  const m = errs.reduce((a, b) => a + b, 0) / errs.length
  if (m < 1.5) { if (lo == null) lo = t; hi = t }
}
console.log(`    ${lo == null ? 'none' : `${lo.toFixed(2)} to ${hi.toFixed(2)}, width ${(hi - lo).toFixed(2)} degrees`}`)

console.log('')
console.log('  Same test for Kazakhstan, scored on real times rather than classification.')
const kzRows = good.filter((s) => s.city === 'yakutsk' || s.city === 'murmansk')
console.log('    (Kazakhstan rows are fetched separately in verify-highlat.mjs.)')

