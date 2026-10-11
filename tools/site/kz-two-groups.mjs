// Kazakhstan splits into two groups on Dhuhr. What separates them?
//
// Across ten cities covering all of 2026, Dhuhr lands in one of exactly two
// bands: +1.39 minutes or -0.61, with a standard deviation of 0.29 in both. A
// spread that tight is not rounding and not a solar effect, because those are
// shared by every city on a given day. It is two different published
// conventions, and something about the city decides which one applies.
//
// Atyrau and Aktau are the decisive pair: they sit within about 30 km of each
// other at nearly the same longitude and they are in different bands, so
// geography is out and the difference is in where the row came from or how it
// was labelled. The day_records table carries source_id and utc_offset, and
// neither has been compared across the ten spots yet.
//
// Run: node tools/site/kz-two-groups.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const all = (sql, ...p) => db.prepare(sql).all(...p)

const rows = all(
  `select d.place_label, d.lat, d.lng, d.utc_offset, d.zone, d.source_id,
          count(*) n, min(d.date) first_date, max(d.date) last_date,
          avg((o.dhuhr - d.dhuhr) * 60) dhuhr_mean,
          avg((o.asr - d.asr) * 60) asr_mean,
          avg((o.maghrib - d.maghrib) * 60) maghrib_mean,
          avg((o.fajr - d.fajr) * 60) fajr_mean,
          avg((o.isha - d.isha) * 60) isha_mean,
          avg((o.sunrise - d.sunrise) * 60) sunrise_mean
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'KZ'
    group by d.place_label`
)

const sources = all('select id, url, kind, authority, country, reachable, status, note, retrieved_at from sources')

console.log('='.repeat(118))
console.log('THE TEN SPOTS, EVERYTHING THAT MIGHT SEPARATE THEM')
console.log('='.repeat(118))
console.log('')
const hdr = ['place_label', 'lat', 'lng', 'utc_offset', 'zone', 'src']
console.log(hdr.map((h) => h.padEnd(18)).join('') + ['dhuhr', 'asr', 'maghrib', 'fajr', 'isha', 'sunrise'].map((h) => h.padStart(9)).join(''))
const ordered = [...rows].sort((a, b) => b.dhuhr_mean - a.dhuhr_mean)
for (const r of ordered) {
  const line =
    [r.place_label, r.lat.toFixed(4), r.lng.toFixed(4), String(r.utc_offset), r.zone, String(r.source_id)]
      .map((h) => String(h).padEnd(18)).join('') +
    [r.dhuhr_mean, r.asr_mean, r.maghrib_mean, r.fajr_mean, r.isha_mean, r.sunrise_mean]
      .map((v) => v.toFixed(3).padStart(9)).join('')
  console.log(line)
}

console.log('')
console.log('grouped by Dhuhr band:')
const high = rows.filter((r) => r.dhuhr_mean > 0.4)
const low = rows.filter((r) => r.dhuhr_mean < -0.1)
console.log(`  band +1.4 : ${high.map((r) => `${r.place_label} (src ${r.source_id}, utc ${r.utc_offset}, ${r.zone})`).join('\n            ')}`)
console.log(`  band -0.6 : ${low.map((r) => `${r.place_label} (src ${r.source_id}, utc ${r.utc_offset}, ${r.zone})`).join('\n            ')}`)

console.log('')
console.log('='.repeat(118))
console.log('EVERY FIELD, GROUPED — does the split line up on all six or only some?')
console.log('='.repeat(118))
console.log('')
for (const f of ['dhuhr', 'asr', 'maghrib', 'fajr', 'isha', 'sunrise']) {
  const a = high.map((r) => r[`${f}_mean`])
  const b = low.map((r) => r[`${f}_mean`])
  const avg = (x) => x.reduce((p, q) => p + q, 0) / x.length
  console.log(
    `  ${f.padEnd(9)} band+ avg ${avg(a).toFixed(3).padStart(8)}  band- avg ${avg(b).toFixed(3).padStart(8)}  ` +
    `difference ${(avg(a) - avg(b)).toFixed(3).padStart(7)}`
  )
}

console.log('')
console.log('='.repeat(118))
console.log('SOURCES')
console.log('='.repeat(118))
for (const s of sources) {
  console.log(`  id ${s.id}  ${s.kind ?? '-'}  ${s.country ?? '-'}  ${s.authority ?? '-'}`)
  console.log(`      ${s.url}`)
  console.log(`      reachable=${s.reachable} status=${s.status} retrieved=${s.retrieved_at}${s.note ? ` note=${s.note}` : ''}`)
}

console.log('')
console.log('='.repeat(118))
console.log('DOES THE SPLIT SURVIVE WITHIN A SINGLE SOURCE?')
console.log('='.repeat(118))
const bySource = new Map()
for (const r of rows) {
  if (!bySource.has(r.source_id)) bySource.set(r.source_id, [])
  bySource.get(r.source_id).push(r)
}
for (const [sid, list] of bySource) {
  const bands = new Set(list.map((r) => (r.dhuhr_mean > 0.4 ? '+1.4' : '-0.6')))
  console.log(`  source ${sid}: ${list.length} spots, Dhuhr bands present: ${[...bands].join(', ')}${bands.size > 1 ? '  <- SPLITS WITHIN ONE SOURCE' : ''}`)
  for (const r of list) console.log(`      ${String(r.place_label).padEnd(24)} dhuhr ${r.dhuhr_mean.toFixed(3).padStart(7)}  utc ${r.utc_offset}  ${r.zone}`)
}

console.log('')
console.log('='.repeat(118))
console.log('TIMEZONE PER SPOT, AND THE OFFSET THE ENGINE WAS GIVEN')
console.log('='.repeat(118))
console.log('')
console.log('place                    utc_offset  zone            d.date range      dhuhr_mean')
for (const r of ordered) {
  console.log(`${String(r.place_label).padEnd(24)}${String(r.utc_offset).padStart(11)}  ${String(r.zone).padEnd(16)}${r.first_date}..${r.last_date}  ${r.dhuhr_mean.toFixed(3).padStart(9)}`)
}

db.close()