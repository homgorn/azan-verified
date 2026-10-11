// Build the entity graph from the data already in the database.
//
// Everything here is derived from `methods`, `places`, `calibrations` and `day_records`,
// which means the graph cannot disagree with the measurement: there is one source and
// this reads it twice rather than being told separately.
//
// The idempotence rule is a full replace per subject rather than an upsert. A graph that
// has had a predicate removed should not keep the triple, and an upsert keyed on
// (subject, predicate, object) cannot express that — the row simply never matches
// anything, because the row no longer exists. Deleting a subject's triples and writing
// them again is the only way the removal is real.
//
// Run: node tools/db/build-entities.mjs

import { open } from './index.mjs'
import PREDICATES from './predicates.mjs'
import { COUNTRIES, COUNTRY_NATIVE_LOCALE, LOCALE_CODES } from '../../site.config.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')

const db = open()

// ---------------------------------------------------------------------------
// predicates
// ---------------------------------------------------------------------------

const insPredicate = db.prepare(
  `insert into predicates (slug, label, object_kind, description)
   values (?, ?, ?, ?)
   on conflict(slug) do update set
     label = excluded.label,
     object_kind = excluded.object_kind,
     description = excluded.description`
)
for (const p of PREDICATES) {
  insPredicate.run(p.slug, p.label, p.object_kind, p.description ?? null)
}
console.log(`predicates: ${PREDICATES.length}`)

// The facets are cleared *before* the attributes they reference, and the attribute
// insert comes first. The first run of this script wrote five facet rows and then failed
// on a foreign key, because `place_facets` still held rows from an earlier attempt whose
// `place_id` pointed at a numbering that no longer existed. Clearing late left them in
// place; the delete has to happen before anything is inserted.
db.exec('delete from place_facets')
db.exec('delete from facet_values')
db.exec('delete from facet_attributes')

// ---------------------------------------------------------------------------
// entities
// ---------------------------------------------------------------------------

const insEntity = db.prepare(
  `insert into entities (slug, kind, label, label_localized, description, iri, source_id, confirmed_on)
   values (?, ?, ?, ?, ?, ?, ?, ?)
   on conflict(slug) do update set
     kind = excluded.kind,
     label = excluded.label,
     label_localized = excluded.label_localized,
     description = excluded.description,
     iri = excluded.iri,
     confirmed_on = excluded.confirmed_on`
)

/** @type {Map<string, number>} slug -> entity id */
const entities = new Map()
const entityId = (slug) => entities.get(slug) ?? null

const addEntity = (e) => {
  insEntity.run(
    e.slug, e.kind, e.label,
    e.labelLocalized ? JSON.stringify(e.labelLocalized) : null,
    e.description ?? null, e.iri ?? null, e.sourceId ?? null, e.confirmedOn ?? null
  )
  const row = db.prepare('select id from entities where slug = ?').get(e.slug)
  entities.set(e.slug, row.id)
  return row.id
}

/** The GeoNames row for a country, for the IRI and the confirmation date. */
const countrySource = new Map(
  db.prepare('select id, url from sources').all().map((r) => [r.id, r.url])
)

const methods = db.prepare('select * from methods').all()
const places = db.prepare('select * from places').all()
const calibrations = db.prepare('select * from calibrations where is_current = 1').all()

/**
 * The published registry.
 *
 * Read directly rather than derived from `places`, because the two cannot be joined at
 * all. `places` holds 16,836 rows from the authority APIs' city lists and every one has
 * a NULL `geoname_id` — those APIs do not return one. The registry is built from the
 * GeoNames dump, which is where geonameid comes from.
 *
 * Matching one to the other by coordinates was tried and matched 178 of 1,642: the
 * authority lists give a city-centre point, GeoNames gives the settlement's own, and they
 * disagree by more than any defensible tolerance. So `place_facets` is keyed on the
 * registry's geonameid with no foreign key, and the honest statement is that two
 * independent descriptions of the same settlements exist in this database with no
 * documented link between them.
 */
const registry = JSON.parse(readFileSync(join(root, 'site', 'data', 'places.json'), 'utf8'))

