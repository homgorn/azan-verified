// Bring the entity/ontology layer into the database, idempotently.
//
// The main schema.sql is the one that `migrate.mjs` reconciles column by column, because
// that file predates this layer and the day-records in it came from the network. This
// one is separate and additive: every statement is CREATE TABLE IF NOT EXISTS or
// CREATE INDEX IF NOT EXISTS, so running it twice is a no-op and running it against a
// fresh database gives the same result as running it against this one.
//
// Split for a reason that is worth stating: mixing the two would mean a change to the
// ontology cannot be deployed without `migrate.mjs` inspecting the whole of the
// measurement schema, and vice versa. The measurement schema changes when a country is
// re-solved; the ontology changes when the site's shape changes.
//
// Run: node tools/db/migrate-entities.mjs

import { open } from './index.mjs'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const db = open()

const sql = readFileSync(join(here, 'schema-entities.sql'), 'utf8')

/**
 * Split the file into statements.
 *
 * Comment lines are dropped first, because a `--` comment can mention a semicolon
 * without ending a statement, and then the remainder is split on `;\n`. That is a blunt
 * instrument and it is stated here rather than hidden: this file contains no triggers,
 * no BEGIN…END bodies and no string literal holding a semicolon, and a future statement
 * that does break the rule fails loudly — a truncated CREATE TABLE is a parse error, not
 * a table with three columns.
 */
const withoutComments = sql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')

const statements = withoutComments
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter(Boolean)

let applied = 0
for (const statement of statements) {
  const trimmed = statement.trim()
  if (!trimmed) continue
  try {
    db.exec(trimmed)
    applied++
  } catch (err) {
    console.error(`  FAILED: ${trimmed.slice(0, 90)}…`)
    console.error(`    ${err.message}`)
    process.exitCode = 1
  }
}

const tables = [
  'entities', 'predicates', 'triples', 'facet_attributes', 'facet_values',
  'place_facets', 'questions', 'notes', 'site_pages'
]

console.log(`entity schema: ${applied} statements`)
for (const t of tables) {
  const row = db.prepare(
    `select count(*) c from sqlite_master where type = 'table' and name = ?`
  ).get(t)
  if (!row) {
    console.error(`  MISSING: ${t}`)
    process.exitCode = 1
  } else {
    const n = db.prepare(`select count(*) c from \`${t}\``).get().c
    console.log(`  ${t.padEnd(18)} ${n} rows`)
  }
}
