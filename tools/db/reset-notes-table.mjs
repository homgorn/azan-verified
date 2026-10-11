// Recreate `notes` without the single-column UNIQUE on slug.
//
// The table declared `slug TEXT NOT NULL UNIQUE` and also `UNIQUE (slug, locale)`. Two
// constraints on the same fact, and they contradict each other: the first makes the
// second translation of any note impossible to insert, which is the one operation the
// table exists to record. The first attempt at translating the notes failed on exactly
// that, with `UNIQUE constraint failed: notes.slug`, on the second file.
//
// A one-off because SQLite does not compare a CHECK or UNIQUE constraint when a table
// already exists — editing schema-entities.sql changes nothing about this database, and
// a schema that claims a constraint the data layer does not enforce is worse than no
// constraint at all.
//
// The table is derived: `sync-notes.mjs` deletes and rewrites every row on each run, so
// nothing is lost by dropping it.
//
// Run: node tools/db/reset-notes-table.mjs

import { open } from './index.mjs'

const db = open()

const before = db.prepare('select count(*) c from notes').get().c

db.exec('drop table if exists notes')
db.exec(`
  create table notes (
    id          INTEGER PRIMARY KEY,
    slug        TEXT NOT NULL,
    title       TEXT NOT NULL,
    locale      TEXT NOT NULL,
    source_locale TEXT NOT NULL DEFAULT 'en',
    kind        TEXT CHECK (kind IN ('original', 'translation', 'machine-translation')),
    body_path   TEXT,
    measures_verification_id INTEGER REFERENCES verifications(id),
    status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'published')),
    published_on TEXT
  )`)
db.exec('create unique index idx_notes_slug_locale on notes(slug, locale)')
db.exec('create index idx_notes_status on notes(status)')
db.exec('create index idx_notes_locale on notes(locale)')

console.log(`notes: recreated; ${before} derived rows discarded, 0 kept`)
console.log('  slug alone is no longer unique; (slug, locale) is')
db.close()