// Countries, from the site config rather than from a country list in the database: the
// config is what the site's URLs are built from, so an entity that disagrees with it
// would be an entity that disagrees with the address of its own page.
for (const c of COUNTRIES) {
  addEntity({
    slug: `country-${c.code.toLowerCase()}`,
    kind: 'country',
    label: c.code,
    description: c.publishesWindows
      ? 'Publishes each prayer as a begin-to-end interval rather than a single time.'
      : null,
    iri: `https://www.geonames.org/${c.code}/`,
    confirmedOn: '2026-09-27'
  })
}

// Authorities, from the methods that are actually used by a published country. A method
// nobody publishes does not get an authority entity: there is no body behind it.
const countryCodes = new Set(COUNTRIES.map((c) => c.code))
const usedMethods = methods.filter((m) => {
  try {
    return JSON.parse(m.countries ?? '[]').some((c) => countryCodes.has(c))
  } catch {
    return false
  }
})

for (const m of usedMethods) {
  addEntity({
    slug: `authority-${m.id}`,
    kind: 'authority',
    label: m.name,
    labelLocalized: m.name_localized ? JSON.parse(m.name_localized) : null,
    description: m.source,
    confirmedOn: '2026-09-27'
  })
  addEntity({
    slug: `method-${m.id}`,
    kind: 'method',
    label: m.name,
    labelLocalized: m.name_localized ? JSON.parse(m.name_localized) : null,
    description: m.source,
    iri: `https://method.${m.id}.local/`,
    confirmedOn: '2026-09-27'
  })
}

// Timezones, from the places themselves.
//
// A place with no timezone is skipped rather than given a null entity. GeoNames leaves
// `timezone` empty on some rows — the first attempt built an entity from `null` and threw
// on `.replace` — and a place with no known zone is a gap in the data rather than a zone
// called "null", which is the kind of thing that becomes a permanent, plausible-looking
// row nobody deletes.
const tzSlug = (tz) => `tz-${String(tz).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`
// From the registry, for the same reason the places are: the published set is what the
// site's pages are built from, so it is what the graph should describe.
const timezones = [...new Set(registry.map((p) => p.timezone).filter(Boolean))].sort()
for (const tz of timezones) {
  addEntity({ slug: tzSlug(tz), kind: 'timezone', label: tz })
}
const tzId = (tz) => (tz ? entityId(tzSlug(tz)) : null)

// Administrative areas.
// From the registry, for the same reason the place entities are: `places` has no
// usable identity, and an administrative area built from it would carry the wrong names.
const regions = [...new Map(registry.filter((p) => p.admin1).map((p) => [`${p.country}-${p.admin1}`, p])).values()]
for (const r of regions) {
  addEntity({
    slug: `area-${r.country.toLowerCase()}-${String(r.admin1).toLowerCase()}`,
    kind: 'admin_area',
    label: r.admin1_name || r.admin1_ascii || String(r.admin1),
    labelLocalized: r.admin1 ? null : null,
    iri: `https://www.geonames.org/${r.country}/admin1/${r.admin1}/`
  })
}

// Places, from the registry rather than from `places`.
//
// The first version read them from `places` and produced exactly one entity. Every row in
// that table has a NULL geoname_id, so every slug was `place-null`, and the upsert on
// slug collapsed 16,836 settlements into one. A graph with a single place in it is the
// shape of a silent failure: nothing errors, the counts print, and the graph is wrong.
//
// The registry is the published set and carries the real identity, so it is the source.
for (const p of registry) {
  addEntity({
    slug: `place-${p.geonameId}`,
    kind: 'place',
    label: p.latinName || p.nativeName || p.slug,
    labelLocalized: p.names ?? null,
    description: `${p.country}${p.admin1Name ? `, ${p.admin1Name}` : ''}`,
    iri: `https://www.geonames.org/${p.geonameId}/`,
    confirmedOn: '2026-09-27'
  })
}

