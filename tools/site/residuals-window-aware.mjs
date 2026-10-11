// The residual metric is wrong for a windowed authority.
//
// Tajikistan publishes each prayer as a begin-to-end range. The `residuals` view
// compares the engine's single point estimate against the window's START, so a
// correct engine scores up to 25 minutes wrong. Every number this site would
// have published about Tajikistan came from that comparison, so it has to be
// replaced rather than reinterpreted.
//
// This rebuilds the metric two ways and reports both:
//
//   point  the old measure, kept so the two can be compared directly
//   window does the engine's time fall inside the published window, and if not,
//          how far outside, and on which side
//
// For Russia, where the authority publishes single times, window collapses to
// the old measure and the two must agree. That equality is the control: if it
// does not hold, the windowed measure is not a measure.
//
// Run: node tools/site/residuals-window-aware.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { sunAngleTime, julianDay } from '../../src/core/solar.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const all = (sql, ...p) => db.prepare(sql).all(...p)

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
// Only these five have an `_end` column. Sunrise is published as a single time
// everywhere, so asking for `sunrise_end` is a schema error rather than a null.
const WINDOWED = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

/**
 * True sunset for a place, in local civil hours.
 *
 * The Russian records carry no `sunset` column, so "is the published Maghrib
 * sunset plus a delay" can only be answered by computing the sunset here rather
 * than reading it.
 */
function sunsetAt (lat, lng, utcOffset, y, m, d) {
  const jDate = julianDay(y, m, d)
  const solar = sunAngleTime(jDate, 0, lat, 1)
  if (!Number.isFinite(solar)) return NaN
  return solar - lng / 15 + utcOffset
}

console.log('='.repeat(100))
console.log('CONTROL FIRST: on a single-time authority the two measures must agree')
console.log('='.repeat(100))

const control = all(
  `select d.country, d.method_id, r.* from residuals r join day_records d on d.id = r.day_record_id
    where d.country in ('KZ','KG','RU')`
)

const groups = [...new Set(control.map((r) => `${r.country}/${r.method_id}`))]
for (const key of groups) {
  const rows = control.filter((r) => `${r.country}/${r.method_id}` === key)
  for (const f of FIELDS) {
    const col = `${f}_delta`
    const vals = rows.map((r) => r[col]).filter((v) => Number.isFinite(v)).map(Math.abs)
    if (vals.length < 5) continue
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    console.log(`  ${key.padEnd(14)} ${f.padEnd(8)} point measure mean_abs ${mean.toFixed(3)}  n=${vals.length}`)
  }
  console.log('')
}

console.log('='.repeat(100))
console.log('WINDOWED MEASURE, applied to every country')
console.log('='.repeat(100))

const countries = ['KZ', 'KG', 'UZ', 'TJ', 'RU']
console.log('')
console.log('country  field      n   point_mean  window_inside  outside_mean  outside_side')
for (const country of countries) {
  for (const f of FIELDS) {
    const endCol = WINDOWED.includes(f) ? `, d.${f}_end as end` : ''
    const rows = all(
      `select d.date, d.${f} as start ${endCol}, o.${f} as engine
         from day_records d join engine_output o on o.day_record_id = d.id
        where d.country = ? and o.${f} is not null and d.${f} is not null`,
      country
    )
    if (!rows.length) continue

    const point = []
    const inside = []
    const outside = []
    const sides = { before: 0, after: 0 }
    for (const r of rows) {
      const e = r.engine
      point.push(Math.abs(e - r.start) * 60)
      const end = r.end != null ? r.end : r.start
      // A window whose end is numerically before its start crosses midnight.
      const crosses = end < r.start
      const lo = crosses ? r.start : r.start
      const hi = crosses ? end + 24 : end
      const unwrapped = e < r.start - 12 ? e + 24 : e
      if (unwrapped >= lo - 1e-9 && unwrapped <= hi + 1e-9) inside.push(0)
      else {
        const d = unwrapped < lo ? (lo - unwrapped) * 60 : (unwrapped - hi) * 60
        outside.push(d)
        if (unwrapped < lo) sides.before++
        else sides.after++
      }
    }
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
    const side = sides.before && sides.after ? 'both' : sides.before ? 'before' : sides.after ? 'after' : '-'
    console.log(
      `${country.padEnd(8)} ${f.padEnd(9)}${String(rows.length).padStart(4)}` +
      `${mean(point).toFixed(3).padStart(12)}${String(inside.length).padStart(15)}` +
      `${(Number.isFinite(mean(outside)) ? mean(outside).toFixed(3) : '-').padStart(14)}${side.padStart(14)}`
    )
  }
  console.log('')
}

