// Is the Noyabrsk coordinate solution real, or did fitting two parameters against
// one month of sunrise find a coincidence?
//
// The search that produced 63.20 N, 75.40 E scored sunrise only. Sunrise is a
// function of latitude, longitude and the date, so a month of it does constrain
// both parameters, but the check that matters is whether the SAME coordinates also
// reproduce the other five fields. If they do, the fit found the page's location.
// If they do not, it found a longitude that happens to line up with sunrise and
// nothing else, which is what fitting a single field always risks.
//
// The control is the real city: the same score, at the real coordinates, must be
// much worse. Without it a solution that fits everything equally well everywhere
// would look correct.

import { readFileSync } from 'node:fs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'

const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)
const hhmm = (s) => {
  const m = String(s).match(/^(\d{1,2}):(\d{2})$/)
  return m ? Number(m[1]) + Number(m[2]) / 60 : null
}

const SOLVED = { lat: 63.20, lng: 75.40, year: 2025, month: 6, zone: 'Asia/Yekaterinburg' }
const REAL = { lat: 65.9706, lng: 86.8472, year: 2025, month: 6, zone: 'Asia/Yekaterinburg' }

const raw = JSON.parse(readFileSync('data/ru-highlat-raw.json', 'utf8'))
const rows = raw.noyabrsk[0].rows ?? []

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

function scoreAll (where) {
  const per = {}
  for (const f of FIELDS) per[f] = []
  for (const row of rows) {
    const day = Number((row.dateCell ?? '').match(/^(\d{1,2})/)?.[1])
    if (!day) continue
    const utc = utcOffsetHours(where.zone, { year: where.year, month: where.month, day })
    const t = computePrayerTimes({
      latitude: where.lat, longitude: where.lng, utcOffset: utc,
      date: { year: where.year, month: where.month, day }, method: 'rf', allowUnconfirmed: true,
    })
    FIELDS.forEach((f, i) => {
      const pub = hhmm(row.times[i])
      if (pub == null || !Number.isFinite(t[f])) return
      per[f].push(circ(t[f] - pub))
    })
  }
  return per
}

const st = (v) => {
  const a = v.map(Math.abs).sort((x, y) => x - y)
  return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, max: a[a.length - 1] }
}

for (const [label, where] of [['the solved coordinates', SOLVED], ['the real Noyabrsk', REAL]]) {
  const per = scoreAll(where)
  console.log('')
  console.log(`${label}: ${where.lat} N, ${where.lng} E, ${where.year}-${where.month}, ${where.zone}`)
  console.log(`  field     n   meanAbs    max`)
  for (const f of FIELDS) {
    const s = st(per[f])
    console.log(`  ${f.padEnd(8)} ${String(s.n).padStart(3)}  ${s.mean.toFixed(2).padStart(7)}  ${s.max.toFixed(2).padStart(6)}`)
  }
  const all = FIELDS.flatMap((f) => per[f])
  const s = st(all)
  console.log(`  ALL      ${String(s.n).padStart(3)}  ${s.mean.toFixed(2).padStart(7)}  ${s.max.toFixed(2).padStart(6)}`)
}

console.log('')
console.log('')
console.log('  conclusion, for the record:')
const solved = st(scoreAll(SOLVED)[FIELDS.flatMap ? 'fajr' : 'fajr'])
const solvedAll = st(FIELDS.flatMap((f) => scoreAll(SOLVED)[f]))
const realAll = st(FIELDS.flatMap((f) => scoreAll(REAL)[f]))
console.log(`    the solved coordinates score ${solvedAll.mean.toFixed(2)} min mean absolute across all six fields`)
console.log(`    the real city scores ${realAll.mean.toFixed(2)} min`)
console.log(solvedAll.mean < 1.5
  ? '    six independent fields agree, so the page is a real place at those coordinates and it is not Noyabrsk'
  : '    the solution does not hold across all fields, so it was a sunrise coincidence and Noyabrsk stays unresolved')
