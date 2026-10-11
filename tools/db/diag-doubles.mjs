// Why does the places table hold 33,702 rows when the source files hold 16,851?
//
// The declared key is UNIQUE (country, geoname_id, name, lat). In SQLite a UNIQUE
// index does not constrain rows where any component is NULL, because NULL is
// never equal to NULL. GeoNames ids are absent for the Kazakh set, so every one
// of those rows has geoname_id NULL and none of them conflict, so the ON CONFLICT
// clause never fires and each run appends the whole file again.
//
// Two runs produced 33,702. That number is the tell: 16,851 x 2 exactly.

import { open } from './index.mjs'

const db = open()

const dupes = db.prepare(`
  SELECT country, name, lat, lng, COUNT(*) AS n
  FROM places
  GROUP BY country, name, lat, lng
  HAVING n > 1
  ORDER BY n DESC
  LIMIT 5
`).all()

console.log('duplicate (country, name, lat, lng) groups:')
for (const d of dupes) console.log(`  ${String(d.n).padStart(3)}x  ${d.country}  ${d.name}  ${d.lat},${d.lng}`)

for (const c of ['KZ', 'UZ']) {
  const total = db.prepare('SELECT COUNT(*) n FROM places WHERE country = ?').get(c).n
  const distinct = db.prepare('SELECT COUNT(*) n FROM (SELECT DISTINCT country, name, lat, lng FROM places WHERE country = ?)').get(c).n
  const nullGeo = db.prepare('SELECT COUNT(*) n FROM places WHERE country = ? AND geoname_id IS NULL').get(c).n
  console.log(`  ${c}: ${total} rows, ${distinct} distinct, ${nullGeo} with a NULL geoname_id`)
}

console.log('')
console.log('the declared keys, as stored:')
for (const t of ['places', 'day_records', 'engine_output', 'sources', 'competitors']) {
  const row = db.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get(t)
  if (!row) continue
  const keys = row.sql.split('\n').map((l) => l.trim()).filter((l) => /UNIQUE|PRIMARY KEY/.test(l))
  console.log(`  ${t}`)
  for (const k of keys) console.log(`    ${k}`)
}

console.log('')
console.log('decisions has no unique constraint at all, and build.mjs re-imports')
console.log('decisions.tsv on every run, so it doubled from 146 to 292 the same way.')
const decTotal = db.prepare('SELECT COUNT(*) n FROM decisions').get().n
const decDistinct = db.prepare('SELECT COUNT(*) n FROM (SELECT DISTINCT claim FROM decisions)').get().n
console.log(`  decisions: ${decTotal} rows, ${decDistinct} distinct claims`)

db.close()
