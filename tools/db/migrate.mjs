// Bring an existing database's schema up to date with schema.sql.
//
// CREATE TABLE IF NOT EXISTS silently keeps the existing definition, so adding a
// column to schema.sql does nothing to a database that already has the table. That
// has bitten three times: the residuals view, the places key, and now the
// Tajikistan window columns. Rebuilding from scratch is not an option either,
// because the day-records came from the network and one of those sources,
// web.archive.org, is intermittently unreachable.
//
// So the columns are added in place, guarded, and every addition is reported with
// what it does to the data. A migration that quietly drops a column is worse than
// one that fails.

import { open, ROOT } from './index.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const db = open()

/** Columns the code expects, with the definition to add if they are missing. */
const EXPECTED = {
  day_records: {
    fajr_end: 'REAL',
    dhuhr_end: 'REAL',
    asr_end: 'REAL',
    maghrib_end: 'REAL',
    isha_end: 'REAL',
  },
  methods: {
    asr_offset_minutes: 'REAL',
  },
}

let changed = 0

for (const [table, columns] of Object.entries(EXPECTED)) {
  const has = new Set(db.prepare(`PRAGMA table_info(\`${table}\`)`).all().map((r) => r.name))
  if (!has.size) { console.log(`  ${table}: no such table`); continue }
  for (const [col, type] of Object.entries(columns)) {
    if (has.has(col)) continue
    // SQLite cannot add a NOT NULL column without a default, and every column
    // here is nullable on purpose: a NULL means the authority did not publish it,
    // which is a fact, and a zero would be a lie.
    db.exec(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${type}`)
    console.log(`  ${table}.${col} added as ${type}`)
    changed++
  }
}

console.log('')
if (changed) {
  console.log(`  ${changed} column(s) added. Existing rows have them as NULL, which is correct:`)
  console.log('  a NULL window end means the authority did not publish one for that prayer.')
} else {
  console.log('  the database already matches schema.sql')
}

// The unique key on places is part of the schema but cannot be altered in place by
// SQLite, so a database built before the fix still carries the old one. It is
// reported rather than silently accepted.
const placesSql = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'places'").get()?.sql ?? ''
if (/UNIQUE \(country, geoname_id/.test(placesSql)) {
  const dupes = db.prepare(`
    SELECT COUNT(*) n FROM (
      SELECT country, name, lat, lng FROM places GROUP BY country, name, lat, lng HAVING COUNT(*) > 1
    )
  `).get().n
  console.log('')
  console.log('  places still carries the old key UNIQUE (country, geoname_id, name, lat),')
  console.log('  which constrains nothing because geoname_id is NULL for every Kazakh row.')
  if (dupes) {
    console.log(`  ${dupes} duplicated group(s) are present, which a rebuild would have collapsed.`)
    console.log('  This cannot be altered in place. Rebuilding the database resolves it and costs')
    console.log('  nothing now that the Russian captures are read from the cache on disk.')
  } else {
    console.log('  No duplicates are present, so the practical effect is nil right now.')
  }
}

db.close()
