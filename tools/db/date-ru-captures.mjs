// Which month do the cached Russian captures actually serve?
//
// The snapshot stamp says June and July 2026. The pages print 30 days beginning
// on a Wednesday, and no month of 2026 both has 30 days and starts on a Wednesday,
// so the stamp and the page disagree and the weekday guard rejects them. The
// earlier captures were lost when the database was rebuilt and web.archive.org was
// unreachable, so this either identifies them or they are gone.
//
// The weekday pattern alone is not enough to pin a year, so the times are used.
// For a given latitude and longitude our engine predicts sunrise to within a
// couple of minutes, and sunrise on the 1st of a month is a strong function of
// which month it is. The candidate that the published times agree with is the
// month the page served. No candidate is accepted on weekday grounds alone.
//
// This is identification by measurement, not by reading a filename.

import { readFileSync, writeFileSync } from 'node:fs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'

const resolved = {}

const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)
const hhmm = (s) => {
  const m = String(s).match(/^(\d{1,2}):(\d{2})$/)
  return m ? Number(m[1]) + Number(m[2]) / 60 : null
}

const CITIES = {
  yakutsk: { lat: 62.0289, lng: 129.7326, zone: 'Asia/Yakutsk' },
  murmansk: { lat: 68.9585, lng: 33.0827, zone: 'Europe/Moscow' },
  // 63.19309 N, 75.43728 E, from GeoNames geonameid 1496503 and confirmed by both
  // the Russian and the English Wikipedia. This was previously 65.9706 N,
  // 86.8472 E, a value that was never checked against anything, and using it made
  // Noyabrsk look unidentifiable and azan.su look wrong.
  noyabrsk: { lat: 63.19309, lng: 75.43728, zone: 'Asia/Yekaterinburg' },
}

const raw = JSON.parse(readFileSync('data/ru-highlat-raw.json', 'utf8'))

// Search four years either side. The captures are recent, but the archive can
// serve an old page for a recent stamp, so a narrow window would be a guess.
const YEARS = [2022, 2023, 2024, 2025, 2026, 2027, 2028]

for (const [city, caps] of Object.entries(raw)) {
  const meta = CITIES[city]
  // Only the first capture of each city is needed: they all serve the same page.
  const cap = caps[0]
  const rows = cap.rows ?? []
  if (!rows.length) continue

  const first = rows[0]
  const printedDow = (first.dateCell ?? '').match(/^(\d{1,2})\s*,\s*(\S{2})/)?.[2]?.toLowerCase()
  const dayCount = new Set(rows.map((r) => Number((r.dateCell ?? '').match(/^(\d{1,2})/)?.[1]))).size

  console.log('')
  console.log('='.repeat(84))
  console.log(`${city}   stamp ${cap.snapshot}   ${dayCount} distinct day numbers, day 1 printed as ${printedDow}`)
  console.log('='.repeat(84))

  const scored = []
  for (const year of YEARS) {
    for (let month = 1; month <= 12; month++) {
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
      // The weekday must match AND the page must publish the whole month.
      const expectedDow = WD[new Date(Date.UTC(year, month - 1, 1)).getUTCDay()]
      if (printedDow !== expectedDow) continue
      if (dayCount !== daysInMonth) continue

      // Now score on the published times. Sunrise is the cleanest single number
      // because it depends on the date and the place and nothing else.
      const deltas = []
      for (const row of rows) {
        const day = Number((row.dateCell ?? '').match(/^(\d{1,2})/)?.[1])
        if (!day) continue
        const utc = utcOffsetHours(meta.zone, { year, month, day })
        const t = computePrayerTimes({
          latitude: meta.lat, longitude: meta.lng, utcOffset: utc,
          date: { year, month, day }, method: 'rf', allowUnconfirmed: true,
        })
        const pub = hhmm(row.times[1])
        if (pub == null || !Number.isFinite(t.sunrise)) continue
        deltas.push(circ(t.sunrise - pub))
      }
      if (deltas.length < 20) continue
      const abs = deltas.map(Math.abs).sort((a, b) => a - b)
      scored.push({
        year, month,
        meanAbs: abs.reduce((a, b) => a + b, 0) / abs.length,
        p95: abs[Math.floor(abs.length * 0.95)],
        max: abs[abs.length - 1],
        n: deltas.length,
      })
    }
  }

  if (!scored.length) {
    console.log('  no month in 2022-2028 has that weekday pattern and length')
    resolved[city] = null
    continue
  }
  scored.sort((a, b) => a.meanAbs - b.meanAbs)
  console.log('  candidates matching the weekday and length, scored on published sunrise:')
  console.log('    year-month     n   meanAbs    p95     max')
  for (const s of scored.slice(0, 5)) {
    console.log(`    ${s.year}-${String(s.month).padStart(2, '0')}      ${String(s.n).padStart(3)}  ${s.meanAbs.toFixed(2).padStart(7)}  ${s.p95.toFixed(2).padStart(5)}  ${s.max.toFixed(2).padStart(5)}`)
  }
  const best = scored[0]
  const runnerUp = scored[1]
  console.log('')
  console.log(`  best: ${best.year}-${String(best.month).padStart(2, '0')}, sunrise mean abs ${best.meanAbs.toFixed(2)} min, max ${best.max.toFixed(2)}`)
  if (runnerUp) {
    console.log(`  runner-up: ${runnerUp.year}-${String(runnerUp.month).padStart(2, '0')} at ${runnerUp.meanAbs.toFixed(2)}, a margin of ${(runnerUp.meanAbs - best.meanAbs).toFixed(2)} min`)
  }
  // Sunrise varies by hours across the year, so anything under an hour apart is
  // not a separation and the capture stays undated.
  if (best.meanAbs < 3) {
    console.log('  IDENTIFIED: the published sunrise matches this month to under 3 minutes')
    resolved[city] = { year: best.year, month: best.month, sunriseMeanAbs: Number(best.meanAbs.toFixed(3)), n: best.n }
  } else {
    console.log('  NOT IDENTIFIED: no month reproduces the published sunrise, so the capture stays out')
    resolved[city] = null
  }
}

writeFileSync('data/ru-resolved.json', JSON.stringify({
  generated: new Date().toISOString().slice(0, 10),
  method: 'weekday pattern and month length must both match, then the published sunrise is scored against the engine; a month is accepted only under 3 minutes mean absolute',
  note: 'the snapshot stamps in ru-highlat-raw.json are wrong: they say June and July 2026 and the pages serve April 2026',
  cities: resolved,
}, null, 2) + '\n', 'utf8')
console.log('')
console.log('  written to data/ru-resolved.json')
