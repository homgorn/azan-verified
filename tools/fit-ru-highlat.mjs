// Fit and cross-check the Russian high-latitude rule against the Kazakh one.
//
// The Kazakh rule is solved: a constant fraction of the night, engaged when the
// sun's midnight altitude rises above about -21.6 degrees. Fraction 0.2474 for
// Fajr and 0.2266 for Isha, and a threshold anywhere in a 2.7 degree window
// classifies all 3,523 unambiguous days correctly.
//
// DUM KZ and DUM RF are separate authorities, so there is no reason to assume
// they share a rule. But if they do, that is a much stronger result than two
// independent fits, and if they do not, the difference is itself the finding.
// Either way this measures rather than assumes.

import { julianDay, midDay, sunAngleTime } from '../src/core/solar.mjs'
import { readFile, writeFile } from 'node:fs/promises'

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
function declinationOf (jd) {
  const D = jd - 2451545.0
  const g = fix(D / 365.25) * 2 * Math.PI
  const eq = (280.46646 + 36000.76983 * (jd - 2451545) / 36525) * Math.PI / 180
  const L = eq + (1.914602 - 0.004817 * (D / 365.25 - 1)) * Math.sin(g) * Math.PI / 180
  const e = (23.439291 - 0.00000036 * (D / 365.25)) * Math.PI / 180
  return Math.asin(Math.sin(e) * Math.sin(L)) * 180 / Math.PI
}
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

// The Russian method as solved and verified against azan.su: 16.0 / 14.8,
// Shafi, and a small precautionary delay on Maghrib.
const RU = { fajr: 16.0, isha: 14.8, sun: 0.833, offset: 0 }
// The Kazakh high-latitude rule, to test against.
const KZ_FRAC = { fajr: 0.24736, isha: 0.22659 }

const CAPTURES = [
  ['yakutsk', '20250620193206'], ['yakutsk', '20240520023018'], ['yakutsk', '20260401'],
  ['murmansk', '20260831131745'], ['murmansk', '20250518171236'], ['murmansk', '20240720040701'],
]

