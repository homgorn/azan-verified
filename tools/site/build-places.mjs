// Build the place registry the website is generated from.
//
// Why this exists at all: the authority APIs produced 16,836 rows and not one
// geonameid, with 1,696 duplicate-name groups inside a single country, so
// nothing in that data can key a URL. GeoNames carries the identity columns
// that are missing -- geonameid, feature code, admin1, timezone -- so it is the
// layer a page URL can be built on, and the authority data stays what it is
// genuinely good for: the calibration and the proof.
//
// Everything a page needs is decided here, once: what is published, what the
// stable URL key is, which method and madhhab apply, how far the place is from
// the nearest spot that was actually checked against a published timetable, and
// the UTC offsets that change twice a year. Downstream, Astro and the page
// templates read this file and make no decisions of their own.
//
// Run: node tools/site/build-places.mjs
// Writes: site/data/places.json, regions.json, methods.json, accuracy.json

import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { METHODS, METHODS_BY_ID } from '../../src/core/methods.mjs'
import { GATE, COUNTRIES, COUNTRY_NATIVE_LOCALE, LOCALE_CODES, NEIGHBOURS } from '../../site.config.mjs'

/**
 * The engine's own registry, read once, for the parameter overlay in readMethods.
 */
const engineMethods = new Map(
  METHODS.map((m) => {
    const { id, name, nameLocalized, fajrAngle, ishaAngle, ishaIntervalMinutes,
      sunriseAngle, maghribAngle, maghribDelayMinutes, shadowFactor, asrOffsetMinutes,
      minutesAdded, minutesAddedByField, latitudeBands, timezones, highLatsRule,
      highLatsThreshold, highLatsFajrFrac, highLatsIshaFrac, validBelow, maxLatitude,
      countries, unconfirmed, source, notes } = m
    return [id, {
      name, nameLocalized, fajrAngle, ishaAngle,
      ishaIntervalMinutes: ishaIntervalMinutes ?? null,
      sunriseAngle: sunriseAngle ?? null,
      maghribAngle: maghribAngle ?? null,
      maghribDelayMinutes: maghribDelayMinutes ?? null,
      shadowFactor,
      asrOffsetMinutes: asrOffsetMinutes ?? null,
      minutesAdded,
      minutesAddedByField: minutesAddedByField ?? null,
      latitudeBands: latitudeBands ?? null,
      timezones: timezones ?? null,
      highLatsRule: highLatsRule ?? null,
      highLatsThreshold: highLatsThreshold ?? null,
      highLatsFajrFrac: highLatsFajrFrac ?? null,
      highLatsIshaFrac: highLatsIshaFrac ?? null,
      validBelow: validBelow ?? null,
      maxLatitude: maxLatitude ?? null,
      countries: countries ?? [],
      unconfirmed: unconfirmed === true,
      source,
      notes: notes ?? null,
      madhhab: shadowFactor === 2 ? 'hanafi' : shadowFactor === 1 ? 'shafi' : null
    }]
  })
)

void METHODS_BY_ID

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const dump = join(root, 'data', 'geonames')
const outDir = join(root, 'site', 'data')

const POPULATED = /^PPL[A-Z]?$/
const EARTH_RADIUS_KM = 6371

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------

/** Great-circle distance in kilometres. */
function haversineKm (lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * ASCII slug from GeoNames' own transliteration.
 *
 * Using `asciiname` rather than transliterating the primary name matters: it is
 * the form GeoNames itself vouches for, so `Qulsary` and `Qūlsary` cannot
 * disagree between the slug and the visible title.
 */
function slugify (value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip combining marks left by NFKD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ---------------------------------------------------------------------------
// input: GeoNames
// ---------------------------------------------------------------------------

async function readAdmin1Names () {
  const map = new Map()
  const file = join(dump, 'admin1CodesASCII.txt')
  if (!existsSync(file)) return map
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line) continue
    const [code, name, asciiName] = line.split('\t')
    if (!code) continue
    map.set(code, { name: name ?? '', ascii: asciiName ?? name ?? '', geonameId: Number(line.split('\t')[3]) || null })
  }
  return map
}

/**
 * Read one country dump.
 *
 * Rows that cannot carry a URL are dropped here rather than filtered later: no
 * geonameid means no canonical key, and no timezone means the page cannot render
 * a correct time, which is the only thing the page is for.
 */
async function readCountry (code) {
  const file = join(dump, `${code}.txt`)
  if (!existsSync(file)) throw new Error(`missing GeoNames dump for ${code}: ${file}`)
  const rows = []
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line) continue
    const f = line.split('\t')
    const feature = f[7] ?? ''
    if (!POPULATED.test(feature)) continue
    if (GATE.excludedFeatures.includes(feature)) continue
    const id = Number(f[0])
    const lat = Number(f[4])
    const lng = Number(f[5])
    const timezone = (f[17] ?? '').trim()
    if (!Number.isFinite(id) || !Number.isFinite(lat) || !Number.isFinite(lng) || !timezone) continue
    rows.push({
      geonameId: id,
      country: code,
      name: (f[1] ?? '').normalize('NFC').trim(),
      ascii: (f[2] ?? '').normalize('NFC').trim(),
      alternates: (f[3] ?? '').split(',').map((s) => s.normalize('NFC').trim()).filter(Boolean),
      lat,
      lng,
      feature,
      admin1: (f[10] ?? '').trim(),
      admin2: (f[11] ?? '').trim(),
      population: Number(f[14] ?? 0) || 0,
      elevation: Number(f[15] ?? 0) || 0,
      dem: Number(f[16] ?? 0) || 0,
      timezone
    })
  }
  return rows
}

