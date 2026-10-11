// Print the shape of the entity graph, so a wrong number is visible without reading SQL.
import { open } from './index.mjs'

const db = open()

const table = (title, sql) => {
  console.log(`\n${title}`)
  for (const r of db.prepare(sql).all()) {
    const cells = Object.entries(r).map(([k, v]) => `${k}=${v}`).join('  ')
    console.log(`  ${cells}`)
  }
}

table('entities by kind', 'select kind, count(*) n from entities group by kind order by n desc')
table('triples by predicate', 'select predicate, count(*) n from triples group by predicate order by n desc')

const one = (label, sql) => {
  console.log(`  ${label.padEnd(46)} ${db.prepare(sql).get().n}`)
}

console.log('\nchecks')
one('places claiming to be an administrative seat', "select count(*) n from triples where predicate = 'is-administrative-seat'")
one('places within 25 km of a checked place', "select count(*) n from triples where predicate = 'verified-nearby'")
one('places with a population figure', "select count(*) n from triples where predicate = 'population'")
one('triples with neither object nor value', 'select count(*) n from triples where object_id is null and object_value is null')
one('triples pointing at a missing entity', 'select count(*) n from triples t left join entities e on e.id = t.object_id where t.object_id is not null and e.id is null')
one('entities named place-null or similar', "select count(*) n from entities where slug like '%null%' or slug like '%undefined%'")
one('distinct places in the facet table', 'select count(distinct place_id) n from place_facets')
one('facet rows whose place is not in the graph', 'select count(*) n from (select distinct place_id from place_facets) f where not exists (select 1 from entities e where e.kind = \'place\' and e.slug = \'place-\' || f.place_id)')

console.log('')
db.close()
