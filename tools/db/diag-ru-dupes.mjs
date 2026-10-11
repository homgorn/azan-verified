// What dates does the Russian data actually hold, and why are Yakutsk and Murmansk
// suddenly off by hours?
//
// After identifying the months, Yakutsk shows 360 field comparisons rather than
// 180 and a worst case of 186 minutes. 360 is exactly twice 180, so there are two
// sets of days, not one. The unique key is (country, method_id, lat, lng, date),
// so a second set with the same key would have replaced the first, and a second
// set with a different key means a different coordinate pair.
//
// The suspicion is that the earlier runs stored the same city at the OLD
// coordinates, so both sets coexist: the correct one and the one written before
// the coordinates were fixed. That is a real hazard of fixing coordinates in place
// rather than versioning them.

import { open } from './index.mjs'

const db = open()

console.log('  per city and month, with the coordinates actually stored:')
const rows = db.prepare(`
  SELECT place_label, lat, lng, substr(date, 1, 7) AS ym, COUNT(*) AS n,
         MIN(date) AS first, MAX(date) AS last
  FROM day_records WHERE country = 'RU'
  GROUP BY place_label, lat, lng, ym
  ORDER BY place_label, lat, ym
`).all()
for (const r of rows) {
  console.log(`    ${r.place_label.padEnd(10)} ${String(r.lat).padStart(9)} ${String(r.lng).padStart(9)}  ${r.ym}  ${String(r.n).padStart(3)} days  ${r.first}..${r.last}`)
}

console.log('')
const cities = [...new Set(rows.map((r) => r.place_label))]
let stale = 0
for (const c of cities) {
  const set = rows.filter((r) => r.place_label === c)
  if (set.length > 1) {
    stale++
    console.log(`  ${c} is stored at ${set.length} different coordinate pairs:`)
    for (const s of set) console.log(`      ${s.lat}, ${s.lng}   ${s.ym}   ${s.n} days`)
  }
}

console.log('')
if (stale) {
  console.log('  Rows at coordinates other than the gazetteer value are not removable by re-fetching,')
  console.log('  because the unique key includes the coordinates. They have to be deleted.')
} else {
  console.log('  every city is stored at exactly one coordinate pair, so the duplicate readings are not')
  console.log('  a coordinates problem and the cause is elsewhere')
}

db.close()
