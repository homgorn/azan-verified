// The Kazakh result, stated once, against the configuration that actually shipped.
//
// Three configurations are compared over the same 3,650 stored records:
//
//   shipped    one global offset of 4.4, no bands, the angles fitted against it
//   bandsOnly  the correct per-city offset applied but the old angles kept
//   now        the correct offset on Dhuhr, Asr and Maghrib only, twilight fields
//              left unshifted, and every angle re-solved jointly with that
//
// The middle one is in the comparison because it is the tempting stopping point.
// It fixes Dhuhr and Asr and quietly breaks sunrise, and a reader who only
// spot-checked Dhuhr would never notice. Reporting it is the point.
//
// Run: node tools/site/verify-kz-final.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })
const method = getMethod('kazakhstan')

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const rows = db
  .prepare(`select place_label, lat, lng, utc_offset, date, fajr, sunrise, dhuhr, asr, maghrib, isha from day_records where country = 'KZ'`)
  .all()
const cases = rows.map((r) => {
  const [y, m, d] = r.date.split('-').map(Number)
  return { label: r.place_label, lat: r.lat, latBand: r.lat < 47.956 ? 'south' : 'north', pub: r, date: { year: y, month: m, day: d } }
})

const SHIPPED = {
  fajrAngle: 15.7,
  ishaAngle: 14.33,
  sunriseAngle: 2.04,
  maghribAngle: 0.64,
  minutesAdded: 4.4,
  minutesAddedByField: undefined,
  latitudeBands: undefined,
  highLatsFajrFrac: 0.24736,
  highLatsIshaFrac: 0.22659,
  highLatsThreshold: -21.56
}

const BANDS_ONLY = {
  ...SHIPPED,
  minutesAdded: 3,
  latitudeBands: [
    { upTo: 47.956, minutesAdded: 3, maghribDelayMinutes: 0 },
    { upTo: 90, minutesAdded: 5, maghribDelayMinutes: 2 }
  ]
}

const REGISTRY = JSON.parse(JSON.stringify({
  fajrAngle: method.fajrAngle,
  ishaAngle: method.ishaAngle,
  sunriseAngle: method.sunriseAngle,
  maghribAngle: method.maghribAngle,
  minutesAdded: method.minutesAdded,
  minutesAddedByField: method.minutesAddedByField,
  latitudeBands: method.latitudeBands,
  highLatsFajrFrac: method.highLatsFajrFrac,
  highLatsIshaFrac: method.highLatsIshaFrac,
  highLatsThreshold: method.highLatsThreshold
}))

function apply (cfg) {
  method.fajrAngle = cfg.fajrAngle
  method.ishaAngle = cfg.ishaAngle
  method.sunriseAngle = cfg.sunriseAngle
  method.maghribAngle = cfg.maghribAngle
  method.minutesAdded = cfg.minutesAdded
  method.maghribDelayMinutes = 0
  method.minutesAddedByField = cfg.minutesAddedByField
  method.latitudeBands = cfg.latitudeBands
  method.highLatsFajrFrac = cfg.highLatsFajrFrac
  method.highLatsIshaFrac = cfg.highLatsIshaFrac
  method.highLatsThreshold = cfg.highLatsThreshold
}

function score () {
  const per = Object.fromEntries(FIELDS.map((f) => [f, []]))
  const worst = []
  const byCity = new Map()
  for (const c of cases) {
    const t = computePrayerTimes({
      latitude: c.lat, longitude: c.pub.lng, utcOffset: c.pub.utc_offset,
      date: c.date, method: 'kazakhstan', allowUnconfirmed: true
    })
    let w = 0
    for (const f of FIELDS) {
      const p = c.pub[f]
      if (p == null || !Number.isFinite(t[f])) continue
      let e = Math.abs(t[f] - p) * 60
      if (e > 720) e = 1440 - e
      per[f].push(e)
      if (e > w) w = e
    }
    worst.push(w)
    if (!byCity.has(c.label)) byCity.set(c.label, { lat: c.lat, band: c.latBand, worst: [] })
    byCity.get(c.label).worst.push(w)
  }
  const stat = (a) => {
    const s = [...a].sort((x, y) => x - y)
    return { mean: a.reduce((x, y) => x + y, 0) / a.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] }
  }
  return {
    per: Object.fromEntries(FIELDS.map((f) => [f, stat(per[f])])),
    worst: stat(worst),
    over1: worst.filter((x) => x > 1).length,
    over2: worst.filter((x) => x > 2).length,
    byCity
  }
}

const runs = {}
for (const [name, cfg] of [['shipped', SHIPPED], ['bandsOnly', BANDS_ONLY], ['now', REGISTRY]]) {
  apply(cfg)
  runs[name] = score()
}

console.log(`${rows.length} records, ${new Set(rows.map((r) => r.place_label)).size} cities, full 2026`)
console.log('')
console.log('='.repeat(96))
console.log('PER FIELD, mean absolute minutes')
console.log('='.repeat(96))
console.log('field       shipped   bandsOnly        now      change vs shipped')
for (const f of FIELDS) {
  const s = runs.shipped.per[f].mean
  const b = runs.bandsOnly.per[f].mean
  const n = runs.now.per[f].mean
  console.log(`${f.padEnd(10)}${s.toFixed(3).padStart(9)}${b.toFixed(3).padStart(11)}${n.toFixed(3).padStart(11)}   ${(n - s >= 0 ? '+' : '') + (n - s).toFixed(3)}`)
}
console.log('')
console.log('='.repeat(96))
console.log('WORST FIELD OF A DAY — the number a reader actually experiences')
console.log('='.repeat(96))
console.log('')
console.log('config       mean      p50      p95      max    days over 1 min   days over 2 min')
for (const name of ['shipped', 'bandsOnly', 'now']) {
  const w = runs[name].worst
  console.log(
    `${name.padEnd(12)}${w.mean.toFixed(3).padStart(7)}${w.p50.toFixed(3).padStart(9)}${w.p95.toFixed(3).padStart(9)}${w.max.toFixed(3).padStart(9)}` +
    `${String(runs[name].over1).padStart(18)}${String(runs[name].over2).padStart(18)}`
  )
}
console.log('')
const s = runs.shipped.worst
const n = runs.now.worst
console.log(`shipped -> now on the worst field:  mean ${(100 - (n.mean / s.mean) * 100).toFixed(1)}% better` +
  `,  p95 ${(100 - (n.p95 / s.p95) * 100).toFixed(1)}% better` +
  `,  max ${(100 - (n.max / s.max) * 100).toFixed(1)}% better`)

console.log('')
console.log('='.repeat(96))
console.log('PER CITY, SHIPPED AND NOW')
console.log('='.repeat(96))
console.log('')
console.log('city                        lat   band    shipped    now')
for (const [label, c] of [...runs.now.byCity.entries()].sort((a, b) => a[1].lat - b[1].lat)) {
  const mean = (arr) => arr.reduce((x, y) => x + y, 0) / arr.length
  console.log(
    `${label.padEnd(26)}${c.lat.toFixed(3).padStart(6)}   ${c.band.padEnd(7)}` +
    `${mean(runs.shipped.byCity.get(label).worst).toFixed(3).padStart(9)}${mean(c.worst).toFixed(3).padStart(9)}`
  )
}

apply(REGISTRY)
db.close()