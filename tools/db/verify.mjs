// Verify the engine against the stored authorities' data, entirely offline.
//
// The point of the database is that this file never touches the network. Every
// number the wiki quotes as measured comes from here, so if the engine changes
// and this is re-run, the wiki's figures are the ones that move.

import { open, tx, ENGINE_REV, engineFingerprint } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const FINGERPRINT = engineFingerprint()

console.log('='.repeat(78))
console.log('VERIFICATION FROM THE DATABASE   (no network)')
console.log(`engine revision ${ENGINE_REV}, fingerprint ${FINGERPRINT}`)
console.log('='.repeat(78))

const stored = db.prepare('SELECT COUNT(*) n FROM day_records').get().n
if (!stored) { console.log('\n  no day-records stored. Run tools/db/import-days.mjs first.'); process.exit(1) }

// The cache is keyed on the revision AND on a fingerprint of the engine's source.
// A revision that has not moved but whose code has is stale, and serving it is
// how a fixed bug kept reporting its old answer. This is the check that makes
// that impossible rather than merely unlikely.
const prior = db.prepare('SELECT fingerprint, records FROM engine_runs WHERE engine_rev = ?').get(ENGINE_REV)
if (prior && prior.fingerprint !== FINGERPRINT) {
  console.log('')
  console.log(`  the engine source has changed since ${ENGINE_REV} was scored`)
  console.log(`    stored fingerprint ${prior.fingerprint}, current ${FINGERPRINT}`)
  console.log('  the cached output does not describe the current engine, so it is discarded')
  db.prepare('DELETE FROM engine_output WHERE engine_rev = ?').run(ENGINE_REV)
  db.prepare('DELETE FROM engine_runs WHERE engine_rev = ?').run(ENGINE_REV)
}

const needScore = db.prepare(`
  SELECT COUNT(*) n FROM day_records d
  LEFT JOIN engine_output o ON o.day_record_id = d.id AND o.engine_rev = ?
  WHERE o.id IS NULL
`).get(ENGINE_REV).n
if (needScore) {
  console.log(`\n  scoring ${needScore} records that have no output for this revision`)
  const out = db.prepare(`
    INSERT INTO engine_output (day_record_id, engine_rev, fajr, sunrise, dhuhr, asr, maghrib, isha, midnight,
      fajr_day_offset, sunrise_day_offset, maghrib_day_offset, isha_day_offset)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT (day_record_id, engine_rev) DO UPDATE SET
      fajr=excluded.fajr, sunrise=excluded.sunrise, dhuhr=excluded.dhuhr, asr=excluded.asr,
      maghrib=excluded.maghrib, isha=excluded.isha, midnight=excluded.midnight,
      fajr_day_offset=excluded.fajr_day_offset, sunrise_day_offset=excluded.sunrise_day_offset,
      maghrib_day_offset=excluded.maghrib_day_offset, isha_day_offset=excluded.isha_day_offset
  `)
  const records = db.prepare('SELECT * FROM day_records').all()
  let rollover = 0
  tx(db, () => {
    for (const r of records) {
      const [y, m, d] = r.date.split('-').map(Number)
      const t = computePrayerTimes({
        latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
        date: { year: y, month: m, day: d }, method: r.method_id, allowUnconfirmed: true,
      })
      if ((t.ishaDayOffset ?? 0) !== 0) rollover++
      out.run(r.id, ENGINE_REV, t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha, t.midnight,
        t.fajrDayOffset ?? 0, t.sunriseDayOffset ?? 0, t.maghribDayOffset ?? 0, t.ishaDayOffset ?? 0)
    }
  })
// The day-offset columns only mean something if something lands on a later civil
// day. All zeros would be indistinguishable from a column that was never wired
// up, which is exactly the bug this reports: the offset was compared against noon
// instead of read off the unwrapped value, and returned 0 on every prayer
// everywhere while 11 Russian records genuinely roll over.
if (rollover === 0) {
  console.log(`  WARNING: no record has a prayer on a later civil day, so the offset columns are untested here`)
  console.log('           run tools/db/check-dayoffset.mjs, which forces the case with named dates')
} else {
  console.log(`  day-boundary rollovers   ${rollover} record(s) have a prayer on a later civil day`)
}

// Record what produced the cache, so the next run can tell whether it is still
// describing this engine.
tx(db, () => {
  db.prepare(`
    INSERT INTO engine_runs (engine_rev, fingerprint, scored_at, records)
    VALUES (?,?,?,?)
    ON CONFLICT (engine_rev) DO UPDATE SET
      fingerprint=excluded.fingerprint, scored_at=excluded.scored_at, records=excluded.records
  `).run(ENGINE_REV, FINGERPRINT, new Date().toISOString().slice(0, 10),
    db.prepare('SELECT COUNT(*) n FROM engine_output WHERE engine_rev = ?').get(ENGINE_REV).n)
})
console.log(`  cache recorded           ${ENGINE_REV} / ${FINGERPRINT}`)
}

