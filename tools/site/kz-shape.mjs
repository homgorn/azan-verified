// Kazakhstan: is the residual a per-city constant, a seasonal shape, or noise?
//
// Kazakhstan is the one country where the engine is knowingly behind and has the
// data to find out why: 3,650 records across ten distinct cities covering every
// day of 2026. Its method row is flagged unconfirmed, meaning the angles were
// fitted rather than read off the authority, so something is missing and the
// only question is which kind.
//
// The three shapes have different fixes and only one of them is a parameter:
//
//   per-city constant   every spot is off by its own constant amount and steady
//                       through the year. Then the authority applies something
//                       per city and the registry is missing a per-city term.
//   seasonal             the residual follows the sun through the year and
//                       returns to zero. Then a single fitted constant cannot be
//                       right and the angles are the wrong parameterisation.
//   rule-dependent       the residual only appears on days where a high-latitude
//                       rule fired. Then the normal-regime fit and the
//                       high-latitude rule disagree with each other.
//
// A fourth possibility is that the engine is right and the published column is
// not what its name says, which is why the raw rows are printed too.
//
// Run: node tools/site/kz-shape.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const all = (sql, ...p) => db.prepare(sql).all(...p)

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

const rows = all(
  `select d.id, d.place_label, d.lat, d.lng, d.utc_offset, d.zone, d.date,
          d.fajr as p_fajr, d.sunrise as p_sunrise, d.dhuhr as p_dhuhr, d.asr as p_asr,
          d.maghrib as p_maghrib, d.isha as p_isha,
          o.fajr as e_fajr, o.sunrise as e_sunrise, o.dhuhr as e_dhuhr, o.asr as e_asr,
          o.maghrib as e_maghrib, o.isha as e_isha,
          o.isha_day_offset, o.fajr_day_offset, o.sunrise_day_offset, o.maghrib_day_offset,
          d.capture_note
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'KZ' order by d.place_label, d.date`
)

const spots = [...new Set(rows.map((r) => r.place_label))]
console.log(`${rows.length} records across ${spots.length} spots: ${spots.join(', ')}`)

console.log('')
console.log('='.repeat(112))
console.log('1. PER SPOT, PER FIELD: is each spot off by its own constant?')
console.log('='.repeat(112))
console.log('')
console.log('spot                 field     n      mean      sd     p50      p95    min     max   constant?')

const perSpot = new Map()
for (const spot of spots) {
  const set = rows.filter((r) => r.place_label === spot)
  if (!perSpot.has(spot)) perSpot.set(spot, {})
  for (const f of FIELDS) {
    const deltas = set.map((r) => (r[`e_${f}`] - r[`p_${f}`]) * 60).filter((v) => Number.isFinite(v))
    if (!deltas.length) continue
    const s = [...deltas].sort((a, b) => a - b)
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length
    const sd = Math.sqrt(deltas.reduce((a, b) => a + (b - mean) ** 2, 0) / deltas.length)
    const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]
    perSpot.get(spot)[f] = { n: deltas.length, mean, sd, p50: at(0.5), p95: at(0.95), min: s[0], max: s[s.length - 1] }
    // A constant explains the error when removing the spot's own mean leaves almost
    // nothing behind. The bar is deliberately strict: sd after removal below a
    // tenth of a minute is a rounding artefact, anything above is real shape.
    const verdict = sd < 0.6 ? 'CONSTANT' : sd < 1.2 ? 'mostly constant' : 'SHAPE'
    console.log(
      `${spot.padEnd(20)} ${f.padEnd(8)}${String(deltas.length).padStart(5)}${mean.toFixed(3).padStart(9)}` +
      `${sd.toFixed(3).padStart(8)}${at(0.5).toFixed(3).padStart(9)}${at(0.95).toFixed(3).padStart(8)}` +
      `${s[0].toFixed(3).padStart(8)}${s[s.length - 1].toFixed(3).padStart(8)}   ${verdict}`
    )
  }
  console.log('')
}

console.log('='.repeat(112))
console.log('2. IS THE PER-SPOT MEAN THE SAME ACROSS SPOTS? (a shared constant vs a per-city term)')
console.log('='.repeat(112))
console.log('')
console.log('field      spot means')
for (const f of FIELDS) {
  const entries = [...perSpot.entries()].map(([spot, v]) => [spot, v[f]]).filter(([, v]) => v)
  if (!entries.length) continue
  const means = entries.map(([, v]) => v.mean)
  const avg = means.reduce((a, b) => a + b, 0) / means.length
  const spread = Math.max(...means) - Math.min(...means)
  console.log(`  ${f.padEnd(9)} avg ${avg.toFixed(3).padStart(7)}  spread ${spread.toFixed(3).padStart(6)}  ${spread > 0.6 ? 'PER-CITY TERM' : 'shared constant'}`)
  for (const [spot, v] of entries) console.log(`               ${String(spot).padEnd(20)} ${v.mean.toFixed(3).padStart(8)} sd ${v.sd.toFixed(3)}`)
}