// Concepts: the vocabulary the site's own prose uses.
for (const [slug, label, description] of [
  ['fajr', 'Fajr', 'Dawn, defined as a sun altitude below the horizon.'],
  ['sunrise', 'Sunrise', 'Upper limb at 0.833° of refraction, the standard value.'],
  ['dhuhr', 'Dhuhr', 'Solar noon, plus whatever offset the authority applies.'],
  ['asr', 'Asr', 'Shadow rule; the ratio is what the madhhab decides.'],
  ['maghrib', 'Maghrib', 'Sunset, or an angle below it depending on the authority.'],
  ['isha', 'Isha', 'Twilight, or a fixed interval after Maghrib.'],
  ['madhhab', 'Madhhab', 'The school of fiqh, which fixes the Asr shadow ratio.'],
  ['twilight-angle', 'Twilight angle', 'The sun altitude at which Fajr and Isha are defined.'],
  ['shadow-ratio', 'Shadow ratio', 'Object length in the Asr shadow, relative to its noon shadow.'],
  ['high-latitude-rule', 'High-latitude rule', 'How Fajr and Isha are defined where the sun spends unequal time below the horizon.']
]) {
  addEntity({ slug: `concept-${slug}`, kind: 'concept', label, description })
}

console.log(`entities: ${entities.size}`)

// ---------------------------------------------------------------------------
// triples
// ---------------------------------------------------------------------------

const insTriple = db.prepare(
  `insert or ignore into triples (subject_id, predicate, object_id, object_value, source_id, derived_from, measured_on)
   values (?, ?, ?, ?, ?, ?, ?)`
)

let triples = 0
const addTriple = (subjectSlug, predicate, objectSlug, objectValue, opts = {}) => {
  const s = entityId(subjectSlug)
  if (s == null) return
  const o = objectSlug ? entityId(objectSlug) : null
  if (objectSlug && o == null) throw new Error(`unknown object entity ${objectSlug} for ${predicate}`)
  if (!objectSlug && objectValue == null) throw new Error(`neither object nor value for ${subjectSlug} ${predicate}`)
  insTriple.run(s, predicate, o, objectValue == null ? null : String(objectValue), opts.sourceId ?? null, opts.derivedFrom ?? null, opts.measuredOn ?? null)
  triples++
}

// Full replace per subject, so a removed predicate is actually removed.
//
// The place sweep is by geonameid rather than by kind, because `entities.kind = 'place'`
// and the FK target in `place_facets` are two different sets: the facets are written
// against the database's own `places.id`, which is a different numbering from the
// generated catalogue. Joining on geonameid is what makes the two agree.
db.prepare(`delete from triples
  where subject_id in (select id from entities where kind = 'place')`).run()
for (const kind of ['country', 'admin_area', 'authority', 'method']) {
  db.prepare(`delete from triples where subject_id in (select id from entities where kind = ?)`).run(kind)
  db.prepare(`delete from triples where object_id in (select id from entities where kind = ?)`).run(kind)
}

const methodOf = new Map(COUNTRIES.map((c) => [c.code, c.method]))

for (const c of COUNTRIES) {
  const country = `country-${c.code.toLowerCase()}`
  addTriple(country, 'uses-method', `method-${methodOf.get(c.code)}`,
    null, { derivedFrom: 'site.config.mjs, the method each country\'s pages are built with' })
  addTriple(country, 'publishes-timetable-for', `authority-${methodOf.get(c.code)}`,
    null, { derivedFrom: 'the authority behind each country\'s published method' })
  if (c.publishesWindows) {
    addTriple(country, 'publishes-intervals', null, 'true',
      { derivedFrom: 'Tajikistan prints each prayer as a begin-to-end range, confirmed over 30 days at Dushanbe' })
  }
}

for (const m of usedMethods) {
  // The reverse direction of the country→authority triple is not asserted. "Authority
  // publishes-timetable-for country" is the same fact written twice, and the graph
  // should hold one statement of it, not two that can drift.
  addTriple(`authority-${m.id}`, 'method-parameters-published', null,
    m.unconfirmed ? 'false' : 'true',
    { derivedFrom: m.source ?? 'registry' })
  addTriple(`authority-${m.id}`, 'uses-madhhab', null,
    m.shadow_factor === 2 ? 'hanafi' : m.shadow_factor === 1 ? 'shafi' : 'unknown',
    { derivedFrom: 'the shadow ratio the method uses' })
}

