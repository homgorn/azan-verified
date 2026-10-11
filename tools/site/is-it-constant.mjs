// Is the residual a constant offset, or is the model wrong?
//
// The per-field report says Maghrib in Russia is off by 4.354 minutes on average
// and Dhuhr in Tajikistan by 19.966. Those two shapes are completely different
// problems and only one of them is a fudge factor:
//
//   - A CONSTANT offset means the engine is right and the parameter is missing.
//     Sunset plus two minutes is a rule, not a bug. Solvable exactly.
//   - A VARIABLE residual that no offset removes means the model is wrong, and
//     no amount of fitting will hide it.
//
// So this solves, per field, for the single constant that would zero the mean
// residual, then reports how much of the spread that constant fails to explain.
// The unexplained part is the part that has to be fixed properly. Reporting it
// is the whole point: a fudge factor that leaves 20 minutes of structure behind
// is a fudge factor that hides a bug.

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

const groups = db.prepare(`select distinct country, method_id from residuals order by country`).all()

console.log('='.repeat(104))
console.log('IS IT A CONSTANT? solve for the offset that would zero each field, then report what it cannot explain')
console.log('='.repeat(104))

const findings = []

for (const g of groups) {
  const rows = db
    .prepare(`select d.* from day_records d join residuals r on r.day_record_id = d.id where d.country = ? and d.method_id = ? order by d.date`)
    .all(g.country, g.method_id)
  if (!rows.length) continue

  console.log('')
  console.log(`${g.country}  method=${g.method_id}  rows=${rows.length}`)

  for (const field of FIELDS) {
    const deltas = db
      .prepare(
        `select r.${field}_delta as delta from residuals r join day_records d on d.id = r.day_record_id
          where d.country = ? and d.method_id = ? and r.${field}_delta is not null`
      )
      .all(g.country, g.method_id)
      .map((r) => r.delta)
      .filter((v) => Number.isFinite(v))
    if (deltas.length < 5) continue

    const sorted = [...deltas].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length
    const absMean = deltas.reduce((a, b) => a + Math.abs(b), 0) / deltas.length
    const sd = Math.sqrt(deltas.reduce((a, b) => a + (b - mean) ** 2, 0) / deltas.length)

    // Apply the median offset back and see what is left.
    const residualAfter = deltas.map((d) => d - median)
    const absAfter = residualAfter.reduce((a, b) => a + Math.abs(b), 0) / residualAfter.length
    const sdAfter = Math.sqrt(residualAfter.reduce((a, b) => a + (b - mean) ** 2, 0) / residualAfter.length)

    // How much of the mean absolute error does the constant remove?
    const improvement = absMean > 0 ? ((absMean - absAfter) / absMean) * 100 : 0

    console.log(
      `  ${field.padEnd(8)} n=${String(deltas.length).padStart(5)}  mean ${mean.toFixed(3).padStart(8)}  median ${median.toFixed(3).padStart(8)}` +
      `  sd ${sd.toFixed(3).padStart(7)}  |  after offset: mean_abs ${absMean.toFixed(3)} -> ${absAfter.toFixed(3)}` +
      `  (${improvement.toFixed(0)}% removed)  spread sd ${sdAfter.toFixed(3)}`
    )

    findings.push({ country: g.country, method: g.method_id, field, mean, median, absMean, absAfter, sd, sdAfter, improvement, n: deltas.length })
  }
}

console.log('')
console.log('='.repeat(104))
console.log('VERDICT PER FIELD: constant offset, or structure the constant cannot remove')
console.log('='.repeat(104))
console.log('')
console.log('country field      n      offset    abs_err before  after   removed  spread_left  verdict')
for (const f of findings) {
  // A constant explains the error if it removes most of the mean absolute error
  // AND leaves little spread. If the spread survives, the model is wrong.
  const constantEnough = f.improvement > 85 && f.sdAfter < 0.6
  const verdict = constantEnough ? 'CONSTANT — one parameter fixes it' : 'STRUCTURE — needs a model change'
  console.log(
    `${f.country.padEnd(7)}${f.field.padEnd(9)}${String(f.n).padStart(5)}` +
    `${f.median.toFixed(3).padStart(12)}${f.absMean.toFixed(3).padStart(15)}${f.absAfter.toFixed(3).padStart(8)}` +
    `${(f.improvement.toFixed(0) + '%').padStart(10)}${f.sdAfter.toFixed(3).padStart(14)}   ${verdict}`
  )
}

// What do the two worst offenders actually say, day by day?
console.log('')
console.log('='.repeat(104))
console.log('THE TWO WORST OFFENDERS, RAW')
console.log('='.repeat(104))
for (const [country, method, field] of [['RU', 'rf', 'maghrib'], ['TJ', 'tajikistan', 'dhuhr']]) {
  console.log('')
  console.log(`--- ${country} ${method}.${field}`)
  const rows = db
    .prepare(
      `select d.date, d.place_label, d.${field} as published, o.${field} as engine, r.${field}_delta as delta
         from residuals r join day_records d on d.id = r.day_record_id
         join engine_output o on o.day_record_id = d.id
        where d.country = ? and d.method_id = ? and r.${field}_delta is not null
        order by d.date limit 12`
    )
    .all(country, method)
  for (const r of rows) {
    console.log(`  ${r.date}  published ${String(r.published).padStart(10)}  engine ${String(r.engine).padStart(10)}  delta ${String(r.delta).padStart(8)}`)
  }
  const m = getMethod(method)
  console.log(`  method row: fajr=${m.fajrAngle} isha=${m.ishaAngle ?? m.ishaInterval} maghribAngle=${m.maghribAngle} maghribDelay=${m.maghribDelayMinutes} minutesAdded=${m.minutesAdded} shadowFactor=${m.shadowFactor} unconfirmed=${m.unconfirmed}`)
}

db.close()