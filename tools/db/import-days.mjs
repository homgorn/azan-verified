// Collect the authorities' published prayer times and persist them.
//
// This is the step that makes the project independent of the network. Every
// verification run so far re-fetched 21,900 Kazakh records and eight Wayback
// captures, and the archive returned 503 twice in one day. Once this has run,
// verification reads the database and never touches the wire again.
//
// Idempotent by design: a country already present is skipped unless --force, so
// an interrupted run can be repeated without duplicating or re-fetching.

import { open, tx, hhmm, ENGINE_REV, upsertSource, ROOT } from './index.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { julianDay, sunPosition } from '../../src/core/solar.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { join } from 'node:path'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const FORCE = process.argv.includes('--force')
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

/**
 * Fetch with retries and backoff.
 *
 * The first version made one attempt per URL. A pipeline rebuild then lost eight
 * of ten Kazakh cities to a transient "fetch failed" and still reported success
 * further down, because the scorers do not care where a record came from. A
 * collection step that silently loses most of its sample is worse than one that
 * fails, because the loss only shows up as a smaller number somewhere else.
 */
async function get (url, timeout = 45000, attempts = 4) {
  let last = null
  for (let i = 1; i <= attempts; i++) {
    const t0 = Date.now()
    try {
      const c = new AbortController()
      const timer = setTimeout(() => c.abort(), timeout)
      const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
      clearTimeout(timer)
      const body = await r.text()
      if (r.status >= 500 || r.status === 429) {
        // Retryable: the server or the rate limiter is unhappy, not the request.
        last = { status: r.status, body, ms: Date.now() - t0, retryable: true }
      } else {
        return { status: r.status, body, ms: Date.now() - t0, attempts: i }
      }
    } catch (e) {
      last = { status: 0, body: '', ms: Date.now() - t0, error: e.name === 'AbortError' ? 'TIMEOUT' : e.message }
    }
    if (i < attempts) {
      const wait = 500 * 2 ** (i - 1)
      process.stdout.write(`    retry ${i + 1}/${attempts} in ${wait}ms (${last.error ?? 'HTTP ' + last.status})\n`)
      await sleep(wait)
    }
  }
  return { ...last, attempts }
}

const problems = []

const db = open()
const insert = db.prepare(`
  INSERT INTO day_records (country, method_id, place_label, lat, lng, utc_offset, zone, date, dow,
    fajr, sunrise, dhuhr, asr, maghrib, isha, sunset, tahajjud, imsak, source_id, capture_note,
    fajr_end, dhuhr_end, asr_end, maghrib_end, isha_end)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT (country, method_id, lat, lng, date) DO UPDATE SET
    fajr=excluded.fajr, sunrise=excluded.sunrise, dhuhr=excluded.dhuhr, asr=excluded.asr,
    maghrib=excluded.maghrib, isha=excluded.isha, sunset=excluded.sunset,
    tahajjud=excluded.tahajjud, imsak=excluded.imsak, capture_note=excluded.capture_note,
    fajr_end=excluded.fajr_end, dhuhr_end=excluded.dhuhr_end, asr_end=excluded.asr_end,
    maghrib_end=excluded.maghrib_end, isha_end=excluded.isha_end
`)

/**
 * Is the archived row internally possible?
 *
 * azan.su reports days longer than 23 hours at Murmansk, which no latitude
 * permits, and puts Isha before Maghrib. Those rows are dropped rather than
 * stored, because the night length is the denominator of every fraction and a
 * corrupt row poisons anything derived from it.
 *
 * The bound cannot be a plain "Isha after Maghrib" test: at 69 N in May sunset
 * really is near 23:50 and Isha really is 00:20 the next morning.
 */
function plausible (r, year, month) {
  if ([r.fajr, r.sunrise, r.dhuhr, r.asr, r.maghrib, r.isha].some((v) => v == null)) return false
  if (!(r.fajr < r.sunrise && r.sunrise < r.dhuhr && r.dhuhr < r.asr && r.asr < r.maghrib)) return false
  const dayLen = (r.maghrib - r.sunrise + 24) % 24
  const ishaGap = (r.isha - r.maghrib + 24) % 24
  if (!(dayLen > 1 && dayLen < 23 && ishaGap > 0.2 && ishaGap < 5)) return false
  // The day has to exist. April 2026 has thirty days, and one archived Murmansk
  // page printed a 31st, whose sunrise is 86 minutes from the 30th's and belongs to
  // no date in April at all. The ordering test above passed it, because a stray
  // row is still in prayer order; it just is not a day. Without this the row
  // scored an 89.81 minute sunrise residual and read as an engine fault.
  if (year && month) {
    const day = r.day
    if (day != null && (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate())) return false
  }
  return true
}