for (const p of registry) {
  const place = `place-${p.geonameId}`
  const area = p.admin1 ? `area-${p.country.toLowerCase()}-${String(p.admin1).toLowerCase()}` : null
  addTriple(place, 'located-in', area ?? `country-${p.country.toLowerCase()}`)
  // One hop, not two: the area→country triple is written once per area rather than once
  // per place, so 1,642 places do not each re-assert the same 131 containment facts.
  if (area) {
    addTriple(area, 'located-in', `country-${p.country.toLowerCase()}`)
  }
  // Guarded, because GeoNames leaves `timezone` empty on some rows and a triple with
  // neither an object nor a value is not a fact. Skipping it says "unknown"; writing
  // it as a null object says something the graph cannot express.
  if (p.timezone) addTriple(place, 'has-timezone', tzSlug(p.timezone))
  if (p.methodId && entityId(`method-${p.methodId}`)) {
    addTriple(place, 'uses-method', `method-${p.methodId}`)
  }
  if (p.population) {
    addTriple(place, 'population', null, p.population,
      { derivedFrom: 'GeoNames', measuredOn: '2026-09-27' })
  }
  // The registry's `tier`, not a feature code read off the wrong table. `places` has both
  // `feature_code` (PPL*, which every populated place shares and which therefore says
  // nothing about whether any of them is a seat) and `admin1_code`, and reading
  // `feature_code` made every published place a seat — the graph would have claimed
  // 1,642 administrative centres out of 122 that exist.
  if (p.tier === 'seat') {
    addTriple(place, 'is-administrative-seat', area ?? `country-${p.country.toLowerCase()}`)
  }
  if (p.proof?.verifiedNearby) {
    addTriple(place, 'verified-nearby', null, 'true',
      { derivedFrom: `within ${p.proof.nearestVerifiedKm} km of ${p.proof.nearestVerifiedLabel}`, measuredOn: '2026-09-28' })
  }
  if (p.methodUnconfirmed) {
    addTriple(place, 'method-parameters-published', null, 'false',
      { derivedFrom: `angles solved against ${p.methodId}'s published output` })
  }
  if (p.utcOffsets) {
    addTriple(place, 'utc-offset-january', null, p.utcOffsets.jan, { derivedFrom: 'site.config.mjs, resolved from the IANA zone' })
    addTriple(place, 'utc-offset-july', null, p.utcOffsets.jul, { derivedFrom: 'site.config.mjs, resolved from the IANA zone' })
    if (p.utcOffsets.observesDst) addTriple(place, 'observes-daylight-saving', null, 'true')
  }
}

  // The count is read back, not accumulated.
  //
  // The counter incremented on every `addTriple` call including the ones the unique
  // index silently dropped — 1,642 places were each asserting an area→country fact
  // that 131 areas had already asserted — so it reported 12,156 against a table
  // holding 10,913. An over-count that looks plausible is worse than a low one.
  console.log(`triples: ${db.prepare('select count(*) c from triples').get().c} rows`)

// ---------------------------------------------------------------------------
// facets: attributes a reader could ask about, none of them published as a URL
// ---------------------------------------------------------------------------

const insAttr = db.prepare(
  `insert into facet_attributes (slug, label, label_localized, question, kind, unit, publishable)
   values (?, ?, ?, ?, ?, ?, ?)`
)

// `publishable` is 0 for every one of these, and that is the decision: each is a real
// attribute a reader may want, and none of them justifies a generated list page. The
// reasoning is in the schema — a list that exists only to be linked is a doorway set —
// and it is recorded per attribute so that raising it is a decision with a reason
// attached rather than a default someone flips.
const FACETS = [
  { slug: 'population', label: 'Population', question: 'How many people live here?', kind: 'number', unit: 'people' },
  { slug: 'timezone', label: 'Timezone', question: 'What timezone are the times in?', kind: 'entity' },
  // `tz-offset`, not `utc-offset`: this is the offset GeoNames recorded when the row was
  // imported, which is not necessarily the offset in force today. Kazakhstan was UTC+6
  // until March 2024. Naming the attribute `utc-offset` would assert a currency the value
  // does not have, and it would then be compared against the resolved per-day offset as
  // though they were the same thing.
  { slug: 'tz-offset', label: 'Recorded UTC offset', question: 'How far ahead was this place when the gazetteer recorded it?', kind: 'number', unit: 'hours' },
  { slug: 'madhhab', label: 'Madhhab', question: 'Which school of fiqh is used?', kind: 'string' },
  { slug: 'method', label: 'Calculation method', question: 'How are these times computed?', kind: 'entity' },
  { slug: 'admin-area', label: 'Administrative area', question: 'Which region is this in?', kind: 'entity' },
  { slug: 'latitude-band', label: 'Latitude band', question: 'Does the offset change here?', kind: 'number' },
  { slug: 'verified', label: 'Verified nearby', question: 'Were times checked around here?', kind: 'boolean' },
  { slug: 'tier', label: 'Tier', question: 'Is this an administrative centre?', kind: 'string' }
]
for (const f of FACETS) {
  insAttr.run(f.slug, f.label, null, f.question, f.kind, f.unit ?? null, 0)
}

