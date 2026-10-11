// Verify the high-latitude rule end to end, through the engine, not the probe.
//
// Everything so far was measured in a purpose-built script. This runs the
// shipped code path and compares it to the authority, because a rule can fit
// perfectly in a probe and still be wired up wrongly in the engine. That is
// exactly what happened twice today: nightDuration measured the day, and the
// fraction was anchored to noon instead of to the night.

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
  return `n=${String(v.length).padStart(4)} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2).padStart(6)} p50=${v[Math.floor(v.length / 2)].toFixed(2).padStart(5)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2).padStart(6)} max=${v[v.length - 1].toFixed(2).padStart(6)}`
}

console.log('======================================================================')
console.log('KAZAKHSTAN, DUM KZ, whole year 2026, through api.muftyat.kz')
console.log('======================================================================')
const kz = JSON.parse(await readFile('data/kz-places.json', 'utf8'))
const KZ_CITIES = [
  ['Almaty', 43.238293], ['Taraz', 42.9], ['Kyzylorda', 44.6], ['Taldykorgan', 45.017837],
  ['Atyrau', 47.116667], ['Aqtau', 50.995589], ['Astana', 51.133333],
  ['Kokshetau', 53.2], ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
]
const kzAll = []
for (const [label, wantLat] of KZ_CITIES) {
  const p = kz.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), kz.places[0])
  const r = await fetch(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`, { headers: { 'user-agent': UA } })
  if (!r.ok) { console.log(`  ${label} HTTP ${r.status}`); continue }
  const days = (await r.json()).result ?? []
  const per = { fajr: [], sunrise: [], dhuhr: [], asr: [], maghrib: [], isha: [] }
  for (const d of days) {
    const [y, m, dd] = d.Date.split('-').map(Number)
    const date = { year: y, month: m, day: dd }
    const t = computePrayerTimes({
      latitude: p.lat, longitude: p.lng,
      utcOffset: utcOffsetHours('Asia/Almaty', date), date,
      method: 'kazakhstan', allowUnconfirmed: true,
    })
    for (const k of Object.keys(per)) {
      const e = delta(fix(t[k]), dec(d[k]))
      per[k].push(e)
      kzAll.push(e)
    }
  }
  const worst = Object.values(per).flat().map(Math.abs).sort((a, b) => b - a)[0]
  console.log(`  ${label.padEnd(12)} lat=${String(p.lat).padStart(9)}  worst field ${worst.toFixed(2).padStart(7)} min   ${st(Object.values(per).flat())}`)
}
console.log(`  ${'ALL FIELDS'.padEnd(12)} ${' '.repeat(14)} ${st(kzAll)}`)

console.log('')
console.log('======================================================================')
console.log('RUSSIA, DUM RF, archived months, through the engine')
console.log('======================================================================')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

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

/**
 * Is the archived row internally possible?
 *
 * azan.su's own table is wrong on the longest days at Murmansk: it reports days
 * longer than 23 hours, which no latitude on Earth permits, and puts Isha before
 * Maghrib. Those rows are dropped rather than fitted, because the night length
 * is the denominator of every fraction and a corrupt row poisons all of them.
 * Note the bound cannot be a plain "Isha after Maghrib" test: at 69 N in May,
 * sunset really is near 23:50 and Isha really is 00:20 the next morning.
 */
function plausible (times) {
  const [fajr, sunrise, dhuhr, asr, maghrib, isha] = times.map(dec)
  const dayLen = fix(maghrib - sunrise)
  const ishaGap = fix(isha - maghrib)
  return fajr < sunrise && sunrise < dhuhr && dhuhr < asr && asr < maghrib &&
    dayLen > 1 && dayLen < 23 && ishaGap > 0.2 && ishaGap < 5
}

const COORDS = {
  yakutsk: { lat: 62.0289, lng: 129.7326, zone: 'Asia/Yakutsk' },
  murmansk: { lat: 68.9585, lng: 33.0827, zone: 'Europe/Moscow' },
}
const CAPTURES = [
  ['yakutsk', '20250620193206'], ['yakutsk', '20240520023018'], ['yakutsk', '20260401120000'],
  ['murmansk', '20260831131745'], ['murmansk', '20250518171236'], ['murmansk', '20240720040701'],
]

const ruAll = []
const perField = { fajr: [], sunrise: [], dhuhr: [], asr: [], maghrib: [], isha: [] }
for (const [city, ts] of CAPTURES) {
  const c = COORDS[city]
  const year = Number(ts.slice(0, 4))
  const month = Number(ts.slice(4, 6))
  const html = await getArchive(`https://web.archive.org/web/${ts}id_/https://azan.su/${city}/`)
  if (!html) { console.log(`  ${city} ${ts}  fetch failed`); continue }
  const rows = parseMonth(html)
  if (!rows.length) { console.log(`  ${city} ${ts}  no rows parsed`); continue }
  // The capture timestamp is the month, but only trust it if the weekday the
  // page prints for day 1 agrees with that calendar.
  const dm = rows[0].dayCell.match(/^(\d{1,2})\s*,\s*(\S{2})/)
  const expectWd = WEEKDAYS[new Date(Date.UTC(year, month - 1, 1)).getUTCDay()]
  const wdOk = dm && dm[2].toLowerCase() === expectWd
  if (!wdOk) { console.log(`  ${city} ${ts}  REJECT, weekday "${rows[0].dayCell}" does not match ${year}-${month}`); continue }

  const dropped = rows.filter((r) => !plausible(r.times))
  const kept = rows.filter((r) => plausible(r.times))
  if (dropped.length) {
    console.log(`      dropped ${dropped.length} of ${rows.length}: azan.su reports days longer than 23 hours at ${city}, which no latitude permits`)
  }
  const all = []
  for (const row of kept) {
    const d2 = row.dayCell.match(/^(\d{1,2})/)
    if (!d2) continue
    const date = { year, month, day: Number(d2[1]) }
    const t = computePrayerTimes({
      latitude: c.lat, longitude: c.lng,
      utcOffset: utcOffsetHours(c.zone, date), date, method: 'rf',
    })
    Object.keys(perField).forEach((k, i) => {
      const e = delta(fix(t[k]), dec(row.times[i]))
      perField[k].push(e)
      all.push(e)
    })
  }
  const worst = all.map(Math.abs).sort((a, b) => b - a)[0]
  console.log(`  ${city} ${year}-${String(month).padStart(2, '0')}  worst field ${worst.toFixed(2).padStart(7)} min   ${st(all)}`)
  ruAll.push(...all)
  await sleep(2000)
}
console.log(`  ${'ALL FIELDS'.padEnd(12)} ${' '.repeat(14)} ${st(ruAll)}`)

