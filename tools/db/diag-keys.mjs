// Print the live DDL of the tables the importers conflict on, and compare each
// declared key against the ON CONFLICT clause that targets it. A mismatch is a
// runtime error at prepare() time, and it is the kind that only appears once the
// table already exists, because CREATE TABLE IF NOT EXISTS silently keeps the old
// definition.
//
// This is the same class of defect as the stale residuals view: the file on disk
// is not what the database is running.

import { open } from './index.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const db = open()

for (const t of ['methods', 'decisions', 'places', 'wiki_pages', 'competitors', 'sources']) {
  const row = db.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get(t)
  if (!row) { console.log(`${t}: NO TABLE`); continue }
  const keys = row.sql.split('\n').map((l) => l.trim()).filter((l) => /UNIQUE|PRIMARY KEY/.test(l))
  console.log(`${t}:`)
  for (const k of keys) console.log(`    ${k}`)
}

console.log('')
console.log('what the importers say they conflict on:')
for (const file of ['build.mjs', 'import-docs.mjs', 'import-days.mjs']) {
  const src = readFileSync(join('tools/db', file), 'utf8')
  for (const m of src.matchAll(/ON CONFLICT\s*\(([^)]+)\)/g)) {
    console.log(`    ${file.padEnd(16)} ON CONFLICT (${m[1]})`)
  }
}

db.close()