/**
 * Apply the publication gate.
 *
 * Population is present on 1.3-2.3% of populated places in these countries, but
 * on every administrative seat: 21/21 in KZ, 81/81 in RU, 13/14 in UZ. So the
 * gate is "big enough, or a seat", and every row that survives can be justified
 * in one sentence.
 */
function passesGate (row) {
  if (GATE.seatFeatures.includes(row.feature)) return true
  return row.population >= GATE.minPopulation
}

/**
 * Collapse rows that are the same place.
 *
 * Dushanbe appears twice in the dump as two PPLC rows with the same population
 * and the same admin1 under two different geonameids, and Moskva appears twice
 * as PPL in two different regions. Comparing names cannot separate them, so
 * identity is decided by distance plus name, and the survivor keeps the row that
 * carries the most information.
 */
function dedupe (rows) {
  const kept = []
  for (const row of rows) {
    let merged = false
    for (const k of kept) {
      if (k.country !== row.country) continue
      if (k.name !== row.name && k.ascii !== row.ascii) continue
      if (haversineKm(k.lat, k.lng, row.lat, row.lng) > GATE.dedupeKm) continue
      // Same place. Keep whichever row carries more information, and remember
      // the id we dropped so nothing silently disappears from the audit trail.
      const better =
        row.population > k.population ||
        (row.population === k.population && GATE.seatFeatures.includes(row.feature) && !GATE.seatFeatures.includes(k.feature))
      if (better) {
        row.mergedIds = [...(k.mergedIds ?? [k.geonameId]), ...(k.mergedIds ? [] : [k.geonameId])]
        kept[kept.indexOf(k)] = row
      } else {
        k.mergedIds = [...(k.mergedIds ?? []), row.geonameId]
      }
      merged = true
      break
    }
    if (!merged) kept.push(row)
  }
  return kept
}

// ---------------------------------------------------------------------------
// input: the research database, for method and proof
// ---------------------------------------------------------------------------

function openResearch () {
  const file = join(root, 'data', 'research.db')
  if (!existsSync(file)) return null
  return new DatabaseSync(file, { readOnly: true })
}

/**
 * cp1252 positions 0x80-0x9F, the only ones where a byte maps outside Latin-1.
 *
 * Present here rather than imported from fix-mojibake.mjs so that the data build has no
 * dependency on a repair script: this is a read-time correction, not a migration.
 */
const CP1252_HIGH = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
  [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
  [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
  [0x017E, 0x9E], [0x0178, 0x9F]
])

/**
 * Recover Cyrillic stored as UTF-8 bytes and later read as cp1252.
 *
 * The method registry's Russian and Kazakh names reach the database as
 * `Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ`, and from there into every artefact — the HTML footer of all
 * 17,121 pages included. It is not a console artefact: the codepoints really are
 * U+00D0, U+201D, U+00D1 in the built file.
 *
 * The damage direction is unambiguous. `Д` is U+0414, which is D0 94 in UTF-8; read
 * those two bytes as cp1252 and they become U+00D0 and U+201D, the second because 0x94
 * in cp1252 is a typographic quote. So the string is intact and the repair is: map each
 * codepoint back to the byte it came from, then read those bytes as UTF-8.
 *
 * Corrected on read rather than by rewriting the database, because the database is the
 * evidence. A migration that silently repairs 16 name fields changes the record instead
 * of explaining it, and the mapping is exact, so both routes give the same output at
 * different costs.
 *
 * The round-trip guard is what makes this safe to run on every read: a string that does
 * not come back as clean UTF-8 is returned untouched, so applying this to a field that
 * merely looks odd cannot corrupt it.
 */
function unmojibake (s) {
  if (typeof s !== 'string') return s
  // A healthy Cyrillic string has no Latin-1 supplement characters. Their presence
  // beside zero Cyrillic codepoints is the fingerprint; their absence proves nothing,
  // so the round trip below is the real test.
  let suspicious = 0
  let cyrillic = 0
  for (const ch of s) {
    const n = ch.codePointAt(0)
    if (n >= 0x0400 && n <= 0x04FF) cyrillic++
    else if (n >= 0x00C0 && n <= 0x00FF) suspicious++
    else if (n >= 0x2010 && n <= 0x2027) suspicious++
  }
  if (suspicious === 0 || cyrillic > 0) return s

  const bytes = [...s].map((ch) => {
    const n = ch.codePointAt(0)
    return CP1252_HIGH.get(n) ?? (n < 256 ? n : 0x3F)
  })
  const out = Buffer.from(bytes).toString('utf8')
  return out.includes('\uFFFD') ? s : out
}