console.log('')
console.log('Per-field, Russia, so a systematic offset cannot hide inside a mean:')
for (const [k, v] of Object.entries(perField)) {
  const m = v.reduce((a, b) => a + b, 0) / v.length
  console.log(`  ${k.padEnd(8)} ${st(v)}   signed mean ${Number.isFinite(m) ? (m >= 0 ? '+' : '') + m.toFixed(2) : 'n/a'}`)
}

console.log('')
console.log('The worst days, with their raw rows. A large error on a field the')
console.log('high-latitude rule never touches is a data problem, not a maths one.')
const allDays = []
for (const [city, ts] of CAPTURES) {
  const c = COORDS[city]
  const year = Number(ts.slice(0, 4))
  const month = Number(ts.slice(4, 6))
  const html = await getArchive(`https://web.archive.org/web/${ts}id_/https://azan.su/${city}/`)
  if (!html) continue
  for (const row of parseMonth(html)) {
    const d2 = row.dayCell.match(/^(\d{1,2})/)
    if (!d2) continue
    const day = Number(d2[1])
    const date = { year, month, day }
    const t = computePrayerTimes({
      latitude: c.lat, longitude: c.lng,
      utcOffset: utcOffsetHours(c.zone, date), date, method: 'rf',
    })
    const errs = Object.keys(perField).map((k, i) => ({ k, e: delta(fix(t[k]), dec(row.times[i])), mine: fix(t[k]), theirs: dec(row.times[i]) }))
    const worst = errs.reduce((a, b) => (Math.abs(a.e) >= Math.abs(b.e) ? a : b))
    allDays.push({ city, date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, day, errs, worst, raw: row.times.join(' ') })
  }
  await sleep(1500)
}
allDays.sort((a, b) => Math.abs(b.worst.e) - Math.abs(a.worst.e))
for (const d of allDays.slice(0, 10)) {
  console.log(`  ${d.city} ${d.date}  worst ${d.worst.k} ${d.worst.e.toFixed(1).padStart(8)} min   ours ${d.worst.mine.toFixed(3)}  theirs ${d.worst.theirs.toFixed(3)}   raw [${d.raw}]`)
}

console.log('')
console.log('Fitted parameters now in the registry:')
const { METHODS } = await import('../src/core/methods.mjs')
for (const id of ['kazakhstan', 'rf']) {
  const m = METHODS.find((x) => x.id === id)
  console.log(`  ${id.padEnd(12)} fajrFrac ${m.highLatsFajrFrac}  ishaFrac ${m.highLatsIshaFrac}  threshold ${m.highLatsThreshold}`)
}