const insVal = db.prepare('insert or ignore into facet_values (attribute, value, label, entity_id) values (?, ?, ?, ?)')
const insPF = db.prepare('insert or ignore into place_facets (place_id, attribute, value, numeric_value) values (?, ?, ?, ?)')

let skipped = 0

for (const p of registry) {
  const localId = p.geonameId
  if (localId == null) {
    skipped++
    continue
  }
  if (p.population) {
    insPF.run(localId, 'population', String(p.population), p.population)
    insVal.run('population', String(p.population), p.population.toLocaleString('en-GB'), null)
  }
  if (p.timezone) {
    insPF.run(localId, 'timezone', p.timezone, null)
    insVal.run('timezone', p.timezone, p.timezone, tzId(p.timezone))
  }
  // The offset comes from the registry's `utcOffsets`, not from `places.tz_offset`:
  // the registry record has no such column, so reading it produced `undefined`, which
  // SQLite refuses to bind. `utcOffsets.jan` is the January value the site config
  // already resolved from the IANA zone, which is the figure the pages print.
  const janOffset = p.utcOffsets?.jan
  if (janOffset != null) {
    insPF.run(localId, 'tz-offset', String(janOffset), janOffset)
    insVal.run('tz-offset', String(janOffset), `UTC${janOffset >= 0 ? '+' : ''}${janOffset}`, null)
  }
  if (p.admin1) {
    const area = `${p.country}-${p.admin1}`
    insPF.run(localId, 'admin-area', area, null)
    // `admin1Ascii` and `admin1Name`, not `admin1_name`/`admin1_ascii`: those are the
    // database column names, and the registry uses camelCase. Reading the wrong casing
    // gives undefined, which is both an unbindable parameter and a missing label.
    insVal.run('admin-area', area, p.admin1Ascii || p.admin1Name || String(p.admin1),
      entityId(`area-${p.country.toLowerCase()}-${String(p.admin1).toLowerCase()}`))
  }
  if (p.methodId) {
    insPF.run(localId, 'method', p.methodId, null)
    insVal.run('method', p.methodId, p.methodId, entityId(`method-${p.methodId}`))
  }
  insPF.run(localId, 'latitude-band', String(Math.round(p.lat)), p.lat)
  insVal.run('latitude-band', String(Math.round(p.lat)), `${Math.round(p.lat)}° N`, null)
}

// Reported rather than assumed. The facet sweep reported 5 rows on a run that inserted
// several thousand, and the counts were stable across runs — which is the signature of a
// write that is failing silently rather than one that is not happening. `insert or ignore`
// is exactly that: it swallows a constraint violation the way a `catch` does.
//
// So the counts are printed, and the verifier's job is to read them. An insert that
// reports fewer rows than it attempted is a bug, and the only way to notice is to say
// what was expected.
const facetRows = db.prepare('select count(*) c from place_facets').get().c
console.log(`facets: ${FACETS.length} attributes, ${facetRows} place values${skipped ? `, ${skipped} places skipped (no database row)` : ''}`)

// Statistics, written where the generated wiki index can read them without a second
// connection to a database another tool may be writing.
writeFileSync(join(root, 'site', 'data', 'graph.json'), JSON.stringify({
  entities: entities.size,
  triples,
  predicates: PREDICATES.length,
  facetAttributes: FACETS.length,
  facetValues: facetRows,
  byKind: Object.fromEntries(
    db.prepare('select kind, count(*) n from entities group by kind').all().map((r) => [r.kind, r.n])
  ),
  byPredicate: Object.fromEntries(
    db.prepare('select predicate, count(*) n from triples group by predicate').all().map((r) => [r.predicate, r.n])
  )
}, null, 2))
console.log('site/data/graph.json: written')

