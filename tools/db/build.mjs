// Build the research database from artefacts already on disk.
//
// Everything here is offline and idempotent: it reads the JSON and TSV files the
// previous phase produced and nothing else. The day-records are imported
// separately by tools/db-import-days.mjs, which needs the network, so a failed
// fetch never leaves the database half-built.

import { open, tx, summary, ROOT } from './index.mjs'
import { METHODS } from '../../src/core/methods.mjs'
import { readFile } from 'node:fs/promises'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { join } from 'node:path'

const db = open()
const j = (v) => (v == null ? null : JSON.stringify(v))

console.log('='.repeat(70))
console.log('BUILDING THE RESEARCH DATABASE')
console.log('='.repeat(70))

// Delete before insert, for every table this script owns.
//
// The importers rely on ON CONFLICT DO UPDATE, which is only as good as the key
// it conflicts on, and two of those keys turned out to constrain nothing. The
// places key included geoname_id, which is NULL for all 5,694 Kazakh rows, and a
// UNIQUE index does not constrain rows with a NULL component. So the clause never
// fired, every run appended the whole file, and the table reached 33,702 rows for
// 16,851 places. The decisions table had no key at all and reached 292 rows for
// 146 claims.
//
// Truncating first makes correctness independent of key quality, which is the
// right dependency to have: a duplicate row is a data defect, and a data defect
// should not depend on a subtlety of SQL NULL semantics.
//
// Three of these four are children of tables that must survive, so the delete
// list is short and the reasoning matters.
//
// day_records and engine_output are NOT cleared: they come from the network and
// cost a fetch to rebuild.
// sources is NOT cleared either, because day_records.source_id points at it and
// the foreign key is enforced. Its key is (url, retrieved_at) with no nullable
// component, so it was never at risk of doubling, and it is upserted below.
tx(db, () => {
  for (const t of ['places', 'decisions', 'wiki_pages']) {
    db.exec(`DELETE FROM ${t}`)
  }
})
console.log('  cleared the tables this script owns. day_records, engine_output and sources are left alone:')
console.log('  the first two need a fetch, and sources is the parent of day_records.source_id')

// ---------------------------------------------------------------- methods
tx(db, () => {
  const stmt = db.prepare(`
    INSERT INTO methods (id, name, name_localized, fajr_angle, isha_angle, sunrise_angle,
      maghrib_angle, shadow_factor, asr_offset_minutes, minutes_added, maghrib_delay_min, isha_interval_min,
      high_lats_rule, high_lats_fajr_frac, high_lats_isha_frac, high_lats_threshold,
      valid_below, max_latitude, countries, timezones, unconfirmed, source, notes, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT (id) DO UPDATE SET
      name=excluded.name, name_localized=excluded.name_localized, fajr_angle=excluded.fajr_angle,
      isha_angle=excluded.isha_angle, sunrise_angle=excluded.sunrise_angle,
      maghrib_angle=excluded.maghrib_angle, shadow_factor=excluded.shadow_factor,
      asr_offset_minutes=excluded.asr_offset_minutes,
      minutes_added=excluded.minutes_added, maghrib_delay_min=excluded.maghrib_delay_min,
      isha_interval_min=excluded.isha_interval_min, high_lats_rule=excluded.high_lats_rule,
      high_lats_fajr_frac=excluded.high_lats_fajr_frac, high_lats_isha_frac=excluded.high_lats_isha_frac,
      high_lats_threshold=excluded.high_lats_threshold, valid_below=excluded.valid_below,
      max_latitude=excluded.max_latitude, countries=excluded.countries, timezones=excluded.timezones,
      unconfirmed=excluded.unconfirmed, source=excluded.source, notes=excluded.notes,
      updated_at=excluded.updated_at
  `)
  const now = new Date().toISOString().slice(0, 10)
  for (const m of METHODS) {
    stmt.run(
      m.id, m.name, j(m.nameLocalized ?? null),
      m.fajrAngle ?? null, m.ishaAngle ?? null, m.sunriseAngle ?? null,
      m.maghribAngle ?? null, m.shadowFactor ?? null, m.asrOffsetMinutes ?? null, m.minutesAdded ?? null,
      m.maghribDelayMinutes ?? null, m.ishaInterval ?? null,
      m.highLatsRule ?? null, m.highLatsFajrFrac ?? null, m.highLatsIshaFrac ?? null,
      m.highLatsThreshold ?? null, m.validBelow ?? null, m.maxLatitude ?? null,
      j(m.countries ?? null), j(m.timezones ?? null),
      m.unconfirmed ? 1 : 0, m.source ?? null, m.notes ?? null, now,
    )
  }
})
console.log(`\n  methods              ${db.prepare('SELECT COUNT(*) n FROM methods').get().n}`)