function readMethods (db) {
  const out = new Map()
  if (!db) return out

  // The engine is the source of truth for the parameters, not the database.
  //
  // The `methods` table records what was fitted at the time, which after the Kazakh
  // re-fit is the previous revision: fajr 15.7, isha 14.33, a single 4.4-minute
  // offset and a threshold of −21.56, against the engine's current 15 / 15.05,
  // per-field 3-or-5 by latitude band and −20.5. Publishing the database row would
  // put a method page on the site describing parameters the site does not use,
  // which is the one thing a page about the calculation must not do.
  //
  // The superseded values are kept alongside, so a reader who has seen them can see
  // what changed and when.
  for (const r of db.prepare('select * from methods').all()) {
    const fromDb = {
      id: r.id,
      name: unmojibake(r.name),
      nameLocalized: r.name_localized
        ? Object.fromEntries(
            Object.entries(JSON.parse(r.name_localized)).map(([k, v]) => [k, unmojibake(v)])
          )
        : null,
      fajrAngle: r.fajr_angle,
      ishaAngle: r.isha_angle,
      ishaIntervalMinutes: r.isha_interval_min,
      sunriseAngle: r.sunrise_angle,
      maghribAngle: r.maghrib_angle,
      maghribDelayMinutes: r.maghrib_delay_min,
      shadowFactor: r.shadow_factor,
      asrOffsetMinutes: r.asr_offset_minutes,
      minutesAdded: r.minutes_added,
      highLatsRule: r.high_lats_rule,
      highLatsThreshold: r.high_lats_threshold,
      highLatsFajrFrac: r.high_lats_fajr_frac,
      highLatsIshaFrac: r.high_lats_isha_frac,
      validBelow: r.valid_below,
      maxLatitude: r.max_latitude,
      countries: r.countries ? JSON.parse(r.countries) : [],
      unconfirmed: r.unconfirmed === 1,
      source: r.source,
      notes: r.notes,
      madhhab: r.shadow_factor === 2 ? 'hanafi' : r.shadow_factor === 1 ? 'shafi' : null
    }
    // Applied after the merge, not before it. The engine's registry carries the same
    // damaged strings — it was written from the same source — so repairing only the
    // database read left the overlay to put them back, which is what happened on the
    // first attempt: fifteen methods still came out as `Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ` after a
    // repair that had demonstrably worked on the same values one layer earlier.
    const merged = { ...fromDb, ...(engineMethods.get(r.id) ?? {}) }
    merged.name = unmojibake(merged.name)
    if (merged.nameLocalized) {
      merged.nameLocalized = Object.fromEntries(
        Object.entries(merged.nameLocalized).map(([k, v]) => [k, unmojibake(v)])
      )
    }
    out.set(r.id, { ...merged, supersededParameters: fromDb })
  }

  // A method the engine has but the database does not still belongs on a method
  // page; without this a country whose row was never written would publish an empty
  // page rather than the one that explains it.
  for (const m of METHODS) {
    if (!out.has(m.id)) out.set(m.id, { ...m, supersededParameters: null })
  }
  return out
}

/**
 * The distinct coordinates that were actually compared against a published
 * timetable, with the residual statistics measured there.
 *
 * This is the honest scale of the proof layer and it is much smaller than the
 * record count: 5,596 records across 20 distinct spots. Every page that claims
 * accuracy has to inherit that denominator, not the record count.
 */
/**
 * Spots that were actually compared against a published timetable, with the
 * residual statistics measured there.
 *
 * Two evidence sources, and they are not interchangeable:
 *
 *   authority  rows in day_records, which came from an authority's own API.
 *              Covers KZ, KG, TJ and one day of UZ.
 *   live       the captured azan.su fixture, which is a live read of a reference
 *              site rather than an authority, and is what Russia is scored on.
 *
 * The archived RU rows in day_records are deliberately NOT used, and the reason
 * is measured rather than assumed. They are internally consistent: their Dhuhr
 * matches the engine to 0.26 minutes and their stored month is the best of all
 * twelve by a wide margin, so nothing about them is corrupt. What they show is
 * the reference site publishing Maghrib 8.5 to 16.3 minutes after true sunset at
 * those latitudes in April and June, against 5.7 to 6.6 minutes in the live
 * September capture of the same three cities. A competitor's output from a
 * different period with a documented provenance problem cannot be the thing this
 * site measures itself against, so it is kept in the database for the record and
 * excluded from the claim.
 */
const PRAYER_FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
// Only these five carry an `_end` column. Sunrise is a single time everywhere,
// so asking for `sunrise_end` is a schema error rather than a null.
const WINDOWED_FIELDS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