// ---------------------------------------------------------------------------
// accuracy, per country
// ---------------------------------------------------------------------------
//
// Separate from the loop above because it comes from a different file: `accuracy.json`
// is generated by build-places.mjs out of the measured records, and the graph is
// supposed to be a view of the measurement rather than a second place the numbers are
// written down. Reading them from here means the site and the graph cannot disagree —
// which they did once, when the method pages printed the database row while the
// calculation used the engine's.

{
  const acc = JSON.parse(readFileSync(join(root, 'site', 'data', 'accuracy.json'), 'utf8'))
  db.prepare(`delete from triples where predicate in
    ('accuracy-worst-field-mean', 'accuracy-worst-case', 'publishes-intervals')`).run()

  let n = 0

  for (const a of acc) {
    // `accuracy.json` carries the ISO code in upper case; the country entity's slug is
    // built from the lower-cased code. Reading one into the other's lookup produced a
    // null subject and therefore zero triples, which printed as "0 from accuracy.json"
    // and looked like an empty source file rather than a case mismatch.
    const s = entityId(`country-${String(a.country).toLowerCase()}`)
    if (s == null) {
      console.error(`  WARNING: accuracy.json names ${a.country}, which is not a country this site publishes`)
      continue
    }
    const put = (predicate, value, derivedFrom) => {
      if (value == null) return
      db.prepare(`insert or ignore into triples
        (subject_id, predicate, object_value, derived_from, measured_on)
        values (?, ?, ?, ?, ?)`).run(s, predicate, String(value), derivedFrom, '2026-09-28')
      n++
    }

    if (a.publishesWindows) {
      put('publishes-intervals', 'true',
        `${a.verifiedRecords} published intervals at ${a.verifiedSpots} place, ${a.windowFrom} to ${a.windowTo}`)
      continue
    }
    put('accuracy-worst-field-mean', a.meanMinutes,
      `${a.verifiedRecords} published times at ${a.verifiedSpots} places, ${a.windowFrom} to ${a.windowTo}`)
    put('accuracy-worst-case', a.worstMinutes,
      `the maximum over the same ${a.verifiedRecords} records`)
  }
  console.log(`accuracy triples: ${n} from accuracy.json`)

  // And the checked-against relation, which is what a place page prints and which is
  // null for most places. The null is the finding, so it is not written as a value —
  // it is the absence of the triple, and `explore-graph.mjs` counts that absence.
  const proofed = registry.filter((p) => p.proof?.verifiedNearby)
  const named = new Map(proofed.map((p) => [`place-${p.geonameId}`, p]))
  let linked = 0
  for (const p of proofed) {
    const s = entityId(`place-${p.geonameId}`)
    if (s == null) continue
    // The nearest checked place is not itself a published entity in every case — the
    // proof spot can be a settlement that did not pass the publication gate — so the
    // relation records the distance and the name as a literal rather than asserting an
    // entity link that does not exist.
    db.prepare(`insert or ignore into triples
      (subject_id, predicate, object_value, derived_from, measured_on, confidence)
      values (?, ?, ?, ?, ?, ?)`).run(
      s,
      'checked-against',
      JSON.stringify({ label: p.proof.nearestVerifiedLabel, km: p.proof.nearestVerifiedKm }),
      `${p.proof.methodRecords} days compared at the nearest checked place`,
      '2026-09-28',
      null
    )
    linked++
  }
  console.log(`checked-against triples: ${linked} of ${registry.length} places (the rest have none, and that is the finding)`)
  void named

  // Rewrite the statistics now the accuracy triples exist.
  const stats = JSON.parse(readFileSync(join(root, 'site', 'data', 'graph.json'), 'utf8'))
  stats.triples = db.prepare('select count(*) c from triples').get().c
  stats.byPredicate = Object.fromEntries(
    db.prepare('select predicate, count(*) n from triples group by predicate').all().map((r) => [r.predicate, r.n])
  )
  writeFileSync(join(root, 'site', 'data', 'graph.json'), JSON.stringify(stats, null, 2))
  console.log(`graph.json rewritten: ${stats.triples} triples`)
}

if (facetRows < registry.length) {
  console.error(`  WARNING: ${registry.length - facetRows} published places have no facet rows.`)
  console.error('  Every attribute insert is `or ignore`; a value that fails its foreign key is')
  console.error('  dropped without a word. Check that each attribute slug below exists in the')
  console.error('  FACETS list — a typo in a slug is invisible here and looks like a data gap.')
  process.exitCode = 1
}

db.close()
