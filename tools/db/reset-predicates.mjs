// Drop and recreate the predicates table, so a widened CHECK constraint takes effect.
//
// SQLite does not compare a CHECK constraint when a table already exists, so editing
// schema-entities.sql alone changes nothing about an existing database. This is a
// one-off and it is written down as one: the alternative is a schema that claims a
// constraint the data layer does not enforce, which is worse than no constraint.
//
// Only `predicates` is dropped. Its rows are vocabulary and are rewritten in full by
// build-entities.mjs; `triples` is cleared because it references predicates by slug, and
// leaving orphaned rows behind would make the next build's counts wrong rather than
// obviously broken.
//
// Run: node tools/db/reset-predicates.mjs

import { open } from './index.mjs'

const db = open()

db.exec('delete from triples')
db.exec('drop table if exists predicates')
db.exec(`create table predicates (
  slug        TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  object_kind TEXT NOT NULL CHECK (object_kind IN ('entity', 'string', 'number', 'date', 'boolean')),
  description TEXT
)`)

console.log('predicates recreated with the widened CHECK; triples cleared')
db.close()
