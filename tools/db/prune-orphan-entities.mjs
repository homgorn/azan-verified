// Remove entity rows that a previous, broken run of build-entities.mjs left behind.
//
// The run that produced them read places from the `places` table, whose `geoname_id` is
// NULL on every row, so every slug was `place-null` and the upsert collapsed 16,836
// settlements into one entity. A later run correctly rebuilt the graph and left the
// orphan behind: it has no triples any more, and it is named after a missing value.
//
// A cheap general check belongs here rather than a targeted delete, because the same
// class of bug — a slug built from a field that is null on the rows being iterated —
// produces `area-null`, `tz-null` and `country-undefined`, and any of them would sit in
// the graph looking like a real entity.
//
// Run: node tools/db/prune-orphan-entities.mjs

import { open } from './index.mjs'

const db = open()

// Anything whose slug embeds a JavaScript-ish absence marker.
const SUSPECT = ['null', 'undefined', 'NaN', '']

let pruned = 0
for (const kind of ['place', 'admin_area', 'timezone', 'country', 'authority', 'method']) {
  const rows = db.prepare(
    `select id, slug from entities where kind = ?`
  ).all(kind)
  for (const r of rows) {
    const parts = r.slug.split('-')
    const last = parts[parts.length - 1]
    if (!SUSPECT.includes(last.toLowerCase())) continue
    // Never delete something that has facts attached — an entity with triples is
    // asserting something, and pruning it would be changing the record rather than
    // cleaning up after a mistake.
    const n = db.prepare(
      'select count(*) c from triples where subject_id = ? or object_id = ?'
    ).get(r.id, r.id).c
    if (n > 0) {
      console.log(`  keeping ${r.slug}: ${n} triples attached, so it is asserting something`)
      continue
    }
    db.prepare('delete from entities where id = ?').run(r.id)
    console.log(`  pruned ${r.slug} (${kind}, no triples)`)
    pruned++
  }
}

console.log(`\n${pruned} orphan entities removed`)

// And report any entity with no triples at all, which is a graph that has stopped
// describing anything.
const idle = db.prepare(`
  select kind, count(*) n from entities e
  where not exists (select 1 from triples t where t.subject_id = e.id or t.object_id = e.id)
  group by kind
`).all()
if (idle.length) {
  console.log('\nentities carrying no relation at all — these are labels, not facts:')
  for (const r of idle) console.log(`  ${r.kind.padEnd(14)} ${r.n}`)
}

db.close()