function readVerifiedSpots (db) {
  if (!db) return []
  const spots = new Map()

  // Aggregation happens here rather than in SQL because SQLite's multi-argument
  // max() returns NULL if any argument is NULL, and Tajikistan publishes no
  // sunrise at all. In SQL that silently emptied every Tajik row; in JS the
  // missing field is simply absent from the worst-case computation, which is
  // what "the worst of the fields this authority publishes" means.
  const rows = db
    .prepare(
      `select d.country, d.method_id, d.lat, d.lng, d.place_label, d.date,
              r.fajr_delta, r.sunrise_delta, r.dhuhr_delta, r.asr_delta, r.maghrib_delta, r.isha_delta,
              d.fajr as fajr_win, d.fajr_end as fajr_end,
              d.dhuhr as dhuhr_win, d.dhuhr_end as dhuhr_end,
              d.asr as asr_win, d.asr_end as asr_end,
              d.maghrib as maghrib_win, d.maghrib_end as maghrib_end,
              d.isha as isha_win, d.isha_end as isha_end,
              o.fajr as e_fajr, o.dhuhr as e_dhuhr, o.asr as e_asr, o.maghrib as e_maghrib, o.isha as e_isha
         from residuals r
         join day_records d on d.id = r.day_record_id
         join engine_output o on o.day_record_id = d.id and o.engine_rev = r.engine_rev
        where d.country <> 'RU'`
    )
    .all()

  const acc = new Map()
  for (const r of rows) {
    const key = `${r.country}:${r.method_id}:${r.lat},${r.lng}`
    if (!acc.has(key)) {
      acc.set(key, {
        country: r.country,
        methodId: r.method_id,
        label: r.place_label,
        lat: r.lat,
        lng: r.lng,
        days: 0,
        worstPerDay: [],
        windowedChecks: 0,
        windowedInside: 0,
        windowedGaps: [],
        firstDate: r.date,
        lastDate: r.date,
        source: 'authority'
      })
    }
    const a = acc.get(key)
    if (r.date < a.firstDate) a.firstDate = r.date
    if (r.date > a.lastDate) a.lastDate = r.date

    const errs = PRAYER_FIELDS.map((f) => r[`${f}_delta`]).filter((v) => Number.isFinite(v)).map(Math.abs)
    if (errs.length) {
      a.days++
      a.worstPerDay.push(Math.max(...errs))
    }

    // Window-aware check. Where the authority publishes a begin-to-end range, the
    // engine's point estimate only has to land inside it, and a comparison
    // against the window's start would score a correct engine as twenty minutes
    // wrong. A window whose end precedes its start crosses midnight, which Isha
    // at Dushanbe does on every single day of the month.
    //
    // A field with no `_end` value is not a window of zero width, it is a single
    // time, and treating it as an empty range would score every such field as a
    // miss. That distinction is the whole reason this loop skips them.
    for (const f of WINDOWED_FIELDS) {
      const start = r[`${f}_win`]
      const end = r[`${f}_end`]
      const engine = r[`e_${f}`]
      if (start == null || end == null || !Number.isFinite(engine)) continue
      const hi = end < start ? end + 24 : end
      const unwrapped = engine < start - 12 ? engine + 24 : engine
      a.windowedChecks++
      if (unwrapped >= start - 1e-9 && unwrapped <= hi + 1e-9) a.windowedInside++
      else {
        const gap = unwrapped < start ? (start - unwrapped) * 60 : (unwrapped - hi) * 60
        a.windowedGaps.push(gap)
      }
    }
  }

  for (const [key, a] of acc) {
    if (!a.days && !a.windowedChecks) continue
    const mean = (arr) => (arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null)
    spots.set(key, {
      country: a.country,
      methodId: a.methodId,
      label: a.label,
      lat: a.lat,
      lng: a.lng,
      records: a.days || a.windowedChecks,
      firstDate: a.firstDate,
      lastDate: a.lastDate,
      meanMinutes: mean(a.worstPerDay),
      worstMinutes: a.worstPerDay.length ? Math.max(...a.worstPerDay) : null,
      publishesWindows: a.windowedChecks > 0,
      windowChecks: a.windowedChecks || null,
      windowInside: a.windowedChecks ? a.windowedInside : null,
      windowInsideShare: a.windowedChecks ? a.windowedInside / a.windowedChecks : null,
      windowGapMeanMinutes: mean(a.windowedGaps),
      windowGapMaxMinutes: a.windowedGaps.length ? Math.max(...a.windowedGaps) : null,
      source: a.source
    })
  }
  for (const s of readBaselineSpots()) spots.set(`${s.country}:${s.methodId}:${s.lat},${s.lng}`, s)
  return [...spots.values()]
}

/**
 * Russia's evidence, taken from the live capture rather than the archive.
 *
 * The engine is scored here through its public entry point, the same way a page
 * would call it, against the strings the site published. That is deliberate: it
 * makes this the same kind of check as the one that already passes for the
 * thirteen ordinary-latitude cities, rather than a second scoring path that
 * could drift away from what the site actually renders.
 */
function readBaselineSpots () {
  const file = join(root, 'baseline', 'azan-su-baseline.json')
  if (!existsSync(file)) return []
  const baseline = JSON.parse(readFileSync(file, 'utf8'))
  const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  const out = []
  for (const city of Object.values(baseline.cities)) {
    const lat = Number(city.coords?.lat)
    const lng = Number(city.coords?.lng)
    const zone = city.coords?.timezone
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !zone || !city.days?.length) continue
    const methodId = city.defaultMethod || 'rf'
    const worsts = []
    for (const day of city.days) {
      const [y, m, d] = day.date.split('-').map(Number)
      const t = computePrayerTimes({
        latitude: lat,
        longitude: lng,
        utcOffset: utcOffsetHours(zone, { year: y, month: m, day: d }),
        date: { year: y, month: m, day: d },
        method: methodId,
        allowUnconfirmed: true
      })
      let worst = 0
      for (const f of FIELDS) {
        const hhmm = day[f]
        if (!hhmm) continue
        const [h, min] = hhmm.split(':').map(Number)
        if (!Number.isFinite(h) || !Number.isFinite(min) || !Number.isFinite(t[f])) continue
        let e = Math.abs(t[f] - (h + min / 60)) * 60
        if (e > 720) e = 1440 - e
        if (e > worst) worst = e
      }
      worsts.push(worst)
    }
    if (!worsts.length) continue
    out.push({
      country: 'RU',
      methodId,
      label: city.slug,
      lat,
      lng,
      records: worsts.length,
      firstDate: city.days[0].date,
      lastDate: city.days[city.days.length - 1].date,
      meanMinutes: worsts.reduce((a, b) => a + b, 0) / worsts.length,
      worstMinutes: Math.max(...worsts),
      source: 'live'
    })
  }
  return out
}

function readCalibrations (db) {
  if (!db) return []
  return db
    .prepare(
      `select method_id, scope, parameters, record_count, mean_abs_min, p50_min, p95_min,
              max_min, tolerance_min, provenance, measured_at
         from calibrations where is_current = 1`
    )
    .all()
    .map((r) => ({
      methodId: r.method_id,
      scope: r.scope,
      parameters: r.parameters ? JSON.parse(r.parameters) : null,
      recordCount: r.record_count,
      meanMinutes: r.mean_abs_min,
      p50Minutes: r.p50_min,
      p95Minutes: r.p95_min,
      maxMinutes: r.max_min,
      toleranceMinutes: r.tolerance_min,
      provenance: r.provenance,
      measuredAt: r.measured_at
    }))
}

function readVerifications (db) {
  if (!db) return []
  return db
    .prepare(
      `select claim, method, scope, records, mean_abs_min, p50_min, p95_min, max_min, verdict, ran_at
         from verifications order by ran_at`
    )
    .all()
    .map((r) => ({
      claim: r.claim,
      method: r.method,
      scope: r.scope,
      records: r.records,
      meanMinutes: r.mean_abs_min,
      p50Minutes: r.p50_min,
      p95Minutes: r.p95_min,
      maxMinutes: r.max_min,
      verdict: r.verdict,
      ranAt: r.ran_at
    }))
}