async function collectKazakhstan () {
  const { readFile } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const { ROOT } = await import('./index.mjs')
  const db0 = JSON.parse(await readFile(join(ROOT, 'data/kz-places.json'), 'utf8'))
  const CITIES = [
    ['Almaty', 43.238293], ['Taraz', 42.899862], ['Kyzylorda', 44.601639], ['Taldykorgan', 45.017837],
    ['Atyrau', 47.116667], ['Aqtau', 50.995589], ['Astana', 51.133333], ['Kokshetau', 53.200528],
    ['Pavlodar', 52.315556], ['Petropavl', 54.862222],
  ]
  const srcId = upsertSource(db, {
    url: 'https://api.muftyat.kz/prayer-times/', kind: 'authority-api', authority: 'ДУМК', country: 'KZ',
    reachable: true, retrievedAt: '2026-09-28',
  })
  let total = 0
  for (const [label, wantLat] of CITIES) {
    const p = db0.places.reduce((b, x) => (Math.abs(x.lat - wantLat) < Math.abs(b.lat - wantLat) ? x : b), db0.places[0])
    // The endpoint 404s on rounded coordinates, so the exact pair from /cities/ is used.
    const r = await get(`https://api.muftyat.kz/prayer-times/2026/${p.lat}/${p.lng}`)
    if (r.status !== 200) {
      console.log(`  ${label} FAILED after ${r.attempts} attempts: HTTP ${r.status} ${r.error ?? ''}`)
      problems.push(`KZ ${label}: HTTP ${r.status} ${r.error ?? ''} after ${r.attempts} attempts`)
      continue
    }
    const days = JSON.parse(r.body).result ?? []
    const dowOf = (d) => WEEKDAYS[new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).getUTCDay()]
    tx(db, () => {
      for (const d of days) {
        const [y, m, dd] = d.Date.split('-').map(Number)
        const date = `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
        const utc = utcOffsetHours('Asia/Almaty', { year: y, month: m, day: dd })
        insert.run('KZ', 'kazakhstan', p.name, p.lat, p.lng, utc, 'Asia/Almaty', date,
          dowOf(new Date(Date.UTC(y, m - 1, dd))),
          hhmm(d.fajr), hhmm(d.sunrise), hhmm(d.dhuhr), hhmm(d.asr), hhmm(d.maghrib), hhmm(d.isha),
          hhmm(d.sunset ?? null), hhmm(d.tahajjud ?? null), hhmm(d.imsak ?? null), srcId, null)
        total++
      }
    })
    console.log(`  KZ ${label.padEnd(12)} ${String(days.length).padStart(3)} days`)
  }
  return total
}

/**
 * Russia, from the archive, read from the cache on disk.
 *
 * The raw Wayback responses were summarised into data/ru-highlat-raw.json and this
 * reads that, rather than re-fetching. That is not tidiness.
 *
 * web.archive.org returned 503 twice in one day and was entirely unreachable on
 * another, and each capture costs a round trip. Rebuilding the database from
 * scratch destroyed the Russian records and there was no way back, because the only
 * copy lived in the database being rebuilt. A dataset whose source is a
 * rate-limited archive has to keep its own copy, or the evidence disappears the
 * first time the archive is down.
 *
 * The cache also holds Noyabrsk, which the network path never collected, and
 * Noyabrsk is the one city whose coordinates are in doubt. It is stored with a
 * note and reported separately rather than mixed into the verdict.
 */
/**
 * Russia, from the archive, read from the cache on disk.
 *
 * The raw Wayback responses were summarised into data/ru-highlat-raw.json and this
 * reads that, rather than re-fetching. That is not tidiness.
 *
 * web.archive.org returned 503 twice in one day and was entirely unreachable on
 * another, and each capture costs a round trip. Rebuilding the database from
 * scratch destroyed the Russian records and there was no way back, because the only
 * copy lived in the database being rebuilt. A dataset whose source is a
 * rate-limited archive has to keep its own copy, or the evidence disappears the
 * first time the archive is down.
 *
 * The snapshot stamps are NOT used to date the captures. They say June and July
 * 2026; the pages print 30 days beginning on a Wednesday, which is no month of
 * 2026, so the stamps are wrong. tools/db/date-ru-captures.mjs identifies the real
 * month from the weekday pattern, the length of the month, and the published
 * sunrise, and the result is written to data/ru-resolved.json. Reading a month out
 * of a filename is exactly the kind of inference that has been wrong four times in
 * this project.
 */
const RU_CITIES = {
  yakutsk: { lat: 62.0289, lng: 129.7326, zone: 'Asia/Yakutsk' },
  murmansk: { lat: 68.9585, lng: 33.0827, zone: 'Europe/Moscow' },
  // Noyabrsk, at 63.19309 N and 75.43728 E, which is where GeoNames puts the city
  // (geonameid 1496503) and where both the Russian and English Wikipedia put it.
  // It was previously recorded here as 65.97 N, 86.85 E, a value that was never
  // verified and turned out to be wrong by two degrees of latitude and eleven of
  // longitude. That mistake produced a false finding: azan.su's Noyabrsk page was
  // reported as not being Noyabrsk, when in fact the engine reproduces it to 0.94
  // minutes across all six fields at the correct coordinates.
  noyabrsk: { lat: 63.19309, lng: 75.43728, zone: 'Asia/Yekaterinburg' },
}

async function collectRussia () {
  const { readFile } = await import('node:fs/promises')
  const srcId = upsertSource(db, {
    url: 'https://web.archive.org/web/{ts}id_/https://azan.su/{city}/', kind: 'archive',
    authority: 'ДУМ РФ', country: 'RU', reachable: true,
    note: 'Rate-limits and is intermittently unreachable, so the captures are cached on disk and read from there.',
    retrievedAt: '2026-09-30',
  })

  let raw = null
  let resolved = null
  try { raw = JSON.parse(await readFile(join(ROOT, 'data', 'ru-highlat-raw.json'), 'utf8')) } catch { /* below */ }
  try { resolved = JSON.parse(await readFile(join(ROOT, 'data', 'ru-resolved.json'), 'utf8')) } catch { /* below */ }
  if (!raw) {
    console.log('  RU no cached captures at data/ru-highlat-raw.json and no fetch fallback ran')
    problems.push('RU: no cached captures on disk and the archive was not reachable')
    return 0
  }
  if (!resolved) {
    console.log('  RU no identified months at data/ru-resolved.json. Run tools/db/date-ru-captures.mjs first:')
    console.log('     the snapshot stamps do not describe what the pages served, so the month has to be')
    console.log('     identified from the published times rather than read out of a filename.')
    problems.push('RU: captures are cached but their months were never identified')
    return 0
  }

  let total = 0
  for (const [city, caps] of Object.entries(raw)) {
    const meta = RU_CITIES[city]
    if (!meta) { console.log(`  RU ${city} is cached but has no known coordinates, skipped`); continue }
    const when = resolved.cities?.[city]
    if (!when) {
      console.log(`  RU ${city.padEnd(10)} no month reproduces its published times, so it stays out`)
      problems.push(`RU ${city}: no month of 2022-2028 reproduces its published sunrise`)
      continue
    }
    const { year, month } = when
    // Delete anything for this city in any other month before inserting.
    //
    // An earlier version dated the captures from the snapshot stamp, with only a
    // weekday guard. The stamp 20260705 passed that guard, because 1 July 2026 is
    // genuinely a Wednesday, and thirty July days were stored for Yakutsk. The
    // page had served April. Those rows then scored a 186 minute residual and
    // looked like a broken engine, when the engine was fine and the data was
    // duplicated.
    //
    // A guard that can be passed by coincidence is not a guard. The month is now
    // identified from the published times, and everything that disagrees with it
    // is removed rather than left to average itself into a result.
    const wanted = `${year}-${String(month).padStart(2, '0')}`
    const stale = db.prepare(
      "DELETE FROM day_records WHERE country = 'RU' AND place_label = ? AND substr(date, 1, 7) <> ?",
    ).run(city, wanted)
    if (stale.changes) {
      console.log(`  RU ${city.padEnd(10)} removed ${stale.changes} row(s) from months the published times do not support`)
    }
    // Also clear the identified month, because a row stored before a filter was
    // tightened is not removed by re-inserting: the unique key is on the date, so
    // the incoming row replaces the old one and any row the new filter now rejects
    // simply survives. That is how an impossible 31 April kept scoring an 89 minute
    // sunrise residual after the importer had learned to drop it.
    db.prepare(
      "DELETE FROM day_records WHERE country = 'RU' AND place_label = ? AND substr(date, 1, 7) = ?",
    ).run(city, wanted)
    // All captures of a city serve the same page, so the month is identified once
    // and applied to every capture of it. Deduplicated on the date, because four
    // captures of one month are one month, not four.
    const seen = new Set()
    let kept = 0
    let dropped = 0
    let dupe = 0
    tx(db, () => {
      for (const cap of caps) {
        for (const row of cap.rows ?? []) {
          const d2 = (row.dateCell ?? '').match(/^(\d{1,2})/)
          const times = row.times ?? []
          if (!d2 || times.length < 6) continue
          const day = Number(d2[1])
          const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          if (seen.has(date)) { dupe++; continue }
          seen.add(date)
          const rec = {
            fajr: hhmm(times[0]), sunrise: hhmm(times[1]), dhuhr: hhmm(times[2]),
            asr: hhmm(times[3]), maghrib: hhmm(times[4]), isha: hhmm(times[5]),
            day,
          }
          if (!plausible(rec, year, month)) {
            dropped++
            if (day > new Date(Date.UTC(year, month, 0)).getUTCDate()) {
              console.log(`  RU ${city} ${year}-${String(month).padStart(2, '0')}-${day} DROPPED, that day does not exist`)
            }
            continue
          }
          const utc = utcOffsetHours(meta.zone, { year, month, day })
          insert.run('RU', 'rf', city, meta.lat, meta.lng, utc, meta.zone, date,
            WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
            rec.fajr, rec.sunrise, rec.dhuhr, rec.asr, rec.maghrib, rec.isha, null, null, null, srcId,
            `month identified as ${year}-${String(month).padStart(2, '0')} from the published times; the snapshot stamp says ${caps[0].snapshot} and is wrong`)
          kept++
          total++
        }
      }
    })
    console.log(`  RU ${city.padEnd(10)} ${year}-${String(month).padStart(2, '0')} kept ${String(kept).padStart(3)}  dropped ${String(dropped).padStart(2)} impossible  ${String(dupe).padStart(3)} duplicate day(s) across captures`)
  }
  return total
}
async function collectKyrgyzstan () {
  const zone = 'Asia/Bishkek'
  const srcId = upsertSource(db, {
    url: 'https://muftiyat.kg/ru/api/v1/calendar/.?lat=..&lng=..&start=DD-MM-YYYY&end=DD-MM-YYYY',
    kind: 'authority-api', authority: 'ДУМКР', country: 'KG', reachable: true,
    note: 'start and end must be DD-MM-YYYY; ISO gives 400. The span is capped at 60 days and the cap is silent, so a year needs chunking. The path needs its trailing dot and the parameters are named lat and lng.',
    retrievedAt: '2026-09-30',
  })

  const year = 2026
  let total = 0
  let capped = 0

  for (const [name, lat, lng] of KG_CITIES) {
    const cursor = new Date(Date.UTC(year, 0, 1))
    const end = new Date(Date.UTC(year, 11, 31))
    let cityDays = 0

    while (cursor <= end) {
      // Ask for a month, well inside the cap, so a cap change cannot silently
      // shorten the range. The cap is checked against what actually came back
      // rather than trusted.
      const chunkEnd = new Date(Math.min(cursor.getTime() + 29 * 86400000, end.getTime()))
      const url = `https://muftiyat.kg/ru/api/v1/calendar/.?lat=${lat}&lng=${lng}` +
        `&start=${kgFmt(cursor)}&end=${kgFmt(chunkEnd)}`
      const r = await get(url)
      if (r.status !== 200) {
        console.log(`  KG ${name} ${kgFmt(cursor)}..${kgFmt(chunkEnd)} FAILED: HTTP ${r.status} ${r.error ?? ''}`)
        problems.push(`KG ${name} ${kgFmt(cursor)}: HTTP ${r.status} ${r.error ?? ''}`)
        break
      }
      const rows = JSON.parse(r.body).prayertimes ?? []
      if (rows.length === 0) { cursor.setUTCDate(cursor.getUTCDate() + 30); continue }

      // The cap is silent, so the only way to know the range was honoured is to
      // count what arrived against what was asked for.
      const asked = Math.round((chunkEnd - cursor) / 86400000) + 1
      if (rows.length < asked) {
        capped++
        console.log(`  KG ${name} ${kgFmt(cursor)}: asked ${asked} days, got ${rows.length}. The span is capped, so the range is incomplete.`)
      }

      tx(db, () => {
        for (const rec of rows) {
          // DD-MM-YYYY, under `prayertimes`, not ISO under `result`.
          const [dd, mm, yyyy] = rec.date.split('-').map(Number)
          if (!yyyy) continue
          const date = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
          const utc = utcOffsetHours(zone, { year: yyyy, month: mm, day: dd })
          insert.run('KG', 'kyrgyzstan', name, lat, lng, utc, zone, date,
            WEEKDAYS[new Date(Date.UTC(yyyy, mm - 1, dd)).getUTCDay()],
            hhmm(rec.fajr), hhmm(rec.sunrise), hhmm(rec.dhuhr), hhmm(rec.asr), hhmm(rec.maghrib), hhmm(rec.isha),
            // The authority publishes a sunset distinct from maghrib, and a
            // tahajjud. Both are the fields a competitor cannot synthesise, and
            // the 7 minute sunset-to-maghrib gap is the iftar margin.
            hhmm(rec.sunset), hhmm(rec.tahajjud), null, srcId,
            rec.tahajjud ? 'also publishes tahajjud and a sunset distinct from maghrib' : null)
          cityDays++
          total++
        }
      })
      cursor.setUTCDate(cursor.getUTCDate() + 30)
    }
    console.log(`  KG ${name.padEnd(12)} ${String(cityDays).padStart(3)} days`)
  }

  if (capped) {
    console.log(`  WARNING: ${capped} chunk(s) came back short of the range asked for`)
    problems.push(`KG: ${capped} chunk(s) returned fewer days than requested, so the year is not complete`)
  }
  console.log(`  KG ${total} day-records across ${KG_CITIES.length} cities, and it also publishes tahajjud and a sunset distinct from maghrib`)
  return total
}

async function collectUzbekistan () {
  const lat = 41.2995
  const lng = 69.2401
  const zone = 'Asia/Tashkent'
  const srcId = upsertSource(db, {
    url: 'https://muslim.uz/ru', kind: 'authority-web', authority: 'Управление мусульман Узбекистана',
    country: 'UZ', reachable: true,
    note: 'One published day, identical across ru/oz/en. No API, no city selector, no date parameter; 21 endpoint shapes probed and all 404.', retrievedAt: '2026-09-28',
  })
  const r = await get('https://muslim.uz/ru')
  if (r.status !== 200) {
    console.log(`  UZ FAILED after ${r.attempts} attempts: HTTP ${r.status} ${r.error ?? ''}`)
    problems.push(`UZ Tashkent: HTTP ${r.status} ${r.error ?? ''} after ${r.attempts} attempts`)
    return 0
  }
  // The six times appear as the first HH:MM runs on the page, in prayer order.
  // This is read from the live page rather than hardcoded, so a change upstream
  // shows up as a verification failure instead of silently comparing against a
  // stale constant.
  const found = [...new Set([...r.body.matchAll(/\b([0-2]\d):([0-5]\d)\b/g)].map((x) => x[0]))]
  if (found.length < 6) { console.log(`  UZ only ${found.length} times found`); return 0 }
  const [fajr, sunrise, dhuhr, asr, maghrib, isha] = found
  const today = new Date()
  const yyyy = today.getUTCFullYear()
  const mm = today.getUTCMonth() + 1
  const dd = today.getUTCDate()
  const date = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  const utc = utcOffsetHours(zone, { year: yyyy, month: mm, day: dd })
  insert.run('UZ', 'uzbekistan', 'Tashkent', lat, lng, utc, zone, date,
    WEEKDAYS[new Date(Date.UTC(yyyy, mm - 1, dd)).getUTCDay()],
    hhmm(fajr), hhmm(sunrise), hhmm(dhuhr), hhmm(asr), hhmm(maghrib), hhmm(isha),
    null, null, null, srcId,
    'the column is called Shuruk, not sunrise, and the page publishes one day with no selector')
  console.log(`  UZ Tashkent ${date} 1 day  [${found.slice(0, 6).join(' ')}]`)
  return 1
}

console.log('='.repeat(70))
console.log(ONLY ? `COLLECTING DAY-RECORDS (${ONLY} only)` : 'COLLECTING DAY-RECORDS')
console.log('='.repeat(70))

/**
 * Tajikistan, which is a different data model rather than a missing number.
 *
 * shuroiulamo.tj publishes a whole month on one page, with no date parameter, in
 * two languages that carry the same numbers. Each prayer is a begin-to-end WINDOW.
 * The reading taken from the markup is:
 *
 *   Фаджр   04:24 - 05:51
 *   Зухр    12:40 - 17:04
 *   Аср     17:05 - 18:43
 *   sunset  18:44 - 19:05     (the makruh column: praying then is forbidden)
 *   Магриб  19:06 - 19:46
 *   Иша     20:36 - 04:23     (past midnight, into the next civil day)
 *
 * The first time of each cell is the prayer. The second is when the window closes,
 * and it is NOT the next prayer: on 2026-09-01 Maghrib closes at 19:46 and Isha does
 * not begin until 20:36, so the authority says there are fifty minutes in which no
 * prayer is due. Computing the close as "the next prayer" would invent a time.
 * Both ends are therefore stored.
 *
 * The column header also names the time the sun sets as makruh, which is a Hanafi
 * ruling carried in the data itself, and it is the only such field any authority in
 * this region publishes.
 */
const TJ_URL = 'https://shuroiulamo.tj/ru/namaz'
const DUHANBE = { lat: 38.5598, lng: 68.7870, zone: 'Asia/Dushanbe' }

async function collectTajikistan () {
  const srcId = upsertSource(db, {
    url: TJ_URL, kind: 'authority-web', authority: 'Управление ислами Душанбе',
    country: 'TJ', reachable: true,
    note: 'A month per page, no date parameter, and the ?date= query is ignored. Two locales carry the same numbers. Each prayer is a begin-to-end window and Isha runs past midnight.',
    retrievedAt: '2026-09-30',
  })

  const r = await get(TJ_URL)
  if (r.status !== 200) {
    console.log(`  TJ FAILED after ${r.attempts} attempts: HTTP ${r.status} ${r.error ?? ''}`)
    problems.push(`TJ Dushanbe: HTTP ${r.status} ${r.error ?? ''}`)
    return 0
  }

  const body = r.body.replace(/<thead[\s\S]*?<\/thead>/i, '')
  const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((c) => c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))

  // "DD - HH:MM" is a window; a bare "HH:MM" is a point. The separator is read from
  // the data rather than assumed, because a site that changes it would otherwise be
  // parsed into silently swapped numbers.
  const WINDOW = /^\s*(\d{1,2}:\d{2})\s*(?:[-–—]|до|to)\s*(\d{1,2}:\d{2})\s*$/i
  const POINT = /^\s*(\d{1,2}:\d{2})\s*$/

  let total = 0
  let windows = 0
  let months = new Set()

  tx(db, () => {
    for (const cells of rows) {
      // Column 1 is DD.MM.YYYY, column 2 is the Hijri date.
      const dm = (cells[1] ?? '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
      if (!dm) continue
      const day = Number(dm[1])
      const month = Number(dm[2])
      const year = Number(dm[3])
      const hijri = cells[2] ?? null
      if (month < 1 || month > 12) continue
      if (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) continue

      // Six time columns: fajr, dhuhr, asr, sunset, maghrib, isha.
      const parsed = cells.slice(3, 9).map((c) => {
        const w = (c ?? '').match(WINDOW)
        if (w) return { start: hhmm(w[1]), end: hhmm(w[2]), window: true }
        const p = (c ?? '').match(POINT)
        if (p) return { start: hhmm(p[1]), end: null, window: false }
        return { start: null, end: null, window: false }
      })
      if (parsed.filter((x) => x.start != null).length < 5) continue
      windows += parsed.filter((x) => x.window).length

      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      months.add(`${year}-${month}`)
      const utc = utcOffsetHours(DUHANBE.zone, { year, month, day })
      insert.run('TJ', 'tajikistan', 'Dushanbe', DUHANBE.lat, DUHANBE.lng, utc, DUHANBE.zone, date,
        WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
        parsed[0].start, null, parsed[1].start, parsed[2].start, parsed[4].start, parsed[5].start,
        // Column 4 is the makruh sunset, not a sunrise. The schema's `sunset` holds
        // it and `sunrise` stays NULL because the authority publishes no sunrise.
        parsed[3].start, null, null, srcId,
        `windows from the authority: fajr ${parsed[0].start != null && parsed[0].end != null ? 'yes' : 'point'}, isha ${parsed[5].end != null && parsed[5].end < parsed[5].start ? 'crosses midnight' : 'point'}; hijri ${hijri}; no sunrise published`,
        parsed[0].end, parsed[1].end, parsed[2].end, parsed[4].end, parsed[5].end)
      total++
    }
  })

  console.log(`  TJ Dushanbe   ${total} day-records across ${[...months].join(', ')}, ${windows} windows parsed`)
  console.log('     the authority publishes a window per prayer, a makruh sunset, and no sunrise')
  console.log('     Isha runs past midnight, so the day_records day_offset columns are the only')
  console.log('     way to place it on a calendar')
  return total
}

const jobs = {
  KZ: collectKazakhstan,
  RU: collectRussia,
  KG: collectKyrgyzstan,
  UZ: collectUzbekistan,
  TJ: collectTajikistan,
}

// What a complete collection looks like. The Kazakh figure is 10 cities of 365
// days, the Kyrgyz one is 5 cities of 365, and the Russian one is 3 cities of the
// single month each of them was identified as, deduplicated across captures.
const EXPECTED = { KZ: 3650, RU: 91, KG: 1825, UZ: 1, TJ: 30 }

for (const [code, fn] of Object.entries(jobs)) {
  if (ONLY && ONLY !== code) continue
  const have = db.prepare('SELECT COUNT(*) n FROM day_records WHERE country = ?').get(code).n
  // The skip test is "do we hold everything", not "do we hold anything". An
  // interrupted run that fetched four of ten Kazakh cities left 1,460 records
  // behind, and a bare `if (have) skip` then refused to fetch the other six
  // forever. A partial sample is the worst outcome here, because it is
  // indistinguishable from a complete one in every downstream figure.
  const want = EXPECTED[code]
  if (have >= want && !FORCE) {
    console.log(`  ${code} holds ${have} of an expected ${want} records, complete, skipping (use --force)`)
    continue
  }
  if (have > 0) console.log(`  ${code} holds ${have} of an expected ${want} records, refetching the missing ones`)
  const n = await fn()
  console.log(`  ${code} stored ${n} this run`)
}

// Score the engine against everything now stored, so the residuals are in the
// database and the verification step below is pure SQL.
console.log('')
console.log('  scoring the engine against every stored record')
const records = db.prepare('SELECT * FROM day_records').all()
const outStmt = db.prepare(`
  INSERT INTO engine_output (day_record_id, engine_rev, fajr, sunrise, dhuhr, asr, maghrib, isha, midnight)
  VALUES (?,?,?,?,?,?,?,?,?)
  ON CONFLICT (day_record_id, engine_rev) DO UPDATE SET
    fajr=excluded.fajr, sunrise=excluded.sunrise, dhuhr=excluded.dhuhr, asr=excluded.asr,
    maghrib=excluded.maghrib, isha=excluded.isha, midnight=excluded.midnight
`)
tx(db, () => {
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: r.method_id, allowUnconfirmed: true,
    })
    outStmt.run(r.id, ENGINE_REV, t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha, t.midnight)
  }
})
// Counting with .all() and taking .length returns the number of result rows,
// which is 1 for any aggregate, and silently under-reports everything. It is
// the kind of bug that would have let an empty engine_output table read as
// "one row" instead of "nothing was scored".
console.log(`  engine_output rows   ${db.prepare('SELECT COUNT(*) n FROM engine_output').get().n}`)

console.log('')
const byCountry = db.prepare('SELECT country, COUNT(*) n FROM day_records GROUP BY country ORDER BY country').all()
console.log('  stored by country:')
for (const r of byCountry) console.log(`    ${r.country}  ${String(r.n).padStart(5)} day-records`)

const total = db.prepare('SELECT COUNT(*) n FROM day_records').get().n
console.log(`  day_records total    ${total}`)

if (problems.length) {
  // Not a warning. A partial collection is a smaller sample wearing the same
  // label, and everything downstream would quote it without saying so.
  console.log('')
  console.log(`  ${problems.length} source(s) could not be read:`)
  for (const p of problems) console.log(`    ${p}`)
  console.log('')
  console.log('  The records that were read are kept, and this run exits non-zero so the')
  console.log('  pipeline cannot report success on a partial sample. Re-run to fill the gap;')
  console.log('  stored countries are skipped unless --force is given.')
  db.close()
  process.exit(1)
}
db.close()
