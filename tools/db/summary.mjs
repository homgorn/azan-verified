// What the database holds, printed for a reader.
//
// A summary tool is only worth having if it cannot flatter the data, so this
// prints the things that are missing as loudly as the things that are present:
// countries with a single day, calibrations that were never scored, and any table
// that grew between runs.

import { open, summary, ENGINE_REV, DB_PATH } from './index.mjs'

const db = open()

console.log('='.repeat(74))
console.log(`RESEARCH DATABASE   ${DB_PATH}`)
console.log(`engine revision ${ENGINE_REV}`)
console.log('='.repeat(74))

console.log('')
console.log('  table                 rows')
let total = 0
for (const [t, n] of Object.entries(summary(db))) {
  if (typeof n !== 'number') continue
  total += n
  console.log(`  ${t.padEnd(20)} ${String(n).padStart(9)}`)
}
console.log(`  ${'TOTAL'.padEnd(20)} ${String(total).padStart(9)}`)

console.log('')
console.log('  what the evidence rests on, per country:')
const rows = db.prepare('SELECT country, method_id, COUNT(*) n, MIN(date) first, MAX(date) last FROM day_records GROUP BY country, method_id ORDER BY country').all()
for (const r of rows) {
  const span = r.first === r.last ? 'a single day' : `${r.first} to ${r.last}`
  const flag = r.n < 10 ? '  PARTIAL, one day cannot separate a shadow factor from a latitude term' : ''
  console.log(`    ${r.country}  ${String(r.n).padStart(5)} day-records, ${span}${flag}`)
}

console.log('')
console.log('  high-latitude calibrations, one row per method:')
for (const c of db.prepare("SELECT method_id, parameters, record_count, mean_abs_min, p95_min FROM calibrations WHERE scope = 'high-latitude' ORDER BY method_id").all()) {
  const p = JSON.parse(c.parameters)
  console.log(`    ${c.method_id.padEnd(12)} threshold ${String(p.threshold).padStart(7)}  fajr ${p.fajrFrac}  isha ${p.ishaFrac}`)
  console.log(`    ${''.padEnd(12)} n=${c.record_count}  mean ${c.mean_abs_min?.toFixed(2) ?? 'NOT SCORED'}  p95 ${c.p95_min?.toFixed(2) ?? 'NOT SCORED'}`)
}

const multi = db.prepare("SELECT method_id, COUNT(*) n FROM calibrations WHERE scope='high-latitude' GROUP BY method_id HAVING n > 1").all()
console.log('')
if (multi.length) {
  console.log('  WARNING: more than one calibration for ' + multi.map((r) => r.method_id).join(', '))
  process.exitCode = 1
} else {
  console.log('  no method has more than one calibration')
}

const unscored = db.prepare("SELECT method_id FROM calibrations WHERE mean_abs_min IS NULL OR p95_min IS NULL").all()
if (unscored.length) {
  console.log('  WARNING: unscored calibrations for ' + unscored.map((r) => r.method_id).join(', '))
  process.exitCode = 1
} else {
  console.log('  every calibration carries measured statistics')
}

console.log('')
console.log('  timezone defects, kept as found rather than repaired:')
const tz = db.prepare('SELECT country, timezone, tz_offset, n FROM places_tz_mismatch ORDER BY n DESC').all()
for (const t of tz) console.log(`    ${String(t.n).padStart(4)}  ${t.country}  ${t.timezone} -> UTC${t.tz_offset >= 0 ? '+' : ''}${t.tz_offset}`)

db.close()
