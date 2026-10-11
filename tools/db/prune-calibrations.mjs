// Report the calibration table, and flag anything that a current run of
// fit-highlat.mjs would not have produced.
//
// fit-highlat.mjs now deletes and re-inserts the whole high-latitude scope, so a
// re-run leaves the table clean and this finds nothing. It exists because the
// opposite was true for a while: the buggy early versions appended rows and left
// three of them reading "current" for Kazakhstan, two with null statistics, and
// none of them reproducible. A row that cannot be reproduced is worse than no
// row, because it reads as evidence.
//
// Dry run by default. Deleting research history should be deliberate.

import { open } from './index.mjs'

const APPLY = process.argv.includes('--apply')
const db = open()

const rows = db.prepare(`
  SELECT id, method_id, record_count, mean_abs_min, p50_min, p95_min, max_min, measured_at, provenance
  FROM calibrations WHERE scope = 'high-latitude' ORDER BY method_id, id
`).all()

console.log(`${rows.length} high-latitude calibration row(s)`)
for (const r of rows) {
  const complete = r.mean_abs_min != null && r.p50_min != null && r.p95_min != null && r.max_min != null
  console.log(`  id ${r.id}  ${String(r.method_id).padEnd(12)} n=${String(r.record_count).padStart(5)}  mean ${r.mean_abs_min?.toFixed(2) ?? 'NULL'}  p50 ${r.p50_min?.toFixed(2) ?? 'NULL'}  p95 ${r.p95_min?.toFixed(2) ?? 'NULL'}  max ${r.max_min?.toFixed(2) ?? 'NULL'}  ${complete ? 'complete' : 'INCOMPLETE'}`)
  console.log(`      ${r.provenance}`)
}

const perMethod = db.prepare(`
  SELECT method_id, COUNT(*) n FROM calibrations WHERE scope = 'high-latitude' GROUP BY method_id HAVING n > 1
`).all()
if (perMethod.length) {
  console.log('')
  console.log('more than one row for: ' + perMethod.map((r) => `${r.method_id} (${r.n})`).join(', '))
}

const incomplete = rows.filter((r) => r.mean_abs_min == null || r.p50_min == null)
if (!perMethod.length && !incomplete.length) {
  console.log('')
  console.log('one row per method, every statistic present. Nothing to prune.')
  db.close()
  process.exit(0)
}

if (!APPLY) {
  console.log('')
  console.log('dry run. Re-run fit-highlat.mjs to regenerate, or use --apply to delete these rows.')
  db.close()
  process.exit(0)
}

for (const r of rows) {
  if (r.mean_abs_min == null || r.p50_min == null) db.prepare('DELETE FROM calibrations WHERE id = ?').run(r.id)
}
console.log('')
console.log('deleted the incomplete rows. The next fit-highlat.mjs run writes the current ones.')
db.close()