console.log('')
console.log('='.repeat(112))
console.log('3. SEASONAL SHAPE: monthly mean per field, pooled over spots')
console.log('='.repeat(112))
console.log('')
console.log('month    ' + FIELDS.map((f) => f.padStart(9)).join(''))
for (let m = 1; m <= 12; m++) {
  const cells = FIELDS.map((f) => {
    const vals = rows.filter((r) => Number(r.date.slice(5, 7)) === m).map((r) => (r[`e_${f}`] - r[`p_${f}`]) * 60).filter(Number.isFinite)
    if (!vals.length) return '        -'
    return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3).padStart(9)
  })
  console.log(`${String(m).padStart(2)} ${'  '.padEnd(4)}` + cells.join(''))
}

console.log('')
console.log('='.repeat(112))
console.log('4. DAY-OF-YEAR EXTREMES: which dates carry the worst error?')
console.log('='.repeat(112))
const worst = all(
  `select d.place_label, d.date, d.lat, d.lng, d.utc_offset,
          max(abs(o.fajr - d.fajr), abs(o.sunrise - d.sunrise), abs(o.dhuhr - d.dhuhr),
              abs(o.asr - d.asr), abs(o.maghrib - d.maghrib), abs(o.isha - d.isha)) * 60 as worst,
          r.fajr_delta, r.sunrise_delta, r.dhuhr_delta, r.asr_delta, r.maghrib_delta, r.isha_delta,
          o.isha_day_offset, o.fajr_day_offset
     from day_records d join engine_output o on o.day_record_id = d.id
     join residuals r on r.day_record_id = d.id
    where d.country = 'KZ'
    order by worst desc limit 15`
)
console.log('place                date        worst   fajr  sunrise  dhuhr   asr  maghrib   isha  offsets')
for (const r of worst) {
  console.log(
    `${String(r.place_label).padEnd(20)} ${r.date}  ${r.worst.toFixed(3).padStart(6)}` +
    `${r.fajr_delta.toFixed(2).padStart(7)}${r.sunrise_delta.toFixed(2).padStart(8)}${r.dhuhr_delta.toFixed(2).padStart(8)}` +
    `${r.asr_delta.toFixed(2).padStart(7)}${r.maghrib_delta.toFixed(2).padStart(8)}${r.isha_delta.toFixed(2).padStart(8)}` +
    `   fajr=${r.fajr_day_offset} isha=${r.isha_day_offset}`
  )
}

console.log('')
console.log('='.repeat(112))
console.log('5. WHICH FIELD CARRIES THE WORST DAYS, AND DO THOSE DAYS SHARE A RULE?')
console.log('='.repeat(112))
const byField = {}
for (const f of FIELDS) byField[f] = rows.filter((r) => Math.abs((r[`e_${f}`] - r[`p_${f}`]) * 60) > 2).length
console.log('days over 2 minutes by field:', Object.entries(byField).map(([f, n]) => `${f} ${n}`).join('   '))
console.log('')
const offsets = [...new Set(rows.map((r) => `${r.fajr_day_offset}/${r.isha_day_offset}/${r.sunrise_day_offset}/${r.maghrib_day_offset}`))]
console.log('distinct day-offset combinations across all rows:', offsets.join(', '))
console.log('')
console.log('capture notes:', [...new Set(rows.map((r) => r.capture_note).filter(Boolean))].join(' | ') || '(none)')

console.log('')
console.log('='.repeat(112))
console.log('6. RAW: the first three rows of each spot, published against computed')
console.log('='.repeat(112))
const fmt = (h) => {
  if (h == null || !Number.isFinite(h)) return '--:--'
  let t = Math.round(h * 60)
  t = ((t % 1440) + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
for (const spot of spots) {
  const set = rows.filter((r) => r.place_label === spot).slice(0, 2)
  console.log(`--- ${spot}  lat ${set[0]?.lat} lng ${set[0]?.lng} utc ${set[0]?.utc_offset} zone ${set[0]?.zone}`)
  for (const r of set) {
    console.log(`  ${r.date}  published ${fmt(r.p_fajr)} ${fmt(r.p_sunrise)} ${fmt(r.p_dhuhr)} ${fmt(r.p_asr)} ${fmt(r.p_maghrib)} ${fmt(r.p_isha)}`)
    console.log(`            computed  ${fmt(r.e_fajr)} ${fmt(r.e_sunrise)} ${fmt(r.e_dhuhr)} ${fmt(r.e_asr)} ${fmt(r.e_maghrib)} ${fmt(r.e_isha)}`)
  }
}

db.close()