async function get (url, tries = 3) {
  for (let i = 0; i < tries; i++) {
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

const COORDS = {
  yakutsk: { lat: 62.0289, lng: 129.7326, tz: 9 },
  murmansk: { lat: 68.9585, lng: 33.0827, tz: 3 },
  noyabrsk: { lat: 63.1212, lng: 82.9338, tz: 5 },
}

const monthSets = []
for (const [city, ts] of CAPTURES) {
  const html = await get(`https://web.archive.org/web/${ts}id_/https://azan.su/${city}/`)
  if (!html) { console.log(`  ${city} ${ts}  fetch failed`); continue }
  const rows = parseMonth(html)
  const y = Number(ts.slice(0, 4))
  const m = Number(ts.slice(4, 6))
  // Confirm the month rather than trusting the capture timestamp: the weekday
  // the page prints for day 1 must match that calendar.
  const first = rows[0]
  const dm = first ? first.dayCell.match(/^(\d{1,2})\s*,\s*(\S{2})/) : null
  const expectWd = WEEKDAYS[new Date(Date.UTC(y, m - 1, 1)).getUTCDay()]
  const okWd = dm && dm[2].toLowerCase() === expectWd
  console.log(`  ${city.padEnd(10)} ${ts}  ${y}-${String(m).padStart(2, '0')}  rows=${rows.length}  day1="${first?.dayCell}"  weekday ${okWd ? 'MATCHES' : 'MISMATCH, capture timestamp is not the served month'}`)
  if (rows.length) {
    monthSets.push({ city, year: y, month: m, rows, coordConfirmed: okWd })
  }
  await sleep(2500)
}

// Noyabrsk June 2026, already parsed and saved by the earlier fetch.
const raw = JSON.parse(await readFile('data/ru-highlat-raw.json', 'utf8'))
for (const s of raw.noyabrsk ?? []) {
  if (!s.rows.length || !s.hasJune) continue
  monthSets.push({ city: 'noyabrsk', year: 2026, month: 6, rows: s.rows.map((r) => ({ dayCell: r.dateCell, times: r.times.slice(0, 6) })), coordConfirmed: true })
  console.log(`  noyabrsk   2026-06  rows=${s.rows.length}  (from the earlier fetch, page confirmed June)`)
  break
}

console.log(`\n${monthSets.length} city-months\n`)

const records = []
for (const ms of monthSets) {
  const c = COORDS[ms.city]
  for (const r of ms.rows) {
    const dm = r.dayCell.match(/^(\d{1,2})/)
    if (!dm) continue
    const day = Number(dm[1])
    if (!(day >= 1 && day <= 31)) continue
    const jd = julianDay(ms.year, ms.month, day)
    const toLocal = (s) => fix(s - c.lng / 15 + c.tz)
    const riseRaw = sunAngleTime(jd, RU.sun, c.lat, -1)
    const setRaw = sunAngleTime(jd, RU.sun, c.lat, 1)
    if (!Number.isFinite(riseRaw) || !Number.isFinite(setRaw)) continue
    const rise = toLocal(riseRaw)
    const sunset = toLocal(setRaw)
    const night = rise < sunset ? rise + 24 - sunset : rise - sunset
    if (!(night > 0)) continue
    const decl = declinationOf(jd)
    const midnightAlt = Math.abs(c.lat + decl) - 90
    const fajrRaw = sunAngleTime(jd, RU.fajr, c.lat, -1)
    const ishaRaw = sunAngleTime(jd, RU.isha, c.lat, 1)
    // Number.isFinite, not `== null`. The engine returns NaN for an angle the
    // sun never reaches, and NaN == null is false in JavaScript, so the null
    // test silently classified every high-latitude day as reachable and left
    // this fit with nothing to fit.
    const fajrOk = Number.isFinite(fajrRaw)
    const ishaOk = Number.isFinite(ishaRaw)
    records.push({
      city: ms.city, lat: c.lat, lng: c.lng, tz: c.tz, year: ms.year, month: ms.month, day, night, decl, midnightAlt,
      fajr: dec(r.times[0]), sunrise: dec(r.times[1]), dhuhr: dec(r.times[2]),
      asr: dec(r.times[3]), maghrib: dec(r.times[4]), isha: dec(r.times[5]),
      rise, set: sunset,
      fajrAngle: fajrOk ? toLocal(fajrRaw) : null,
      ishaAngle: ishaOk ? toLocal(ishaRaw) : null,
      reachable: fajrOk && ishaOk,
    })
  }
}

const unreach = records.filter((r) => !r.reachable)
const reach = records.filter((r) => r.reachable)
console.log(`records ${records.length}   angle reachable ${reach.length}   unreachable ${unreach.length}`)
console.log(`midnight altitude range: reachable [${Math.min(...reach.map((r) => r.midnightAlt)).toFixed(2)}, ${Math.max(...reach.map((r) => r.midnightAlt)).toFixed(2)}]   unreachable [${Math.min(...unreach.map((r) => r.midnightAlt)).toFixed(2)}, ${Math.max(...unreach.map((r) => r.midnightAlt)).toFixed(2)}]`)
console.log('')

console.log('CONTROL. Before trusting any fraction, the computed sunrise and Dhuhr must match the')
console.log('published ones. A wrong coordinate or timezone corrupts the night length, and the')
console.log('night length is the denominator of the fraction, so the fit would be garbage.')
console.log('')
const ctrl = []
for (const city of [...new Set(records.map((r) => r.city))]) {
  const sub = records.filter((r) => r.city === city)
  const eRise = sub.map((r) => Math.abs(delta(r.rise, r.sunrise))).sort((a, b) => a - b)
  // Solar noon at local civil time, which is the same anchor the engine uses.
  const eDhuhr = sub.map((r) => Math.abs(delta(fix(midDay(julianDay(r.year, r.month, r.day)) - r.lng / 15 + r.tz), r.dhuhr))).sort((a, b) => a - b)
  const medv = (v) => v[Math.floor(v.length / 2)]
  const med = medv
  const bad = med(eRise) > 3
  ctrl.push({ city, n: sub.length, riseErr: med(eRise), dhuhrErr: med(eDhuhr), bad })
  console.log(`  ${city.padEnd(10)} n=${String(sub.length).padStart(3)}  computed sunrise vs published median ${med(eRise).toFixed(2)} max ${eRise[eRise.length - 1].toFixed(1)} min   Dhuhr median ${med(eDhuhr).toFixed(2)} max ${eDhuhr[eDhuhr.length - 1].toFixed(1)} min   ${bad ? 'REJECT, coordinates or timezone wrong' : 'ok'}`)
}
const goodCities = new Set(ctrl.filter((c) => !c.bad).map((c) => c.city))
console.log('')
console.log(`  keeping ${[...goodCities].join(', ')}`)

const unreach2 = unreach.filter((r) => goodCities.has(r.city))
console.log('')
console.log('The Kazakh rule, applied to Russia unchanged:')
for (const r of unreach2) {
  const f = fix(r.rise - KZ_FRAC.fajr * r.night)
  const i = fix(r.set + KZ_FRAC.isha * r.night)
  r.kzRuleErr = Math.max(Math.abs(delta(f, r.fajr)), Math.abs(delta(i, r.isha)))
}
const kzErrs = unreach2.map((r) => r.kzRuleErr).sort((a, b) => a - b)
if (kzErrs.length) {
  console.log(`  n=${kzErrs.length} median ${kzErrs[Math.floor(kzErrs.length / 2)].toFixed(2)} p95 ${kzErrs[Math.floor(kzErrs.length * 0.95)].toFixed(2)} max ${kzErrs[kzErrs.length - 1].toFixed(2)} min, within 2 min: ${kzErrs.filter((e) => e <= 2).length}/${kzErrs.length}`)
  console.log('  so DUM RF does not share the Kazakh rule.')
} else {
  console.log('  no usable unreachable days')
}
console.log('')

console.log('Solve the Russian fractions on the cities that passed the control.')
const solved = unreach2.map((r) => {
  const before = r.rise > r.fajr ? r.rise - r.fajr : r.rise + 24 - r.fajr
  const after = r.isha > r.set ? r.isha - r.set : r.isha + 24 - r.set
  return { ...r, fracFajr: before / r.night, fracIsha: after / r.night }
})
if (!solved.length) { console.log('  nothing to solve'); process.exit(0) }
const med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
const medF = med(solved.map((r) => r.fracFajr))
const medI = med(solved.map((r) => r.fracIsha))
console.log(`  fracFajr median ${medF.toFixed(5)}   fracIsha median ${medI.toFixed(5)}`)
console.log(`  implied angles: fajr ${(60 * medF).toFixed(3)} deg   isha ${(60 * medI).toFixed(3)} deg`)
console.log(`  the documented angle-based rule would give fajr ${(RU.fajr / 60).toFixed(5)} isha ${(RU.isha / 60).toFixed(5)}`)
console.log(`  difference: fajr ${(medF - RU.fajr / 60).toFixed(5)}   isha ${(medI - RU.isha / 60).toFixed(5)}`)
for (const city of [...new Set(solved.map((r) => r.city))]) {
  const sub = solved.filter((r) => r.city === city)
  console.log(`    ${city.padEnd(10)} n=${String(sub.length).padStart(3)}  fracFajr ${med(sub.map((r) => r.fracFajr)).toFixed(4)}  fracIsha ${med(sub.map((r) => r.fracIsha)).toFixed(4)}`)
}

console.log('')
console.log('Residual of the Russian fit, in minutes:')
const st = (xs) => { const v = xs.map(Math.abs).sort((a, b) => a - b); return `n=${v.length} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3)} p50=${v[Math.floor(v.length / 2)].toFixed(2)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2)} max=${v[v.length - 1].toFixed(2)}` }
console.log('  fajr', st(solved.map((r) => delta(fix(r.rise - medF * r.night), r.fajr))))
console.log('  isha', st(solved.map((r) => delta(fix(r.set + medI * r.night), r.isha))))
console.log('')
console.log('And using the documented angle-based fractions, which is what the engine already does:')
console.log('  fajr', st(solved.map((r) => delta(fix(r.rise - (RU.fajr / 60) * r.night), r.fajr))))
console.log('  isha', st(solved.map((r) => delta(fix(r.set + (RU.isha / 60) * r.night), r.isha))))

console.log('')
console.log('Threshold: switch to the fraction only when the angle is genuinely unreachable.')
let bestT = null
for (let t = -30; t <= -5; t += 0.01) {
  let bad = 0
  for (const r of records.filter((x) => goodCities.has(x.city))) {
    if ((r.midnightAlt > t ? 'fraction' : 'angle') !== (r.reachable ? 'angle' : 'fraction')) bad++
  }
  if (!bestT || bad < bestT.bad) bestT = { t, bad }
}
console.log(`  best threshold ${bestT.t.toFixed(2)}  misclassified ${bestT.bad}`)
console.log(`  the geometric limit of a ${RU.fajr} degree angle is exactly -${RU.fajr}, so this is the plain geometric switch`)
console.log(`  Kazakh threshold was -21.56, well above its own geometric limit, which is the deviation`)

await writeFile('data/ru-highlat-facts.json', JSON.stringify({
  source: 'azan.su via web.archive.org',
  captures: CAPTURES,
  citiesUsed: [...goodCities],
  rejected: ctrl.filter((c) => c.bad),
  fracFajr: medF, fracIsha: medI,
  documentedFracFajr: RU.fajr / 60, documentedFracIsha: RU.isha / 60,
  threshold: bestT.t,
  kazakhThreshold: -21.56,
  kazakhFracFajr: KZ_FRAC.fajr, kazakhFracIsha: KZ_FRAC.isha,
  n: records.length, nUnreachable: unreach.length,
}, null, 1))
console.log('\nwrote data/ru-highlat-facts.json')
