// Why does the Isha residual for Russia reach 2,875 minutes, which is two days?
//
// The circular formula maps any difference into (-720, 720], so a 2,875 minute
// residual means the RAW difference was about 47.9 hours. Both columns hold
// hours in [0, 24), so that is impossible unless one of them is not what it
// looks like. This prints the actual values rather than reasoning about them.

import { open, ENGINE_REV } from './index.mjs'

const db = open()

const worst = db.prepare(`
  SELECT d.country, d.place_label, d.date,
         d.isha AS authority_isha, o.isha AS our_isha, o.isha_day_offset,
         r.isha_delta AS delta
  FROM residuals r
  JOIN day_records d ON d.id = r.day_record_id
  JOIN engine_output o ON o.id = r.day_record_id
  WHERE r.engine_rev = ?
  ORDER BY ABS(r.isha_delta) DESC
  LIMIT 8
`).all(ENGINE_REV)

console.log('worst Isha residuals, raw values:')
for (const w of worst) {
  console.log(`  ${String(w.country)} ${String(w.place_label).padEnd(10)} ${w.date}  authority ${w.authority_isha}  ours ${w.our_isha}  dayOffset ${w.isha_day_offset}  delta ${w.delta}`)
}

console.log('')
console.log('range of the stored values themselves:')
const ranges = db.prepare(`
  SELECT
    MIN(d.isha) AS auth_min, MAX(d.isha) AS auth_max,
    MIN(o.isha) AS our_min, MAX(o.isha) AS our_max,
    SUM(CASE WHEN o.isha IS NULL THEN 1 ELSE 0 END) AS our_nulls,
    SUM(CASE WHEN d.isha IS NULL THEN 1 ELSE 0 END) AS auth_nulls,
    COUNT(*) AS n
  FROM day_records d JOIN engine_output o ON o.day_record_id = d.id
  WHERE o.engine_rev = ?
`).get(ENGINE_REV)
console.log('  ' + JSON.stringify(ranges))

console.log('')
console.log('rows where our Isha is on the next civil day:')
const wrapped = db.prepare(`
  SELECT d.country, COUNT(*) n, MIN(r.isha_delta) min_delta, MAX(r.isha_delta) max_delta
  FROM residuals r
  JOIN day_records d ON d.id = r.day_record_id
  JOIN engine_output o ON o.id = r.day_record_id
  WHERE o.engine_rev = ? AND o.isha_day_offset <> 0
  GROUP BY d.country
`).all(ENGINE_REV)
for (const w of wrapped) {
  console.log(`  ${w.country}  ${w.n} rows  delta range ${w.min_delta} to ${w.max_delta}`)
}
if (!wrapped.length) console.log('  none')

console.log('')
console.log('the raw hours that produce the top delta, without the view:')
const raw = db.prepare(`
  SELECT d.isha AS a, o.isha AS b, (o.isha - d.isha) * 60.0 AS linear_min
  FROM day_records d JOIN engine_output o ON o.day_record_id = d.id
  WHERE o.engine_rev = ?
  ORDER BY ABS((o.isha - d.isha) * 60.0) DESC
  LIMIT 5
`).all(ENGINE_REV)
for (const r of raw) {
  console.log(`  authority ${r.a}  ours ${r.b}  linear ${r.linear_min.toFixed(2)} min`)
}
db.close()
