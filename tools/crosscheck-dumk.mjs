// Cross-validates the calculation core against the Spiritual Administration of
// Muslims of Kazakhstan's own public API.
//
// This is a stronger oracle than anything a competitor publishes. It is the
// authority's own machine-readable output, it covers 5,694 places down to
// railway halts, it needs no key, and it returns imsak, sunset and midnight as
// separate fields that every competitor collapses away.
//
// It also settles a question the Russia baseline could not: whether our engine
// agrees with an authority or only with other websites. It may well not agree,
// and if it does not, the gap is the specification.
//
// Run: node tools/crosscheck-dumk.mjs

import { computePrayerTimes, formatTime } from '../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const API = 'https://api.muftyat.kz'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const YEAR = 2026

// Spread chosen to span the latitude range Kazakhstan actually covers, so the
// high-latitude regime and the mid-latitude regime are both exercised.
const PLACES = [
  ['Алматы', 43.238, 76.8897],
  ['Астана', 51.133333, 71.433333],
  ['Шымкент', 42.3417, 69.5901],
  ['Ақтау', 43.6509, 51.1603],
  ['Атырау', 47.0944, 51.9238],
  ['Қарағанды', 49.8067, 73.085],
  ['Өскемен', 49.9483, 82.6275],
  ['Павлодар', 52.2871, 76.9674],
  ['Костанай', 53.2097, 63.6226],
  ['Петропавл', 54.8667, 69.15],
  ['Талдықорған', 42.5233, 72.4939],
  ['Жезқазған', 47.7833, 67.7],
  ['Бейнеу', 45.3247, 55.7728],
  ['Тұркістан', 43.2973, 68.2518],
]

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

function toDecimal (hhmm) {
  if (!hhmm) return null
  const [h, m] = hhmm.trim().split(':').map(Number)
  return h + m / 60
}

/** Signed minute difference measured the short way around the clock. */
function delta (got, want) {
  const a = toDecimal(got)
  const b = toDecimal(want)
  if (a == null || b == null) return null
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}

function stats (xs) {
  const v = xs.filter(Number.isFinite).map(Math.abs)
  if (!v.length) return { n: 0 }
  v.sort((a, b) => a - b)
  return {
    n: v.length,
    meanAbs: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2),
    p50: +v[Math.floor(v.length * 0.5)].toFixed(2),
    p95: +v[Math.floor(v.length * 0.95)].toFixed(2),
    max: +v[v.length - 1].toFixed(2),
  }
}

const perField = Object.fromEntries(FIELDS.map((f) => [f, []]))
const perFieldHanafi = Object.fromEntries(FIELDS.map((f) => [f, []]))
const perFieldShafi = Object.fromEntries(FIELDS.map((f) => [f, []]))
const cityRows = []
let unreachable = 0
let imsakNote = null

for (const [name, lat, lng] of PLACES) {
  const url = `${API}/prayer-times/${YEAR}/${lat}/${lng}`
  const res = await fetch(url, { headers: { 'user-agent': UA } })
  if (!res.ok) {
    console.log(`  ${name.padEnd(14)} HTTP ${res.status}`)
    continue
  }
  const body = await res.json()
  const days = body.result ?? []
  if (!days.length) { console.log(`  ${name.padEnd(14)} empty`); continue }

  // Every place in Kazakhstan has been UTC+5 since March 2024.
  const utcOffset = 5
  let worst = 0
  let worstField = ''
  let worstDate = ''
  let n = 0

  for (const d of days) {
    const [y, mo, da] = d.Date.split('-').map(Number)
    const date = { year: y, month: mo, day: da }
    for (const [factor, bucket] of [[1, perFieldShafi], [2, perFieldHanafi]]) {
      const mine = computePrayerTimes({
        latitude: lat, longitude: lng, utcOffset, date, method: 'mwl', shadowFactor: factor,
      })
      for (const f of FIELDS) bucket[f].push(delta(formatTime(mine[f]), d[f]))
    }
    if (factor0(d)) unreachable++
  }

  // Report against the Shafi bucket for Dhuhr and sunrise, which do not depend
  // on the shadow rule, and keep the Asr comparison separate below.
  const mine = computePrayerTimes({
    latitude: lat, longitude: lng, utcOffset, date: parseOne(days[0].Date), method: 'mwl', shadowFactor: 1,
  })
  void mine

  for (const d of days) {
    const date = parseOne(d.Date)
    const m = computePrayerTimes({
      latitude: lat, longitude: lng, utcOffset, date, method: 'mwl', shadowFactor: 1,
    })
    for (const f of FIELDS) {
      const x = delta(formatTime(m[f]), d[f])
      perField[f].push(x)
      if (Number.isFinite(x) && Math.abs(x) > Math.abs(worst)) {
        worst = x; worstField = f; worstDate = d.Date
      }
    }
    n++
  }

  if (imsakNote === null) {
    imsakNote = `imsak ${days[0].imsak} vs fajr ${days[0].fajr} on ${days[0].Date}; sunset ${days[0].sunset} vs maghrib ${days[0].maghrib}`
  }

  cityRows.push({ name, lat, n, worst, worstField, worstDate, sample: days[0] })
}

function parseOne (iso) {
  const [y, m, dd] = iso.split('-').map(Number)
  return { year: y, month: m, day: dd }
}
function factor0 (d) {
  return Number.isNaN(toDecimal(d.isha))
}

console.log('='.repeat(78))
console.log('CROSS-CHECK vs api.muftyat.kz (Spiritual Administration of Muslims of Kazakhstan)')
console.log('='.repeat(78))
console.log(`year ${YEAR}, ${PLACES.length} places, ${FIELDS.length} fields each`)
console.log('our engine run with MWL 18/17, since no DUMK angles are published\n')

for (const r of cityRows) {
  console.log(
    `  ${r.name.padEnd(14)} lat=${String(r.lat).padStart(6)}  n=${r.n}  ` +
    `worst ${r.worstField.padEnd(8)} ${r.worst > 0 ? '+' : ''}${r.worst} min (${r.worstDate})`
  )
}

console.log('\n  agreement with the authority, MWL 18/17 + Shafi Asr:')
for (const f of FIELDS) console.log(`    ${f.padEnd(8)}`, stats(perField[f]))

console.log('\n  Asr only, which shadow rule matches the authority:')
console.log('    Shafi  ', stats(perFieldShafi.asr))
console.log('    Hanafi ', stats(perFieldHanafi.asr))

console.log(`\n  authority fields we do not yet model: ${imsakNote}`)
console.log(`  unreachable-angle days encountered: ${unreachable}`)
