// Which of the six fields is actually off, and by how much.
//
// The registry reported KZ at a 2.12 minute mean while a previous pass over the
// same records reported 0.60. Both numbers are arithmetically defensible and
// they answer different questions, so this settles it per field rather than
// picking the flattering aggregate:
//
//   flat  = mean of |delta| over every checked prayer. Averages a perfect Fajr
//           against a bad Isha and reports the middle.
//   worst = mean over days of the worst of the six fields that day. This is what
//           a reader experiences: their Isha is either right or it is not.
//
// A site whose entire claim is verification has to publish the second number,
// and has to know which field is the reason the first number is flattering.

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

const groups = db
  .prepare(`select distinct country, method_id from residuals order by country`)
  .all()

console.log('='.repeat(100))
console.log('PER-FIELD ACCURACY, minutes of difference from the published timetable')
console.log('='.repeat(100))

for (const g of groups) {
  const rows = db
    .prepare(
      `select fajr_delta, sunrise_delta, dhuhr_delta, asr_delta, maghrib_delta, isha_delta
         from residuals where country = ? and method_id = ?`
    )
    .all(g.country, g.method_id)

  console.log('')
  console.log(`${g.country}  method=${g.method_id}  rows=${rows.length}`)
  console.log('  field     n     mean_abs   p50     p95     max   share_of_total_abs')
  let totalAbs = 0
  const per = {}
  for (const f of FIELDS) {
    const vals = rows.map((r) => r[`${f}_delta`]).filter((v) => Number.isFinite(v)).map(Math.abs).sort((a, b) => a - b)
    if (!vals.length) continue
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    const at = (q) => vals[Math.min(vals.length - 1, Math.floor(q * vals.length))]
    totalAbs += vals.reduce((a, b) => a + b, 0)
    per[f] = { n: vals.length, mean, p50: at(0.5), p95: at(0.95), max: vals[vals.length - 1] }
    console.log(
      `  ${f.padEnd(8)}${String(vals.length).padStart(5)}${mean.toFixed(3).padStart(11)}${at(0.5).toFixed(3).padStart(8)}` +
      `${at(0.95).toFixed(3).padStart(8)}${vals[vals.length - 1].toFixed(3).padStart(8)}` +
      `${((vals.reduce((a, b) => a + b, 0) / (totalAbs || 1)) * 100).toFixed(1).padStart(11)}%`
    )
  }

  // The two aggregates side by side, which is the whole point of this file.
  const all = []
  const dayWorst = []
  for (const r of rows) {
    const vals = FIELDS.map((f) => r[`${f}_delta`]).filter((v) => Number.isFinite(v)).map(Math.abs)
    if (!vals.length) continue
    all.push(...vals)
    dayWorst.push(Math.max(...vals))
  }
  const flat = all.reduce((a, b) => a + b, 0) / (all.length || 1)
  const worstMean = dayWorst.reduce((a, b) => a + b, 0) / (dayWorst.length || 1)
  all.sort((a, b) => a - b)
  dayWorst.sort((a, b) => a - b)
  const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(q * arr.length))] ?? NaN

  console.log('')
  console.log(`  flat  mean over all checked prayers : ${flat.toFixed(3)}  p95 ${pct(all, 0.95).toFixed(3)}  max ${(all[all.length - 1] ?? NaN).toFixed(3)}`)
  console.log(`  worst mean of the worst field a day : ${worstMean.toFixed(3)}  p95 ${pct(dayWorst, 0.95).toFixed(3)}  max ${(dayWorst[dayWorst.length - 1] ?? NaN).toFixed(3)}`)
  const worstField = Object.entries(per).sort((a, b) => b[1].mean - a[1].mean)[0]
  if (worstField) {
    console.log(`  worst field: ${worstField[0]} at ${worstField[1].mean.toFixed(3)} mean, ${worstField[1].max.toFixed(3)} max`)
    const over = all.filter((v) => v > 1).length
    const overWorst = dayWorst.filter((v) => v > 1).length
    console.log(`  over 1 minute: ${over}/${all.length} prayers (${(over / all.length * 100).toFixed(1)}%)   ${overWorst}/${dayWorst.length} days (${(overWorst / dayWorst.length * 100).toFixed(1)}%)`)
  }
}

console.log('')
console.log('='.repeat(100))
console.log('WHAT THE CALIBRATION TABLE ALREADY CLAIMS')
console.log('='.repeat(100))
console.log(db.prepare(`select method_id, scope, record_count, mean_abs_min, p50_min, p95_min, max_min, tolerance_min, provenance from calibrations where is_current = 1`).all())

db.close()