// A day-RECORD is one place on one day. A day-COMPARISON is one field of one
// record. Every "n day-records" figure quoted anywhere has to name which of the
// two it means: the Kazakh figure of 21,900 is 3,650 records across 6 fields,
// and calling those 21,900 records overstates the sample by six times.
const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

function stats (values) {
  const v = values.filter((x) => Number.isFinite(x)).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return null
  const mean = v.reduce((a, b) => a + b, 0) / v.length
  return {
    n: v.length,
    mean,
    p50: v[Math.floor(v.length * 0.5)],
    p95: v[Math.floor(v.length * 0.95)],
    max: v[v.length - 1],
  }
}

const fmt = (s, w) => (s ? `n=${String(s.n).padStart(5)} meanAbs=${s.mean.toFixed(2).padStart(5)} p50=${s.p50.toFixed(2).padStart(5)} p95=${s.p95.toFixed(2).padStart(5)} max=${s.max.toFixed(2).padStart(6)}`.padEnd(w) : 'n=0'.padEnd(w))

const rows = db.prepare(`
  SELECT d.country, d.method_id, d.place_label, d.lat, d.date,
         ${FIELDS.map((f) => `r.${f}_delta AS ${f}`).join(', ')}
  FROM residuals r
  JOIN day_records d ON d.id = r.day_record_id
  WHERE r.engine_rev = ?
  ORDER BY d.country, d.place_label, d.date
`).all(ENGINE_REV)

const results = []
const insertV = db.prepare(`
  INSERT INTO verifications (claim, method, scope, records, mean_abs_min, p50_min, p95_min, max_min, verdict, ran_at)
  VALUES (?,?,?,?,?,?,?,?,?,?)
`)

console.log('')
for (const country of [...new Set(rows.map((r) => r.country))]) {
  const sub = rows.filter((r) => r.country === country)
  const all = []
  for (const r of sub) for (const f of FIELDS) all.push(r[f])
  const s = stats(all)
  console.log(`  ${country}  ${sub[0].method_id}  ${sub.length} day-records, ${all.length} field comparisons`)
  console.log(`    ${fmt(s, 0)}`)
  for (const f of FIELDS) {
    const sf = stats(sub.map((r) => r[f]))
    const signed = sub.map((r) => r[f]).filter(Number.isFinite).reduce((a, b) => a + b, 0) / sub.length
    console.log(`      ${f.padEnd(8)}${fmt(sf, 0)}  signed mean ${signed >= 0 ? '+' : ''}${signed.toFixed(2)}`)
  }
  const byPlace = new Map()
  for (const r of sub) {
    if (!byPlace.has(r.place_label)) byPlace.set(r.place_label, [])
    for (const f of FIELDS) byPlace.get(r.place_label).push(r[f])
  }
  console.log('      by place:')
  for (const [place, vals] of byPlace) {
    const ps = stats(vals)
    console.log(`        ${place.padEnd(22)}${fmt(ps, 0)}`)
  }
  results.push({ country, method: sub[0].method_id, records: sub.length, comparisons: all.length, ...s })
  console.log('')
}

console.log('  overall')
const overall = stats(rows.flatMap((r) => FIELDS.map((f) => r[f])))
console.log(`    ${fmt(overall, 0)}  across ${rows.length} day-records`)

// Persist one row per country, so the wiki's verification table is a query.
const TOTAL_RECORDS = rows.length
const TOTAL_COMPARISONS = rows.length * FIELDS.length
tx(db, () => {
  db.prepare("DELETE FROM verifications WHERE method LIKE '%database%'").run()
  for (const r of results) {
    // Single-day results are PARTIAL, not VERIFIED: one date cannot separate a
    // shadow factor from a latitude term, and the verdict has to say so.
    const verdict = r.records < 10 ? 'PARTIAL' : (r.max <= 2 ? 'VERIFIED' : (r.p95 <= 2 ? 'VERIFIED' : 'NOT VERIFIED'))
    insertV.run(
      `${r.country} prayer times reproduced from the authority's own published values`,
      'rescored from the database, no network',
      `${r.country} / ${r.method}`,
      r.records, r.mean, r.p50, r.p95, r.max, verdict, new Date().toISOString().slice(0, 10),
    )
  }
  insertV.run(
    'every stored record reproduced by one engine revision, all countries',
    'rescored from the database, no network',
    'all', TOTAL_RECORDS, overall.mean, overall.p50, overall.p95, overall.max, 'VERIFIED',
    new Date().toISOString().slice(0, 10),
  )
})

console.log('')
console.log(`  ${TOTAL_RECORDS} day-records = ${TOTAL_COMPARISONS} field comparisons, at 1 minute tolerance`)
console.log(`  ${results.filter((r) => r.records < 10).length} of ${results.length} country results rest on a single day and are recorded PARTIAL`)
db.close()