// ---------------------------------------------------------------------------
// names per locale
// ---------------------------------------------------------------------------

/**
 * Pick a place's name for a locale.
 *
 * The language-tagged alternate-name table is authoritative when it is present.
 * Without it the primary name is used for a country's own locale and the ASCII
 * form for everything else, and the caller is told which happened, because
 * guessing a Kazakh city name into Arabic script and presenting it as a place
 * name is exactly the kind of unverifiable claim this site argues against.
 */
function namesForLocale (row, locale, altIndex) {
  const nativeLocale = COUNTRY_NATIVE_LOCALE[row.country]
  if (altIndex) {
    const tagged = altIndex.get(row.geonameId)?.[locale]
    if (tagged?.name) return { name: tagged.name, source: 'alternate-names' }
  }
  if (locale === nativeLocale) return { name: row.name, source: 'geonames-primary' }
  if (/^[\x00-\x7F]+$/.test(row.ascii)) return { name: row.ascii, source: 'geonames-ascii' }
  const latin = row.alternates.find((a) => /^[\x00-\x7F]+$/.test(a))
  return { name: latin ?? row.ascii ?? row.name, source: latin ? 'geonames-alternate-latin' : 'geonames-primary' }
}

/** Load the optional language-tagged alternate names index. */
function loadAltIndex () {
  const file = join(dump, '..', '..', 'site', 'data', 'altnames.json')
  if (!existsSync(file)) return null
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    return new Map(Object.entries(raw).map(([k, v]) => [Number(k), v]))
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// build
// ---------------------------------------------------------------------------

const admin1Names = await readAdmin1Names()
const db = openResearch()
const methods = readMethods(db)
const spots = readVerifiedSpots(db)
const calibrations = readCalibrations(db)
const verifications = readVerifications(db)
const altIndex = loadAltIndex()

const methodByCountry = new Map(COUNTRIES.map((c) => [c.code, methods.get(c.method)]))

const perCountry = {}
for (const c of COUNTRIES) {
  const raw = await readCountry(c.code)
  const gated = raw.filter(passesGate)
  const unique = dedupe(gated)
  perCountry[c.code] = { raw: raw.length, gated: gated.length, unique: unique.length, rows: unique }
  process.stderr.write(
    `${c.code}: ${raw.length} populated -> ${gated.length} pass the gate -> ${unique.length} after dedupe\n`
  )
}

// Slugs are resolved per country, because the URL carries the country segment and
// two cities of the same name in different countries are different pages.
const places = []
for (const c of COUNTRIES) {
  const rows = perCountry[c.code].rows
  const method = methodByCountry.get(c.code)

  for (const r of rows) {
    const base = slugify(r.ascii || r.name) || `p${r.geonameId}`
    r.slug = base
  }
  // Collide by base slug within the country.
  const groups = new Map()
  for (const r of rows) groups.set(r.slug, [...(groups.get(r.slug) ?? []), r])

  for (const [base, group] of groups) {
    if (group.length === 1) continue
    // Second attempt: add the region. Alekseyevka exists in many regions of
    // Russia, and the region is the only thing that tells two of them apart.
    const byRegion = new Map()
    for (const r of group) {
      const key = `${base}-${slugify(r.admin1 || 'na')}`
      byRegion.set(key, [...(byRegion.get(key) ?? []), r])
    }
    for (const [key, sameRegion] of byRegion) {
      if (sameRegion.length === 1) {
        sameRegion[0].slug = key
        continue
      }
      // Still ambiguous inside one region: fall back to the id, which is the
      // only key that is guaranteed unique and never changes.
      for (const r of sameRegion) r.slug = `${key}-${r.geonameId}`
    }
  }

  for (const r of rows) {
    const region = admin1Names.get(`${r.country}.${r.admin1}`)
    const nativeLocale = COUNTRY_NATIVE_LOCALE[r.country]

    const names = {}
    const nameSources = {}
    for (const locale of LOCALE_CODES) {
      const picked = namesForLocale(r, locale, altIndex)
      names[locale] = picked.name
      nameSources[locale] = picked.source
    }

    // The proof, inherited from the nearest spot that was actually checked. A
    // page may only claim what was measured, so the distance is carried with the
    // claim rather than rounded away.
    let nearest = null
    let nearestKm = Infinity
    for (const s of spots) {
      if (s.country !== r.country) continue
      const km = haversineKm(r.lat, r.lng, s.lat, s.lng)
      if (km < nearestKm) {
        nearestKm = km
        nearest = s
      }
    }
    const verifiedNearby = nearest != null && nearestKm <= 25

    const janOffset = utcOffsetHours(r.timezone, { year: 2026, month: 1, day: 15 })
    const julOffset = utcOffsetHours(r.timezone, { year: 2026, month: 7, day: 15 })

    const isSection = GATE.sectionFeatures.includes(r.feature)

    places.push({
      geonameId: r.geonameId,
      mergedGeonameIds: r.mergedIds ?? [],
      slug: r.slug,
      country: r.country,
      countrySlug: c.slug,
      admin1: r.admin1 || null,
      admin1Name: region?.name ?? null,
      admin1Ascii: region?.ascii ?? null,
      admin1GeonameId: region?.geonameId ?? null,
      admin2: r.admin2 || null,
      featureCode: r.feature,
      tier: isSection ? 'section' : GATE.seatFeatures.includes(r.feature) ? 'seat' : 'settlement',
      names,
      nameSources,
      nativeName: r.name,
      latinName: r.ascii || null,
      lat: round6(r.lat),
      lng: round6(r.lng),
      population: r.population,
      elevation: r.elevation || null,
      dem: r.dem || null,
      timezone: r.timezone,
      utcOffsets: {
        jan: round2(janOffset),
        jul: round2(julOffset),
        observesDst: janOffset !== julOffset
      },
      methodId: c.method,
      methodUnconfirmed: method?.unconfirmed ?? null,
      madhhab: method?.madhhab ?? null,
      proof: {
        verifiedNearby,
        nearestVerifiedKm: Number.isFinite(nearestKm) ? round1(nearestKm) : null,
        nearestVerifiedLabel: verifiedNearby ? nearest.label : null,
        methodRecords: verifiedNearby ? nearest.records : null,
        methodFirstDate: verifiedNearby ? nearest.firstDate : null,
        methodLastDate: verifiedNearby ? nearest.lastDate : null,
        methodMeanMinutes: verifiedNearby ? round2(nearest.meanMinutes) : null,
        methodWorstMinutes: verifiedNearby ? round2(nearest.worstMinutes) : null
      }
    })
  }
}

function round6 (n) { return Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : null }
function round2 (n) { return Number.isFinite(n) ? Math.round(n * 100) / 100 : null }
function round1 (n) { return Number.isFinite(n) ? Math.round(n * 10) / 10 : null }

// Sort by population descending so the largest places come first in any listing,
// with the id as the tiebreak so the order is total and reproducible.
places.sort((a, b) => (b.population - a.population) || (a.geonameId - b.geonameId))

// ---------------------------------------------------------------------------
// regions
// ---------------------------------------------------------------------------

const regionMap = new Map()
for (const p of places) {
  if (!p.admin1) continue
  const key = `${p.country}.${p.admin1}`
  if (!regionMap.has(key)) {
    regionMap.set(key, {
      country: p.country,
      code: p.admin1,
      name: p.admin1Name,
      ascii: p.admin1Ascii,
      geonameId: p.admin1GeonameId,
      places: 0,
      population: 0,
      topPlace: null
    })
  }
  const r = regionMap.get(key)
  r.places++
  r.population += p.population
  if (!r.topPlace || p.population > r.topPlace.population) r.topPlace = { slug: p.slug, name: p.names[COUNTRY_NATIVE_LOCALE[p.country]] }
}
const regions = [...regionMap.values()].sort(
  (a, b) => (b.population - a.population) || a.country.localeCompare(b.country) || a.code.localeCompare(b.code)
)
for (const r of regions) r.population = round0(r.population)

function round0 (n) { return Number.isFinite(n) ? Math.round(n) : null }

// ---------------------------------------------------------------------------
// neighbours and region slugs
// ---------------------------------------------------------------------------

/**
 * The nearest other published places, by real distance.
 *
 * This is the one internal-linking module the measurement supports. The reference
 * site reaches 2,053 of its 2,153 city pages with no internal link at all, and the
 * fix that provably moves weight is a real `<a href>` in the primary HTML.
 * Geographic proximity is the only list where a reader has an actual reason to
 * click, so it carries meaning and cannot read as a doorway construction.
 *
 * Deliberately NOT built as separate pages: "cities with the same time offset" and
 * "similar prayer times" are lists that exist only to distribute links, which is
 * the definition of a doorway set. They stay inside the city page as a module, or
 * they do not exist.
 *
 * Distinct regions are required within a city so that a dense area does not return
 * twelve villages in the same district.
 */
function buildNeighbours (allPlaces) {
  const index = new Map()
  for (const p of allPlaces) {
    const band = `${Math.floor(p.lat / 2)}:${Math.floor(p.lng / 2)}`
    if (!index.has(band)) index.set(band, [])
    index.get(band).push(p)
  }
  const neighbours = {}
  for (const p of allPlaces) {
    const near = []
    for (let dLat = -1; dLat <= 1; dLat++) {
      for (let dLng = -1; dLng <= 1; dLng++) {
        const key = `${Math.floor(p.lat / 2) + dLat}:${Math.floor(p.lng / 2) + dLng}`
        for (const q of index.get(key) ?? []) {
          if (q.geonameId === p.geonameId) continue
          near.push({ q, km: haversineKm(p.lat, p.lng, q.lat, q.lng) })
        }
      }
    }
    near.sort((a, b) => a.km - b.km)
    const picked = []
    const seenRegions = new Set([p.admin1])
    for (const { q, km } of near) {
      if (NEIGHBOURS.requireDistinctRegion && picked.length >= 5 && seenRegions.has(q.admin1)) continue
      picked.push({ geonameId: q.geonameId, km: round1(km) })
      seenRegions.add(q.admin1)
      if (picked.length >= NEIGHBOURS.count) break
    }
    // If requiring a distinct region left the list short, fill it with the closest
    // remaining places rather than publishing four neighbours where twelve were
    // available. A short honest list beats a padded one.
    if (picked.length < NEIGHBOURS.count) {
      for (const { q, km } of near) {
        if (picked.length >= NEIGHBOURS.count) break
        if (picked.some((x) => x.geonameId === q.geonameId)) continue
        if (km > NEIGHBOURS.maxKm) break
        picked.push({ geonameId: q.geonameId, km: round1(km) })
      }
    }
    // Sorted by distance for display, after the distinct-region selection has done its
    // work. Selecting across regions and reading as a distance list are two different
    // orders, and the page shows only the second one — so it read as 12, 13, 27, 45,
    // 57, 106, 180, 216, 228, 69, 115, 124 km, which looks like a bug and is one.
    picked.sort((a, b) => a.km - b.km)
    neighbours[p.geonameId] = picked
  }
  return neighbours
}

const neighbours = buildNeighbours(places)

// A region needs a URL too, so it gets a slug derived from its own name with the
// admin1 code as the tiebreak, the same escalation used for cities.
//
// A region with no name is not a region. GeoNames records `admin1 = "00"` as "not
// known", and three Kazakh settlements carry it with no accompanying name. Left
// alone that produced an address at /kz/00/ whose only content was a heading that
// could not be written, reachable from nowhere and useful to no one. Those places
// are real and stay published; they simply have no region, and the country hub says
// so in a section of its own rather than inventing a division for them.
const namelessRegions = new Set(
  regions.filter((r) => !r.ascii && !r.name).map((r) => `${r.country}.${r.code}`)
)

const regionSlugById = new Map()
{
  const used = new Map()
  for (const p of places) {
    if (!p.admin1) continue
    const id = `${p.country}.${p.admin1}`
    if (namelessRegions.has(id)) continue
    if (regionSlugById.has(id)) continue
    const base = slugify(p.admin1Ascii || p.admin1Name || p.admin1) || `r${p.admin1}`
    const key = `${p.countrySlug}/${base}`
    const n = (used.get(key) ?? 0) + 1
    used.set(key, n)
    regionSlugById.set(id, n > 1 ? `${base}-${p.admin1}` : base)
  }
}
for (const p of places) {
  const id = p.admin1 ? `${p.country}.${p.admin1}` : null
  p.regionSlug = id ? regionSlugById.get(id) ?? null : null
}
// Regions carry the same slug the city pages use to reach them, otherwise the hub
// and the city would disagree about one address.
for (const r of regions) {
  const id = r.admin1 ? `${r.country}.${r.admin1}` : null
  r.slug = id ? regionSlugById.get(id) ?? null : (slugify(r.ascii || r.name || r.code) || `r${r.code}`)
}
// The nameless ones come out of the region list entirely rather than staying in it
// with a slug derived from a code that means "not known". The test is on the name
// rather than on the slug, because the slug is computed from the code in exactly the
// case where no name exists, so it would always look well-formed.
{
  const keep = regions.filter((r) => (r.ascii || r.name) && r.slug)
  regions.length = 0
  regions.push(...keep)
}

// ---------------------------------------------------------------------------
// accuracy, per country, stated as what was measured
// ---------------------------------------------------------------------------

const accuracy = COUNTRIES.map((c) => {
  const countrySpots = spots.filter((s) => s.country === c.code)
  const countryPlaces = places.filter((p) => p.country === c.code)
  const method = methodByCountry.get(c.code)
  const cal = calibrations.filter((x) => x.methodId === c.method)
  const records = countrySpots.reduce((a, s) => a + s.records, 0)
  const verifiedPlaces = countryPlaces.filter((p) => p.proof.verifiedNearby).length
  const pointSpots = countrySpots.filter((s) => !s.publishesWindows)
  const windowed = countrySpots.filter((s) => s.publishesWindows)
  const means = pointSpots.map((s) => s.meanMinutes).filter((v) => Number.isFinite(v))
  const worsts = pointSpots.map((s) => s.worstMinutes).filter((v) => Number.isFinite(v))
  const winChecks = windowed.reduce((a, s) => a + (s.windowChecks ?? 0), 0)
  const winInside = windowed.reduce((a, s) => a + (s.windowInside ?? 0), 0)
  const winGaps = windowed.map((s) => s.windowGapMeanMinutes).filter((v) => Number.isFinite(v))
  return {
    country: c.code,
    countrySlug: c.slug,
    methodId: c.method,
    methodName: method?.name ?? null,
    madhhab: method?.madhhab ?? null,
    methodUnconfirmed: method?.unconfirmed ?? null,
    evidence: winChecks && !pointSpots.length ? 'windows' : means.length ? 'single-times' : null,
    publishesWindows: winChecks > 0 && !pointSpots.length,
    evidenceSources: [...new Set(countrySpots.map((s) => s.source))],
    verifiedSpots: countrySpots.length,
    verifiedRecords: records,
    verifiedPlaces,
    publishedPlaces: countryPlaces.length,
    coverageShare: countryPlaces.length ? round3(verifiedPlaces / countryPlaces.length) : 0,
    windowFrom: countrySpots.map((s) => s.firstDate).sort()[0] ?? null,
    windowTo: countrySpots.map((s) => s.lastDate).sort().pop() ?? null,
    // For an authority that publishes single times this is the mean, over days,
    // of the worst of the six fields. For one that publishes windows it stays
    // null and the window numbers below carry the claim, because scoring a point
    // estimate against the start of a range would be measuring something the
    // authority never published.
    meanMinutes: means.length ? round2(means.reduce((a, b) => a + b, 0) / means.length) : null,
    worstMinutes: worsts.length ? round2(Math.max(...worsts)) : null,
    windowChecks: winChecks ? winChecks : null,
    windowInside: winChecks ? winInside : null,
    windowInsideShare: winChecks ? round3(winInside / winChecks) : null,
    windowGapMeanMinutes: winGaps.length ? round2(winGaps.reduce((a, b) => a + b, 0) / winGaps.length) : null,
    calibrations: cal,
    spots: countrySpots.map((s) => ({
      label: s.label,
      lat: round6(s.lat),
      lng: round6(s.lng),
      source: s.source,
      records: s.records,
      publishesWindows: !!s.publishesWindows,
      meanMinutes: round2(s.meanMinutes),
      worstMinutes: round2(s.worstMinutes),
      windowChecks: s.windowChecks ?? null,
      windowInside: s.windowInside ?? null,
      windowGapMeanMinutes: round2(s.windowGapMeanMinutes),
      windowGapMaxMinutes: round2(s.windowGapMaxMinutes)
    }))
  }
})

function round3 (n) { return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null }

// ---------------------------------------------------------------------------
// write
// ---------------------------------------------------------------------------

mkdirSync(outDir, { recursive: true })

writeFileSync(join(outDir, 'places.json'), JSON.stringify(places, null, 0))
writeFileSync(join(outDir, 'neighbours.json'), JSON.stringify(neighbours, null, 0))
writeFileSync(join(outDir, 'regions.json'), JSON.stringify(regions, null, 2))
writeFileSync(
  join(outDir, 'methods.json'),
  JSON.stringify({ methods: [...methods.values()], calibrations, verifications }, null, 2)
)
writeFileSync(join(outDir, 'accuracy.json'), JSON.stringify(accuracy, null, 2))

if (db) db.close()

// ---------------------------------------------------------------------------
// report
// ---------------------------------------------------------------------------

console.log('')
console.log('='.repeat(78))
console.log('PLACE REGISTRY')
console.log('='.repeat(78))
console.log(`gate: population >= ${GATE.minPopulation} or a seat in ${GATE.seatFeatures.join('/')}; ${GATE.excludedFeatures.join('/')} excluded`)
console.log('')
console.log('country  after gate  after dedupe  seats  sections  settlements  with population')
for (const c of COUNTRIES) {
  const rows = places.filter((p) => p.country === c.code)
  console.log(
    c.code.padEnd(9) +
    String(perCountry[c.code].gated).padStart(10) +
    String(perCountry[c.code].unique).padStart(14) +
    String(rows.filter((p) => p.tier === 'seat').length).padStart(7) +
    String(rows.filter((p) => p.tier === 'section').length).padStart(10) +
    String(rows.filter((p) => p.tier === 'settlement').length).padStart(13) +
    String(rows.filter((p) => p.population > 0).length).padStart(17)
  )
}
const totalPlaces = places.length
console.log('-'.repeat(78))
console.log(`places ${totalPlaces}   regions ${regions.length}`)
console.log(`pages at ${LOCALE_CODES.length} locales: ${totalPlaces * LOCALE_CODES.length}`)
console.log('')
console.log('slug uniqueness:', places.length === new Set(places.map((p) => `${p.countrySlug}/${p.slug}`)).size ? 'ok' : 'COLLISION')
console.log('rows merged away:', places.reduce((a, p) => a + p.mergedGeonameIds.length, 0))
console.log('alternate-name index:', altIndex ? 'present' : 'absent, names fall back to GeoNames primary/ascii')
console.log('')
console.log('proof layer, per country:')
console.log('  a country can only claim what its own authority published, so single-time and window authorities are reported differently')
for (const a of accuracy) {
  const claim = a.evidence === 'windows'
    ? `windows: engine inside ${a.windowInside}/${a.windowChecks} checks (${(a.windowInsideShare * 100).toFixed(1)}%), mean gap ${a.windowGapMeanMinutes ?? '-'} min`
    : `single times: worst-field mean ${a.meanMinutes ?? '-'} min, worst ${a.worstMinutes ?? '-'} min`
  console.log(
    `  ${a.country}  ${String(a.verifiedRecords).padStart(5)} records over ${String(a.verifiedSpots).padStart(2)} spots  ` +
    `${a.verifiedPlaces}/${a.publishedPlaces} published places within 25 km of a checked spot  ` +
    `${claim}  ${a.windowFrom ?? '-'}..${a.windowTo ?? '-'}`
  )
}
console.log('')
console.log(`written to ${outDir}`)

// ---------------------------------------------------------------------------
// lastmod, for the pages whose content does not change when the build runs
// ---------------------------------------------------------------------------

/**
 * Only editorial pages get their real modification date.
 *
 * The calendar pages are regenerated on every build and their content genuinely
 * tracks the build date, so the sitemap's `lastmod` for them is the build day. That is
 * the truthful answer, and an earlier design tried to be cleverer: it derived a month
 * page's `lastmod` from the month the calendar covers, on the theory that a fixed
 * content deserves a fixed date. The theory is wrong — the October page is recomputed
 * on every build — and its effect was worse than the build timestamp it avoided,
 * because it put a date in the future on 8,210 pages and made every `lastmod` on the
 * site identical, which is indistinguishable from a field nobody sets.
 *
 * The pages that *are* edited by hand get their file's date. So a corrected figure in
 * the accuracy data, or a rewritten note, moves exactly the addresses that changed,
 * and nothing else.
 */
{
  const mtime = (path) => (existsSync(path) ? statSync(path).mtime.toISOString().slice(0, 10) : null)
  const accuracyDate = mtime(join(outDir, 'accuracy.json'))
  const methodsDate = mtime(join(outDir, 'methods.json'))
  const notesDir = join(root, 'src', 'content', 'notes')
  const lastmod = {}
  for (const locale of LOCALE_CODES) {
    if (accuracyDate) lastmod[`/${locale}/accuracy/`] = accuracyDate
    for (const m of methods.values()) {
      if (methodsDate) lastmod[`/${locale}/method/${m.id}/`] = methodsDate
    }
    if (existsSync(notesDir)) {
      for (const f of readdirSync(notesDir)) {
        if (!f.endsWith('.md') && !f.endsWith('.mdx')) continue
        const d = mtime(join(notesDir, f))
        if (d) lastmod[`/${locale}/blog/${f.replace(/\.mdx?$/, '')}/`] = d
      }
    }
  }
  writeFileSync(join(outDir, 'lastmod.json'), JSON.stringify(lastmod, null, 2))
  console.log(`lastmod.json: ${Object.keys(lastmod).length} editorial addresses dated from their sources`)
}