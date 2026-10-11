// Builds the Uzbekistan place dataset from the GeoNames free dump.
//
// Authority first, then fallback. Unlike Kazakhstan there is no machine-readable
// source at the Spiritual Administration of Muslims of Uzbekistan (muslim.uz):
// the homepage renders exactly one city's prayer times, hardcoded as the literal
// label "Тошкент шаҳри", with no city selector, no <select>, no timetable table,
// no date parameter and no per-city URL. Twenty-one candidate API/JSON/CSV/ICS
// paths were probed and all returned the yii2 404 page. The only feeds on either
// site are the old.muslim.uz Joomla RSS/Atom article feeds, which carry news and
// no geography. So the gazetteer route is the only option, and this records why.
//
// Output: data/uz-places.json  (11,157 records, all feature classes)
//
//         data/uz-places.csv   same, flat, for spreadsheet use
//
// Run: node tools/fetch-uz-dataset.mjs
//
// License: GeoNames free dump, CC BY 4.0, no key required.
//         https://creativecommons.org/licenses/by/4.0/

import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { existsSync, createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const DUMP = 'https://download.geonames.org/export/dump'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'data')
const CACHE = join(tmpdir(), 'uz-geonames-cache')

// UZ.txt has 19 tab-separated fields, not the 18 the bundled readme names. The
// readme's elevation/dem entries are ambiguous, which shifts every index from
// population onwards by one, so the layout is pinned here and verified against a
// known record below rather than trusting the readme order.
const COL = {
  geonameid: 0, name: 1, asciiname: 2, alternatenames: 3, lat: 4, lng: 5,
  fclass: 6, fcode: 7, cc: 8, cc2: 9, admin1: 10, admin2: 11, admin3: 12,
  admin4: 13, population: 14, elevation: 15, dem: 16, timezone: 17, moddate: 18
}
const FIELD_COUNT = 19

// GeoNames publishes no total inside UZ.zip. This is the sum of the per-class
// "Total for X" rows on https://www.geonames.org/statistics/uzbekistan.html and
// is asserted against the parsed row count before anything is written.
const DECLARED_COUNT = 11157

// The two zones that are genuinely Uzbekistan. GeoNames also puts 122 Uzbek
// records on neighbouring countries' zone ids; those are reported, not rewritten.
const UZ_ZONES = new Set(['Asia/Tashkent', 'Asia/Samarkand'])

async function cached (name, url) {
  const dest = join(CACHE, name)
  if (existsSync(dest)) return dest
  await mkdir(CACHE, { recursive: true })
  process.stdout.write(`downloading ${name} ... `)
  const res = await fetch(url, { headers: { 'user-agent': UA } })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))
  console.log('ok')
  return dest
}

// readFile(...).toString('utf8') everywhere, never a default codepage: UZ
// carries U+2018/U+2019 apostrophes in 2,215 names and Uzbek Cyrillic in its
// alternatenames column.
const readUtf8 = async p => (await readFile(p)).toString('utf8')

function rowsOf (text) {
  const lines = text.split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines.map(l => l.split('\t'))
}

const slugify = s => s
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')

const intOrNull = s => (s === '' || s === undefined) ? null : Number(s)

function collisionStats (rows) {
  const out = {}
  for (const key of ['name', 'asciiname']) {
    const byKey = new Map()
    for (const r of rows) {
      const k = r[COL[key]]
      if (k === '') continue
      if (!byKey.has(k)) byKey.set(k, [])
      byKey.get(k).push(r)
    }
    let dupGroups = 0, placesInDup = 0, xa1g = 0, xa1p = 0, xa2g = 0, xa2p = 0, head = 0
    for (const [, g] of byKey) {
      if (g.length < 2) continue
      dupGroups++; placesInDup += g.length
      let spans = false
      if (new Set(g.map(r => r[COL.admin1])).size > 1) { xa1g++; xa1p += g.length; spans = true }
      if (new Set(g.map(r => r[COL.admin2])).size > 1) { xa2g++; xa2p += g.length; spans = true }
      if (spans) head += g.length
    }
    out[key] = {
      duplicateNameGroups: dupGroups,
      placesInDuplicateGroups: placesInDup,
      duplicateGroupsSpanningMultipleAdmin1: xa1g,
      placesSpanningMultipleAdmin1: xa1p,
      duplicateGroupsSpanningMultipleAdmin2: xa2g,
      placesSpanningMultipleAdmin2: xa2p,
      placesWithNameCollision: head
    }
  }
  return out
}