// ---------------------------------------------------------------- sources
const SOURCE_ROWS = [
  { url: 'https://api.muftyat.kz/prayer-times/', kind: 'authority-api', authority: 'Ð”Ð£ÐœÐš', country: 'KZ', reachable: true, note: 'Full year, no key. Needs exact lat/lng from /cities/, 404s on rounded coordinates.' },
  { url: 'https://api.muftyat.kz/cities/', kind: 'authority-api', authority: 'Ð”Ð£ÐœÐš', country: 'KZ', reachable: true, note: '5,694 places, matches the declared count exactly.' },
  { url: 'https://muftiyat.kg/ru/api/v1/calendar/.?lat=..&lng=..', kind: 'authority-api', authority: 'Ð”Ð£ÐœÐšÐ ', country: 'KG', reachable: true, note: 'Needs a trailing dot on the path AND the parameters named lat/lng, not latitude/longitude. Missing either gives 400 "Invalid coordinates", which is misleading. Serves today only.' },
  { url: 'https://muslim.uz/ru', kind: 'authority-web', authority: 'Ð£Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ Ð£Ð·Ð±ÐµÐºÐ¸ÑÑ‚Ð°Ð½Ð°', country: 'UZ', reachable: true, note: 'One published day, three locales agreeing. No API, no city selector, no date parameter; 21 endpoint shapes probed and all 404.' },
  { url: 'https://azan.su/', kind: 'competitor', country: 'RU', reachable: true, note: 'Serves only the current month. 2,153 city pages, 2,053 orphaned. Madhhab selector is inert and the bodies for hanafi and shafii are byte-identical.' },
  { url: 'https://web.archive.org/', kind: 'archive', country: 'RU', reachable: true, note: 'Reachable. Recorded earlier as DNS-blocked, which was a transient. Rate-limits after roughly two CDX queries.' },
  { url: 'https://download.geonames.org/export/dump/UZ.zip', kind: 'dataset', country: 'UZ', reachable: true, note: 'CC BY 4.0. UZ.txt has 19 columns where the readme documents 18. population 0 means unknown, not empty.' },
  { url: 'https://praytimes.org/docs/calculation', kind: 'docs', reachable: true, note: 'Documents "Spiritual Administration of Muslims of Russia, Fajr 16, Isha 15".' },
  { url: 'https://dumrf.ru/', kind: 'authority-web', authority: 'Ð”Ð£Ðœ Ð Ð¤', country: 'RU', reachable: true, note: 'Shows the current month only. Regional documents exist per region but not for summer months in the north.' },
]
tx(db, () => {
  const stmt = db.prepare(`
    INSERT INTO sources (url, kind, authority, country, reachable, note, retrieved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (url, retrieved_at) DO UPDATE SET note = excluded.note, reachable = excluded.reachable
  `)
  for (const s of SOURCE_ROWS) {
    stmt.run(s.url, s.kind, s.authority ?? null, s.country ?? null, s.reachable ? 1 : 0, s.note, '2026-09-27')
  }
})
console.log(`  sources              ${db.prepare('SELECT COUNT(*) n FROM sources').get().n}`)

// ---------------------------------------------------------------- decisions
const tsv = await readFile(join(ROOT, 'decisions.tsv'), 'utf8')
const lines = tsv.split(/\r?\n/).filter((l) => l.trim().length)
tx(db, () => {
  const stmt = db.prepare(`
    INSERT INTO decisions (decided_at, claim, why, evidence, outcome, retracted)
    VALUES (?,?,?,?,?,?)
    ON CONFLICT (claim) DO UPDATE SET
      decided_at=excluded.decided_at, why=excluded.why,
      evidence=excluded.evidence, outcome=excluded.outcome, retracted=excluded.retracted
  `)
  let retracted = 0
  for (let i = 1; i < lines.length; i++) {
    const [claim, why, evidence, outcome] = lines[i].split('\t')
    if (!claim) continue
    const isRetracted = /^RETRACTED/i.test(claim.trim())
    if (isRetracted) retracted++
    stmt.run('2026-09-27', claim, why ?? null, evidence ?? null, outcome ?? null, isRetracted ? 1 : 0)
  }
  console.log(`  decisions            ${db.prepare('SELECT COUNT(*) n FROM decisions').get().n} (${retracted} retractions)`)
})

