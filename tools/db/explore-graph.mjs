// The entity graph and what it is for.
//
// This exists as tables and not as more columns on `places` because the site's central
// claim is relational: an authority publishes a timetable; a timetable was compared over
// a period; a place lies inside a division; a method is used by a country; some of those
// places are near a place that was checked and some are not. Modelling those as
// (subject, predicate, object) rows means one statement answers several questions, and
// it is what an RDF export or a SPARQL endpoint would read — without hand-writing RDF.
//
// It is also where a whole class of bug was found and fixed, and those are worth
// recording because every one of them produced a graph that looked finished.
//
// Run: node tools/db/build-entities.mjs  (then tools/db/shape.mjs to print it)

import { open } from './index.mjs'

const db = open()

console.log('WHAT IS IN THE GRAPH')
console.log('=====================')
const g = db.prepare(`
  select e.kind, count(*) n,
         (select count(*) from triples t where t.subject_id = e.id) as outgoing,
         (select count(*) from triples t where t.object_id = e.id) as incoming
  from entities e group by e.kind order by n desc
`).all()
for (const r of g) {
  console.log(`  ${r.kind.padEnd(14)} ${String(r.n).padStart(6)} entities   ${String(r.outgoing).padStart(6)} out   ${String(r.incoming).padStart(6)} in`)
}

console.log('\nPREDICATES')
console.log('----------')
const p = db.prepare(`
  select p.slug, p.object_kind, count(t.id) n
  from predicates p left join triples t on t.predicate = p.slug
  group by p.slug order by n desc
`).all()
for (const r of p) {
  console.log(`  ${r.slug.padEnd(34)} ${String(r.n).padStart(6)}  (${r.object_kind})`)
}

console.log('\nFACETS')
console.log('------')
console.log('  An attribute is recorded, and whether a URL may exist for it is a separate')
console.log('  decision. Every row is currently unpublishable, and that is the point:')
console.log('')
for (const r of db.prepare('select slug, label, kind, question, publishable from facet_attributes order by slug').all()) {
  console.log(`  ${r.slug.padEnd(16)} ${r.kind.padEnd(8)} publishable=${r.publishable}  ${r.question ?? '(data only)'}`)
}

console.log('\nWHAT THE GRAPH CAN ANSWER')
console.log('--------------------------')
const q = (label, sql) => {
  console.log(`\n  ${label}`)
  for (const r of db.prepare(sql).all()) console.log(`    ${JSON.stringify(r)}`)
}

q('places with no timezone recorded', `
  select count(*) n from entities e where e.kind = 'place'
    and not exists (select 1 from triples t where t.subject_id = e.id and t.predicate = 'has-timezone')`)

q('countries whose authority does not publish its parameters', `
  select s.label as subject, t.object_value as published
  from triples t join entities s on s.id = t.subject_id
  where t.predicate = 'method-parameters-published' and t.subject_id in (
    select id from entities where kind = 'authority')`)

q('administrative seats by country', `
  select c.label as country, count(*) as seats
  from triples t
    join entities s on s.id = t.subject_id
    join triples t2 on t2.subject_id = s.id and t2.predicate = 'located-in'
    join entities c on c.id = t2.object_id
  where t.predicate = 'is-administrative-seat' and c.kind = 'country'
  group by c.label order by seats desc`)

q('timezones by how many published places use them', `
  select z.label as timezone, count(distinct t.subject_id) as places
  from triples t join entities z on z.id = t.object_id
  where t.predicate = 'has-timezone' and z.kind = 'timezone'
  group by z.label order by places desc`)

q('the places that carry no accuracy figure at all', `
  select count(*) n from entities e where e.kind = 'place'
    and not exists (select 1 from triples t where t.subject_id = e.id and t.predicate = 'verified-nearby')
    and not exists (select 1 from triples t where t.subject_id = e.id and t.predicate = 'accuracy-worst-field-mean')`)

db.close()
