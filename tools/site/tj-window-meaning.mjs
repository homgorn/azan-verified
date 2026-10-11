// What does a Tajik window actually mean?
//
// shuroiulamo.tj prints each prayer as a begin-to-end range. Deciding what the
// site should render for Tajikistan requires knowing what the range is: a
// tolerance around an instant, a period during which the prayer is due, or
// something else entirely. Measuring it settles the question without guessing.
//
// Three candidate anchors are tested against every published start: our own
// computed time, the sun event the prayer is named for, and the opposite edge of
// the same window. Whichever one the starts track is what the range is measured
// from, and that is what the site has to say in plain words.
//
// The width matters as much as the start. A window that is three minutes wide
// describes a tolerance; one that is four and a half hours wide describes a
// period, and the two cannot be presented with the same words.
//
// Run: node tools/site/tj-window-meaning.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { julianDay, midDay, sunAngleTime } from '../../src/core/solar.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const rows = db
  .prepare(
    `select d.date, d.lat, d.lng, d.utc_offset, d.place_label,
            d.fajr, d.fajr_end, d.dhuhr, d.dhuhr_end, d.asr, d.asr_end,
            d.maghrib, d.maghrib_end, d.isha, d.isha_end,
            o.fajr as e_fajr, o.dhuhr as e_dhuhr, o.asr as e_asr, o.maghrib as e_maghrib, o.isha as e_isha,
            d.capture_note
       from day_records d join engine_output o on o.day_record_id = d.id
      where d.country = 'TJ' order by d.date`
  )
  .all()

console.log(`${rows.length} records, place ${[...new Set(rows.map((r) => r.place_label))].join(', ')}`)
const r0 = rows[0]
console.log(`coordinates ${r0.lat} ${r0.lng}, utc ${r0.utc_offset}`)
console.log(`capture note: ${r0.capture_note}`)
console.log('')

/** True sunset and true sunrise, local civil hours. */
function events (lat, lng, utc, y, m, d) {
  const j = julianDay(y, m, d)
  const toLocal = (h) => (Number.isFinite(h) ? h - lng / 15 + utc : NaN)
  return {
    noon: toLocal(midDay(j)),
    sunset: toLocal(sunAngleTime(j, 0, lat, 1)),
    sunrise: toLocal(sunAngleTime(j, 0, lat, -1))
  }
}

const stat = (a) => {
  if (!a.length) return { mean: NaN, sd: NaN, min: NaN, max: NaN, n: 0 }
  const mean = a.reduce((x, y) => x + y, 0) / a.length
  return {
    mean,
    sd: Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / a.length),
    min: Math.min(...a),
    max: Math.max(...a),
    n: a.length
  }
}

console.log('='.repeat(104))
console.log('WINDOW WIDTH — is this a tolerance or a period?')
console.log('='.repeat(104))
console.log('')
console.log('prayer     n   width_mean   width_sd   width_min   width_max   crosses midnight')
for (const f of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
  const widths = []
  let crosses = 0
  for (const r of rows) {
    const start = r[f]
    const end = r[`${f}_end`]
    if (start == null || end == null) continue
    const crossesHere = end < start
    if (crossesHere) crosses++
    widths.push((crossesHere ? end + 24 - start : end - start) * 60)
  }
  const s = stat(widths)
  console.log(
    `${f.padEnd(10)}${String(s.n).padStart(4)}${s.mean.toFixed(2).padStart(13)}${s.sd.toFixed(2).padStart(11)}` +
    `${s.min.toFixed(2).padStart(12)}${s.max.toFixed(2).padStart(12)}   ${crosses}/${s.n}`
  )
}