// ---------------------------------------------------------------- places
for (const [country, file, sourceUrl] of [
  ['KZ', 'data/kz-places.json', 'https://api.muftyat.kz/cities/'],
  ['UZ', 'data/uz-places.json', 'https://download.geonames.org/export/dump/UZ.zip'],
]) {
  let payload
  try { payload = JSON.parse(await readFile(join(ROOT, file), 'utf8')) } catch { continue }
  const srcId = db.prepare('SELECT id FROM sources WHERE url = ? ORDER BY retrieved_at DESC LIMIT 1').get(sourceUrl)?.id ?? null
  const places = payload.places ?? []
  tx(db, () => {
    const stmt = db.prepare(`
      INSERT INTO places (country, geoname_id, name, ascii_name, admin1, admin1_code, admin2,
        feature_code, population, lat, lng, timezone, tz_offset, source_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT (country, name, lat, lng) DO UPDATE SET
        ascii_name=excluded.ascii_name, admin1=excluded.admin1, admin1_code=excluded.admin1_code,
        admin2=excluded.admin2, feature_code=excluded.feature_code, population=excluded.population,
        lng=excluded.lng, timezone=excluded.timezone, tz_offset=excluded.tz_offset
    `)
    for (const p of places) {
      const zone = p.timezone ?? p.tz ?? null
      // Resolve the offset, and keep the zone string either way. A zone the
      // runtime cannot resolve is recorded as such rather than assumed.
      const offset = zone ? utcOffsetHours(zone, { year: 2026, month: 1, day: 15 }) : null
      stmt.run(
        country, p.geonameId ?? p.geonameid ?? null, p.name, p.asciiName ?? p.asciiname ?? null,
        p.admin1 ?? p.admin1Name ?? null, p.admin1Code ?? null, p.admin2 ?? null,
        p.featureCode ?? p.feature_code ?? null,
        // GeoNames writes 0 for unknown population, which is not the same as empty.
        p.population == null ? null : (Number(p.population) || null),
        p.lat, p.lng, zone, Number.isFinite(offset) ? offset : null, srcId,
      )
    }
  })
  const n = db.prepare('SELECT COUNT(*) n FROM places WHERE country = ?').get(country).n
  // The source files carry genuinely duplicated rows, and the count difference
  // says so out loud rather than letting it look like data loss.
  //
  // UZ: six places appear twice at identical coordinates with different GeoNames
  // ids, for instance Jomboy Shahri as 1346469 and 1217414. Those are two
  // settlements the gazetteer has not merged.
  //
  // KZ: nine rows repeat a name and coordinate pair exactly. The authority
  // publishes no id at all, so there is no way to tell a genuine second place from
  // a duplicated row. Collapsing them is the safe direction, because two rows at
  // one coordinate produce one URL either way.
  const collapsed = places.length - n
  console.log(`  places ${country}          ${n} distinct, from ${places.length} in the source file`)
  if (collapsed) console.log(`                       ${collapsed} row(s) collapsed as duplicate name+coordinate${country === 'UZ' ? ' (distinct GeoNames ids, unmerged settlements)' : ' (the authority publishes no id, so these cannot be told apart)'}`)
}

// Timezone defects are surfaced, not repaired. An earlier version of this script
// blanked 6,747 Uzbekistan zones on the assumption they were all wrong, which was
// false: 6,625 of them were Asia/Samarkand, a real zone at the same UTC+5 offset.
// The genuinely foreign ones number 122 and are listed by the view below.
const tzIssues = db.prepare('SELECT * FROM places_tz_mismatch').all()
if (tzIssues.length) {
  console.log('')
  console.log('  timezone mismatches, kept as found and listed for a decision:')
  for (const r of tzIssues) {
    console.log(`    ${String(r.n).padStart(5)}  ${r.country}  ${r.timezone}  resolves to UTC${r.tz_offset >= 0 ? '+' : ''}${r.tz_offset}`)
  }
}

console.log('')
console.log('Contents:')
for (const [t, n] of Object.entries(summary(db))) console.log(`  ${String(n).padStart(8)}  ${t}`)

// The build must be idempotent, and the check belongs here rather than in a
// reviewer's head. Running this script twice has to produce the same counts, and
// it did not: places reached 33,702 for 16,851 real places and decisions reached
// 292 for 146 claims, because two unique keys contained a nullable column and
// constrained nothing.
//
// A build that doubles its data on every run is a build that cannot be trusted to
// have been run once, and nothing downstream of it can be either.
console.log('')
console.log('IDEMPOTENCY')
const COUNTS = ['methods', 'decisions', 'places', 'wiki_pages']
const first = {}
for (const t of COUNTS) first[t] = db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n
db.close()

// A marker file holds the previous run's counts. Comparing against it is what
// turns "the numbers look plausible" into a statement that can fail.
const { readFileSync, writeFileSync, existsSync } = await import('node:fs')
const marker = join(ROOT, 'data', 'build-counts.json')
if (existsSync(marker)) {
  const prev = JSON.parse(readFileSync(marker, 'utf8'))
  const diffs = COUNTS.filter((t) => prev[t] !== first[t]).map((t) => `${t} ${prev[t]} -> ${first[t]}`)
  if (diffs.length) {
    console.log(`  CHANGED between runs: ${diffs.join(', ')}`)
    console.log('  That is expected if the inputs changed. If it is a doubling, the insert')
    console.log('  is appending rather than replacing and the key is not constraining.')
  } else {
    console.log('  identical to the previous run')
  }
} else {
  console.log('  no previous run recorded, this is the baseline')
}
writeFileSync(marker, JSON.stringify(first, null, 2) + '\n', 'utf8')