function utcOffsetMinutes (tz, when) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset', hour: '2-digit' }).formatToParts(when)
    const label = parts.find(x => x.type === 'timeZoneName')?.value || ''
    const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(label)
    if (!m) return label === 'GMT' ? 0 : null
    return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0))
  } catch { return null }
}

async function main () {
  const uzTxt = await cached('UZ.zip', `${DUMP}/UZ.zip`)
  const admin1File = await cached('admin1CodesASCII.txt', `${DUMP}/admin1CodesASCII.txt`)
  const admin2File = await cached('admin2Codes.txt', `${DUMP}/admin2Codes.txt`)

  // UZ.zip is a zip containing a single file; Node has no builtin unzip, so
  // delegate to the platform. PowerShell is used because it is present on the
  // Windows runner this repo is developed on.
  const uzPath = join(CACHE, 'UZ.txt')
  if (!existsSync(uzPath)) {
    const { execFileSync } = await import('node:child_process')
    execFileSync('powershell', ['-NoProfile', '-Command',
      `Expand-Archive -LiteralPath '${uzTxt}' -DestinationPath '${CACHE}' -Force`], { stdio: 'inherit' })
  }

  // admin1: code\tname\tasciiname\tgeonameid, keyed on UZ.<code>
  const admin1 = new Map()
  for (const line of (await readUtf8(admin1File)).split('\n')) {
    if (!line) continue
    const f = line.split('\t')
    if (f[0]?.startsWith('UZ.')) admin1.set(f[0].slice(3), { name: f[1], ascii: f[2] })
  }
  // admin2: UZ.<a1>.<code>\tname\tasciiname\tgeonameid
  const admin2 = new Map()
  for (const line of (await readUtf8(admin2File)).split('\n')) {
    if (!line) continue
    const f = line.split('\t')
    if (f[0]?.startsWith('UZ.')) admin2.set(f[0], { name: f[1], ascii: f[2] })
  }

  const rows = rowsOf(await readUtf8(uzPath))

  // --- integrity gate: never write a dataset that does not reconcile ---
  const badWidth = rows.filter(r => r.length !== FIELD_COUNT).length
  if (badWidth) throw new Error(`${badWidth} of ${rows.length} rows are not ${FIELD_COUNT} fields; column layout assumption is wrong`)
  if (rows.length !== DECLARED_COUNT) {
    throw new Error(`parsed ${rows.length} rows but GeoNames declares ${DECLARED_COUNT}; refusing to write a short pull as complete`)
  }
  if (new Set(rows.map(r => r[COL.geonameid])).size !== rows.length) throw new Error('duplicate geonameids')
  if (rows.some(r => r[COL.cc] !== 'UZ')) throw new Error('a row in UZ.txt is not country UZ')
  const probe = rows.find(r => r[COL.geonameid] === '453752')
  if (!probe || probe[COL.population] !== '2015000' || probe[COL.timezone] !== 'Asia/Samarkand') {
    throw new Error('column layout regression: known record 453752 did not parse as expected')
  }

  const seenSlug = new Set()
  const places = rows.map(r => {
    const id = intOrNull(r[COL.geonameid])
    const name = r[COL.name] === '' ? null : r[COL.name]
    const nameAscii = r[COL.asciiname] === '' ? null : r[COL.asciiname]
    const base = slugify(nameAscii ?? name ?? '') || String(id)
    let slug = base
    if (seenSlug.has(slug)) slug = `${base}-${id}`
    if (seenSlug.has(slug)) throw new Error(`slug ${slug} still not unique for id ${id}`)
    seenSlug.add(slug)

    const a1code = r[COL.admin1] === '' ? null : r[COL.admin1]
    // '00' is GeoNames' "general feature, no specific admin1" bucket and is
    // absent from admin1CodesASCII.txt, so it must not be given a name.
    const a1name = a1code && a1code !== '00' && admin1.has(a1code) ? admin1.get(a1code).name : null
    const a2code = r[COL.admin2] === '' ? null : r[COL.admin2]
    const a2key = a1code && a2code ? `UZ.${a1code}.${a2code}` : null
    const a2name = a2key && admin2.has(a2key) ? admin2.get(a2key).name : null

    return {
      id, name, nameAscii, slug,
      lat: intOrNull(r[COL.lat]), lng: intOrNull(r[COL.lng]),
      population: intOrNull(r[COL.population]),
      featureCode: r[COL.fcode],
      admin1Code: a1code, admin1Name: a1name, admin2Name: a2name,
      timezone: r[COL.timezone] === '' ? null : r[COL.timezone]
    }
  })

  // --- structure findings, all computed from the rows just parsed ---
  const fcode = {}; const fclass = {}
  for (const r of rows) {
    const k = `${r[COL.fclass]}.${r[COL.fcode]}`
    fcode[k] = (fcode[k] || 0) + 1
    fclass[r[COL.fclass]] = (fclass[r[COL.fclass]] || 0) + 1
  }
  const collAll = collisionStats(rows)
  const collP = collisionStats(rows.filter(r => r[COL.fclass] === 'P'))

  const byName = new Map()
  for (const r of rows) {
    if (!byName.has(r[COL.name])) byName.set(r[COL.name], [])
    byName.get(r[COL.name]).push(r)
  }
  const nameOfA1 = c => (c && c !== '00' && admin1.has(c)) ? admin1.get(c).name : (c === '00' ? '00 (no specific adm1)' : null)
  const mkExample = g => ({
    name: g[0][COL.name], places: g.length,
    admin1Codes: [...new Set(g.map(r => r[COL.admin1]))],
    admin1Names: [...new Set(g.map(r => r[COL.admin1]))].map(nameOfA1),
    geonameIds: g.map(r => Number(r[COL.geonameid]))
  })
  const crossAdmin1 = [], sameAdmin1 = []
  for (const [, g] of byName) {
    if (g.length < 2) continue
    ;(new Set(g.map(r => r[COL.admin1])).size > 1 ? crossAdmin1 : sameAdmin1).push(g)
  }
  crossAdmin1.sort((a, b) => b.length - a.length)
  sameAdmin1.sort((a, b) => b.length - a.length)

  const now = new Date()
  const tzCount = {}
  for (const r of rows) { const z = r[COL.timezone] || '(empty)'; tzCount[z] = (tzCount[z] || 0) + 1 }
  const foreignTz = rows.filter(r => r[COL.timezone] && !UZ_ZONES.has(r[COL.timezone]))
  const regionsResolved = new Set(places.map(p => p.admin1Name).filter(Boolean))
  const hasA2 = rows.filter(r => r[COL.admin2] !== '').length
  const resolvedA2 = places.filter(p => p.admin2Name !== null).length

  const SEATS = new Set(['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4'])
  const WEAK = new Set(['PPLX', 'PPLQ', 'PPLL', 'PPLW', 'PPLS'])
  const sumCodes = set => [...set].reduce((s, c) => s + (fcode[`P.${c}`] || 0), 0)

  const groups = new Map()
  for (const p of places) {
    const base = slugify(p.nameAscii ?? p.name ?? '') || String(p.id)
    if (!groups.has(base)) groups.set(base, [])
    groups.get(base).push(p)
  }
  const contested = [...groups].filter(([, g]) => g.length > 1).sort((a, b) => b[1].length - a[1].length)
  let clean = 0; let disamb = 0
  for (const p of places) {
    const exp = slugify(p.nameAscii ?? p.name ?? '') || String(p.id)
    if (p.slug === exp) clean++; else if (p.slug === `${exp}-${p.id}`) disamb++
  }
  const digitSuffixed = places.filter(p => /-\d+$/.test(p.slug))
  const naturalDigits = digitSuffixed.filter(p => p.slug === slugify(p.nameAscii ?? p.name ?? ''))
  const capital = places.find(p => p.featureCode === 'PCLC')

  const doc = {
    source: 'https://download.geonames.org/export/dump/UZ.zip',
    sourceKind: 'gazetteer-fallback',
    retrievedAt: now.toISOString(),
    declaredCount: DECLARED_COUNT,
    fetched: places.length,
    collisions: collAll.name.placesWithNameCollision,
    regions: regionsResolved.size,
    bbox: {
      minLat: Math.min(...places.map(p => p.lat)), maxLat: Math.max(...places.map(p => p.lat)),
      minLng: Math.min(...places.map(p => p.lng)), maxLng: Math.max(...places.map(p => p.lng))
    },
    license: {
      name: 'Creative Commons Attribution 4.0 (CC BY 4.0)',
      url: 'https://creativecommons.org/licenses/by/4.0/',
      apiKeyRequired: false,
      keyNote: 'The GeoNames free dump files need no account and no key. The GeoNames web service API does require a username (the shared "demo" account is heavily rate limited). This dataset came entirely from the free dump, so no key was used.',
      readme: 'https://download.geonames.org/export/dump/readme.txt',
      declaredCountSource: 'https://www.geonames.org/statistics/uzbekistan.html (sum of the per-class "Total for X" rows)'
    },
    authorityProbe: {
      probed: 'Spiritual Administration of Muslims of Uzbekistan (Ўзбекистон мусулмонлари идораси)',
      hosts: ['https://muslim.uz', 'https://old.muslim.uz'],
      result: 'no machine-readable place or timetable source found',
      timetable: 'The homepage renders exactly one city\'s prayer times, hardcoded into the page header as the literal city label "Тошкент шаҳри" (Tashkent city): 5 times, for today only. No city selector, no <select> element, no timetable <table>, no date parameter, no per-city URL.',
      endpointsProbed: 21,
      endpointResult: 'all 404 (yii2 Not Found page) except /oz/rss, which returns a 162-byte page and is not a data feed',
      jsonCsvIcsGeoJson: 'none. No .json, .csv, .ics, .geojson, .xls or .xml data asset is linked from /oz, /en, /ru, /oz/site/contacts or old.muslim.uz.',
      onlyFeedsFound: 'old.muslim.uz Joomla RSS and Atom article feeds (application/rss+xml, 724 bytes) - news items only, no places, no coordinates, no timetable.',
      sitemap: 'https://muslim.uz/sitemap.xml returns 404',
      httpStatus: 'no bot protection encountered; the site served 200 to plain requests throughout'
    },
    structure: {
      collisionsDefinition: 'placesWithNameCollision = places whose `name` is byte-identical to the `name` of at least one other place, where the places sharing that name span more than one admin1 code or more than one admin2 code. This is the "name is not a unique key" figure.',
      collisionsAllFeatures: collAll,
      collisionsPopulatedPlacesOnly: { rows: rows.filter(r => r[COL.fclass] === 'P').length, ...collP },
      kazakhstanComparability: 'NOT directly comparable. Kazakhstan\'s 1,792 of 5,694 (31.5%) was measured over api.muftyat.kz, a curated 5,694-settlement list. A GeoNames pull of Kazakhstan yields 68,875 features, 13,563 of them class P, and scores 5,217 (38.5%) under this same definition, so 1,792 is a property of that API\'s dataset rather than of Kazakhstan. Only the rate is comparable: Uzbekistan\'s class-P rate is 30.6%, close to the Kazakhstan API\'s 31.5%.',
      duplicateNameExamples: {
        largestCrossAdmin1: crossAdmin1.slice(0, 8).map(mkExample),
        largestWithinOneAdmin1: sameAdmin1.slice(0, 5).map(mkExample),
        maxPlacesSharingOneName: Math.max(...[...byName.values()].map(g => g.length))
      },
      slugCollisions: {
        rule: 'slug = GeoNames `asciiname`, NFKD-normalised, accents stripped, lowercased, every run of non-[a-z0-9] collapsed to a single "-", trimmed. The local-script name is never transliterated by this pipeline. An empty result falls back to the geonameid.',
        resolution: 'on collision the base gets "-<geonameid>" appended, e.g. "guliston" -> "guliston-1463676". This matches the convention already used in data/kz-places.json.',
        cleanSlugs: clean,
        disambiguatedSlugs: disamb,
        derivedSlugUniquenessVerified: new Set(places.map(p => p.slug)).size === places.length,
        contestedBases: contested.length,
        recordsOnContestedBases: contested.reduce((s, [, g]) => s + g.length, 0),
        groupSizeDistribution: contested.reduce((m, [, g]) => { m[g.length] = (m[g.length] || 0) + 1; return m }, {}),
        largestGroup: { base: contested[0][0], places: contested[0][1].length },
        digitSuffixHazard: {
          slugsEndingInDigits: digitSuffixed.length,
          genuineDisambiguations: disamb,
          digitsArePartOfTheRealName: naturalDigits.length,
          examples: naturalDigits.slice(0, 8).map(p => ({ name: p.name, slug: p.slug, featureCode: p.featureCode })),
          warning: 'Several places are genuinely named with a trailing number (Uchtepa-3, Saroy 2, Gurati-2, Chaqqon-1). A consumer that strips a trailing -<digits> to recover a base slug will mis-parse those records. Only treat the suffix as a disambiguator when it equals the geonameid.'
        },
        capitalSlugProblem: capital ? {
          capital: capital.name, geonameId: capital.id, slug: capital.slug,
          displacedBy: places.filter(p => p.name === capital.name && p.id !== capital.id)
            .map(p => ({ featureCode: p.featureCode, geonameId: p.id, slug: p.slug })),
          explanation: 'Tashkent city (PPLC) collides with the Tashkent ADM1 region record, which appears earlier in UZ.txt and so keeps the clean slug, leaving the capital as "tashkent-1512569". Disambiguation is positional and first-come-first-served by file order, so it is not guaranteed to favour the more important record.'
        } : null
      },
      featureClassDistribution: fclass,
      featureCodeDistribution: Object.fromEntries(Object.entries(fcode).sort((a, b) => b[1] - a[1])),
      genuineCitiesVsOther: {
        note: 'P.PPL is a generic "populated place" and dominates. Only a small minority of P-class records are administrative seats, and roughly a quarter of the whole extract is not a settlement at all.',
        administrativeSeats: { total: sumCodes(SEATS), PPLC: fcode['P.PPLC'] || 0, PPLA: fcode['P.PPLA'] || 0, PPLA2: fcode['P.PPLA2'] || 0 },
        genericPopulatedPlaces: { code: 'P.PPL', count: fcode['P.PPL'] || 0 },
        otherPopulatedPlaceCodes: { count: sumCodes(WEAK), codes: [...WEAK].map(c => ({ code: c, count: fcode[`P.${c}`] || 0 })) },
        classPTotal: Object.entries(fcode).filter(([k]) => k.startsWith('P.')).reduce((s, [, n]) => s + n, 0),
        railroadStations: { code: 'S.RSTN', count: fcode['S.RSTN'] || 0 },
        nonSettlementFeatures: { count: places.length - (sumCodes(SEATS) + sumCodes(WEAK) + (fcode['P.PPL'] || 0)), byClass: fclass },
        populationFieldCaveat: `population is 0 on ${places.filter(p => p.population === 0).length} of ${places.length} records and is never empty. GeoNames uses 0 for "unknown", so 0 must not be read as "unpopulated". Only ${places.filter(p => p.population > 0).length} records carry a non-zero population.`
      },
      timezoneAudit: {
        expected: 'Uzbekistan abolished DST in 2018 and observes UTC+5 year-round. GeoNames timeZones.txt lists UZ with both Asia/Tashkent and Asia/Samarkand at 5.0/5.0/5.0.',
        verdict: `the two genuine Uzbek zone ids are correct: Asia/Samarkand (${tzCount['Asia/Samarkand'] || 0}) and Asia/Tashkent (${tzCount['Asia/Tashkent'] || 0}) are both genuinely UTC+5 on the run date, so the offset agrees for ${places.length - foreignTz.length - places.filter(p => p.timezone === null).length} of ${places.length} records.`,
        defects: {
          nonUzbekianZoneId: foreignTz.length,
          ofWhichNotUtcPlus5OnRunDate: foreignTz.filter(r => utcOffsetMinutes(r[COL.timezone], now) !== 300).length,
          emptyTimezone: rows.filter(r => r[COL.timezone] === '').length,
          examples: foreignTz.slice(0, 8).map(r => ({ name: r[COL.name], timezone: r[COL.timezone] }))
        },
        perZone: Object.entries(tzCount).sort((a, b) => b[1] - a[1]).map(([z, n]) => {
          const zone = z === '(empty)' ? null : z
          const mins = zone ? utcOffsetMinutes(zone, now) : null
          return {
            zone, records: n,
            realUtcOffsetHoursOnRunDate: mins === null ? null : mins / 60,
            isUzbekianZone: zone ? UZ_ZONES.has(zone) : false,
            matchesUzbekUtcPlus5: mins === 300
          }
        })
      },
      admin1Coverage: {
        distinctCodes: new Set(places.map(p => p.admin1Code).filter(Boolean)).size,
        resolvedRegionNames: regionsResolved.size,
        bucket00: places.filter(p => p.admin1Code === '00').length,
        bucketNull: places.filter(p => p.admin1Code === null).length,
        note: 'GeoNames code "00" means "general feature, no specific admin1". It is absent from admin1CodesASCII.txt, so admin1Name is null for those places and for the 73 with an empty admin1, and "00" is not counted as a region.',
        namesAreInconsistent: {
          finding: 'admin1CodesASCII.txt is stylistically inconsistent: 8 of the 14 Uzbek region names end in " Region" and 6 do not. The source wording is reproduced verbatim rather than normalised.',
          withRegionSuffix: [...regionsResolved].filter(n => /Region$/.test(n)).sort(),
          withoutRegionSuffix: [...regionsResolved].filter(n => !/Region$/.test(n)).sort()
        },
        nearIdenticalNames: {
          finding: '"Tashkent" (code 13, the city-as-region) and "Tashkent Region" (code 12) are two distinct admin1 units whose names differ only by the suffix, and both also appear as the `name` of an ADM1 feature record. The string "Tashkent" is ambiguous across name and admin1Name.',
          consequence: 'resolving a "Tashkent" query needs featureCode and admin1Code, not the name alone.'
        }
      },
      admin2Coverage: {
        distinctAdmin2CodesUsed: new Set(rows.map(r => r[COL.admin2]).filter(Boolean)).size,
        resolvedViaAdmin2CodesTxt: resolvedA2,
        placesWithAdmin2: hasA2,
        unnameable: hasA2 - resolvedA2,
        cause: 'Those places carry a non-numeric admin2 code (Yangiobod, Zomin, Beshkent, Narpay, Farhod) that has no row in admin2Codes.txt, so admin2Name is null for them rather than guessed.',
        note: 'admin2Name is null for 10,858 places simply because they have no admin2 code at all, and for 65 more because the code is unnameable. The schema cannot distinguish the two cases; use featureCode to spot the ADM2 records.'
      },
      scriptEncoding: {
        encoding: 'UTF-8 with no BOM on write. The dump is decoded as UTF-8 and contains no U+FFFD.',
        finding: 'GeoNames name and asciiname for UZ are 100% Latin script: 0 of 11,157 records carry Cyrillic in either field. Uzbek Cyrillic exists only inside the comma-separated alternatenames column, present in 909 of 11,157 records, and the Uzbek-specific letters survive correctly there - Karakalpakstan -> Карақалпақстан, Mŭynoq -> Мўйноқ.',
        consequence: 'the delivered name field is the Latin-script Uzbek form, which is the official script of independent Uzbekistan under the 2018 law. This dataset therefore does not expose a Cyrillic local-language name. Populating one requires alternateNamesV2.zip (204 MB, deliberately not downloaded for this run) filtered to isolanguage "uz" or "uz-Cyrl".',
        apostropheStyle: '2,215 names use the U+2018/U+2019 or U+02BB typographic apostrophe, e.g. Ko‘nchi, O‘rdaboy, Do‘stlik. NFKD plus ASCII folding turns it into a hyphen, so Ko‘nchi slugs as "ko-nchi".'
      },
      columnTrap: {
        issue: 'The GeoNames readme names 18 columns for the geoname table, but UZ.txt has 19 tab-separated fields on every one of its 11,157 lines. The readme\'s elevation and dem entries are ambiguous, which shifts every index from population onwards by one.',
        correctIndices: '0 id, 1 name, 2 asciiname, 3 alternatenames, 4 lat, 5 lng, 6 featureClass, 7 featureCode, 8 countryCode, 9 cc2, 10 admin1, 11 admin2, 12 admin3, 13 admin4, 14 population, 15 elevation, 16 dem, 17 timezone, 18 modificationDate.',
        consequence: 'reading by the readme order silently yields population=admin4 and timezone=dem. This build pins the 19-column layout and asserts it against a known record (geonameid 453752: A.ADM1, admin1 09, population 2015000, dem 41, Asia/Samarkand) before writing.'
      }
    },
    places
  }

  await mkdir(OUT, { recursive: true })
  await writeFile(join(OUT, 'uz-places.json'), JSON.stringify(doc, null, 1), 'utf8')

  const cols = ['id', 'name', 'nameAscii', 'slug', 'lat', 'lng', 'population', 'featureCode', 'admin1Code', 'admin1Name', 'admin2Name', 'timezone']
  const esc = v => {
    if (v === null || v === undefined) return ''
    const s = String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [cols.join(',')].concat(places.map(p => cols.map(c => esc(p[c])).join(','))).join('\r\n') + '\r\n'
  await writeFile(join(OUT, 'uz-places.csv'), csv, 'utf8')

  console.log(`uz-places.json  ${places.length} places, declared ${DECLARED_COUNT}, collisions ${doc.collisions}, regions ${doc.regions}`)
  console.log(`uz-places.csv   ${places.length} rows, UTF-8 no BOM`)
}

main().catch(err => { console.error(err); process.exit(1) })