console.log('')
console.log('='.repeat(104))
console.log('WHAT THE START TRACKS: our computed time, or the sun event named by the prayer?')
console.log('='.repeat(104))
console.log('')
console.log('prayer   anchor           n     mean      sd     min     max   constant?')
for (const f of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
  const anchors = {
    'our computed time': (r) => r[`e_${f}`],
    'solar noon': (r) => events(r.lat, r.lng, r.utc_offset, ...r.date.split('-').map(Number)).noon,
    'true sunset': (r) => events(r.lat, r.lng, r.utc_offset, ...r.date.split('-').map(Number)).sunset,
    'true sunrise': (r) => events(r.lat, r.lng, r.utc_offset, ...r.date.split('-').map(Number)).sunrise
  }
  for (const [name, get] of Object.entries(anchors)) {
    const deltas = []
    for (const r of rows) {
      const start = r[f]
      if (start == null) continue
      const a = get(r)
      if (!Number.isFinite(a)) continue
      deltas.push((start - a) * 60)
    }
    if (deltas.length < 5) continue
    const s = stat(deltas)
    // Below a third of a minute of spread it is a fixed offset and can be stated
    // as one. Anything looser is a relationship, not an offset.
    const verdict = s.sd < 0.35 ? 'FIXED OFFSET' : s.sd < 1.5 ? 'loose' : 'no relationship'
    console.log(`${f.padEnd(9)} ${name.padEnd(17)}${String(s.n).padStart(4)}${s.mean.toFixed(2).padStart(9)}${s.sd.toFixed(2).padStart(8)}${s.min.toFixed(2).padStart(8)}${s.max.toFixed(2).padStart(8)}   ${verdict}`)
  }
  console.log('')
}

console.log('='.repeat(104))
console.log('THE FORTY MINUTES BETWEEN MAGHRIB CLOSING AND ISHA OPENING')
console.log('='.repeat(104))
const gaps = rows.map((r) => (r.isha - r.maghrib_end) * 60)
const gs = stat(gaps)
console.log(`Isha start minus Maghrib end: mean ${gs.mean.toFixed(3)} min, sd ${gs.sd.toFixed(3)}, min ${gs.min.toFixed(2)}, max ${gs.max.toFixed(2)}`)
console.log('A gap this stable is a property of the authority\'s day, not of our arithmetic.')
console.log('')

console.log('='.repeat(104))
console.log('ISHA, WHICH CROSSES MIDNIGHT')
console.log('='.repeat(104))
console.log('')
console.log('date        isha_start  isha_end     engine     start-end   engine vs start   engine vs end')
for (const r of rows.slice(0, 8)) {
  const fmt = (h) => {
    if (h == null || !Number.isFinite(h)) return '--:--'
    let t = Math.round(h * 60)
    t = ((t % 1440) + 1440) % 1440
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
  }
  console.log(
    `${r.date}  ${fmt(r.isha).padStart(10)}  ${fmt(r.isha_end).padStart(10)}  ${fmt(r.e_isha).padStart(10)}` +
    `${((r.isha_end - r.isha) * 60).toFixed(0).padStart(11)} min${((r.e_isha - r.isha) * 60).toFixed(2).padStart(20)}${((r.e_isha - r.isha_end) * 60).toFixed(2).padStart(17)}`
  )
}

console.log('')
console.log('='.repeat(104))
console.log('READ')
console.log('='.repeat(104))
console.log('')
for (const f of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
  const our = stat(rows.map((r) => (r[f] == null ? NaN : (r[f] - r[`e_${f}`]) * 60)).filter(Number.isFinite))
  const widths = rows.map((r) => {
    if (r[f] == null || r[`${f}_end`] == null) return NaN
    const c = r[`${f}_end`] < r[f]
    return (c ? r[`${f}_end`] + 24 - r[f] : r[`${f}_end`] - r[f]) * 60
  })
  const w = stat(widths)
  const inside = rows.filter((r) => {
    if (r[f] == null || r[`${f}_end`] == null || !Number.isFinite(r[`e_${f}`])) return false
    const c = r[`${f}_end`] < r[f]
    const lo = r[f]
    const hi = c ? r[`${f}_end`] + 24 : r[`${f}_end`]
    const e = r[`e_${f}`] < lo - 12 ? r[`e_${f}`] + 24 : r[`e_${f}`]
    return e >= lo && e <= hi
  }).length
  console.log(
    `  ${f.padEnd(8)} width ${w.mean.toFixed(0).padStart(4)} min   engine sits ${our.mean.toFixed(2).padStart(7)} min after the window start   inside ${inside}/${rows.length}`
  )
}

db.close()