console.log('='.repeat(100))
console.log('TAJIKISTAN, day by day: where does the engine sit inside each window?')
console.log('='.repeat(100))
const tj = all(
  `select d.date, d.${'fajr'} as a1, d.fajr_end as a2, o.fajr as b1,
          d.dhuhr as c1, d.dhuhr_end as c2, o.dhuhr as c2e,
          d.asr as e1, d.asr_end as e2, o.asr as e2e,
          d.maghrib as g1, d.maghrib_end as g2, o.maghrib as g2e,
          d.isha as i1, d.isha_end as i2, o.isha as i2e
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'TJ' order by d.date`
)
const fmt = (h) => {
  if (h == null || !Number.isFinite(h)) return '--:--'
  let t = Math.round(h * 60)
  t = ((t % 1440) + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
console.log('  date        fajr window     engine   dhuhr window        engine   maghrib window     engine')
for (const r of tj.slice(0, 8)) {
  console.log(
    `  ${r.date}  ${fmt(r.a1)}-${fmt(r.a2)}  ${fmt(r.b1)}    ${fmt(r.c1)}-${fmt(r.c2)}  ${fmt(r.c2e)}   ${fmt(r.g1)}-${fmt(r.g2)}  ${fmt(r.g2e)}`
  )
}
console.log('')
console.log('distance from the engine to the nearest window edge, minutes:')
for (const f of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
  const ds = tj.map((r) => {
    const start = r[`${f[0]}${f.slice(1)}`] ?? r[f]
    const end = r[`${f[0]}${f.slice(1)}_end`] ?? null
    const engine = r[`${f[0]}${f.slice(1)}e`] ?? r[f]
    return { start, end, engine }
  })
  const valid = ds.filter((x) => Number.isFinite(x.engine) && Number.isFinite(x.start))
  if (!valid.length) continue
  const gaps = valid.map((x) => {
    if (x.end == null) return Math.abs(x.engine - x.start) * 60
    const crosses = x.end < x.start
    const lo = x.start
    const hi = crosses ? x.end + 24 : x.end
    const e = x.engine < x.start - 12 ? x.engine + 24 : x.engine
    if (e >= lo && e <= hi) return 0
    return Math.min(Math.abs(e - lo), Math.abs(e - hi)) * 60
  })
  const nonZero = gaps.filter((g) => g > 0.001)
  console.log(
    `  ${f.padEnd(8)} inside ${String(valid.length - nonZero.length).padStart(3)}/${valid.length}` +
    `   when outside, gap mean ${nonZero.length ? (nonZero.reduce((a, b) => a + b, 0) / nonZero.length).toFixed(3) : '0.000'} min` +
    `   max ${nonZero.length ? Math.max(...nonZero).toFixed(3) : '0.000'} min`
  )
}

console.log('')
console.log('='.repeat(100))
console.log('RUSSIA, maghrib against a computed sunset')
console.log('='.repeat(100))
const ru = all(
  `select d.date, d.lat, d.lng, d.utc_offset, d.place_label, d.maghrib as published, o.maghrib as engine
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'RU' order by d.date`
)
const ruGaps = []
for (const r of ru) {
  const [y, m, d] = r.date.split('-').map(Number)
  const ss = sunsetAt(r.lat, r.lng, r.utc_offset, y, m, d)
  if (!Number.isFinite(ss)) continue
  ruGaps.push({
    place: r.place_label,
    date: r.date,
    published: r.published,
    engine: r.engine,
    sunset: ss,
    pubMinusSunset: (r.published - ss) * 60,
    engineMinusSunset: (r.engine - ss) * 60
  })
}
const g = ruGaps.map((x) => x.pubMinusSunset)
const mean = g.reduce((a, b) => a + b, 0) / g.length
const sd = Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length)
console.log(`published Maghrib minus computed sunset: mean ${mean.toFixed(3)} min, sd ${sd.toFixed(3)}, min ${Math.min(...g).toFixed(2)}, max ${Math.max(...g).toFixed(2)}`)
console.log('')
for (const place of [...new Set(ruGaps.map((x) => x.place))]) {
  const sub = ruGaps.filter((x) => x.place === place)
  const s = sub.map((x) => x.pubMinusSunset)
  const m2 = s.reduce((a, b) => a + b, 0) / s.length
  const sd2 = Math.sqrt(s.reduce((a, b) => a + (b - m2) ** 2, 0) / s.length)
  console.log(`  ${String(place).padEnd(10)} n=${sub.length}  published - sunset: mean ${m2.toFixed(3)}  sd ${sd2.toFixed(3)}  min ${Math.min(...s).toFixed(2)} max ${Math.max(...s).toFixed(2)}`)
}
console.log('')
console.log('first ten rows, published vs computed sunset vs engine:')
console.log('  date        place      computed sunset  published   engine   published-sunset')
for (const x of ruGaps.slice(0, 10)) {
  console.log(
    `  ${x.date}  ${String(x.place).padEnd(10)}  ${fmt(x.sunset)}         ${fmt(x.published)}     ${fmt(x.engine)}   ${x.pubMinusSunset.toFixed(2).padStart(6)}`
  )
}

db.close()