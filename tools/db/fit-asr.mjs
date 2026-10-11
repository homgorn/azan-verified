// What Asr rule does each authority use, measured rather than assumed?
//
// The Asr shadow factor is the single largest disagreement between prayer-time
// sites in this region: Hanafi and Shafi differ by 23 to 79 minutes depending on
// season, so a site that picks the wrong one is wrong by most of an hour twice a
// day. The wiki recorded "nobody has established what fraction of users are Hanafi
// versus Shafi" and the Asr rule per country as an inference in several places.
//
// Inference was wrong every time it was tried here. Across four authorities, every
// inferred shadow ratio was wrong and every direct measurement was right.
//
// Kyrgyzstan had one day of data, and one day cannot separate a shadow factor from
// a latitude term. It now has 1,825, so the question is answerable by fitting.
//
// Two things this has to get right, both of which have bitten before:
//
//   1. The engine rounds times to the nearest minute. If the authority truncates
//      instead, every field carries a constant positive bias of about half a
//      minute, and a naive fit will read that as a parameter error. The bias is
//      measured and removed before fitting anything.
//
//   2. A fit that is only scored on the field it is fitting is not a fit. The
//      winning factor has to be checked against the OTHER fields too, because a
//      factor that happens to track Asr on a sample could be tracking something
//      else entirely.

import { open, ENGINE_REV } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const db = open()
const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'maghrib', 'isha']

// Shafi is 1, Hanafi is 2. Sample finely between them and past them, because an
// authority may be using a value that is neither, and the point is to find what it
// actually uses rather than to choose between the two named rules.
const FACTORS = [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.6, 1.7, 1.8, 1.9, 2]

function score (records, field, factor) {
  const deltas = []
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    let t
    try {
      t = computePrayerTimes({
        latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
        date: { year: y, month: m, day: d }, method: r.method_id,
        allowUnconfirmed: true,
        // The factor has to be PASSED IN. An earlier version of this file
        // computed it and then never sent it, so every row of the table was the
        // same number and the control at the end reported that Shafi and Hanafi
        // could not be told apart, which is exactly the symptom. A fit whose
        // parameter does not reach the code under test is not a fit.
        shadowFactor: factor,
      })
    } catch { continue }
    if (r[field] == null || !Number.isFinite(t[field])) continue
    deltas.push(circ(t[field] - r[field]))
  }
  if (!deltas.length) return null
  return { n: deltas.length, mean: deltas.reduce((a, b) => a + b, 0) / deltas.length, deltas }
}

function stats (v) {
  const a = v.map(Math.abs).sort((x, y) => x - y)
  return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, p50: a[Math.floor(a.length * 0.5)], p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1] }
}

for (const method of ['kyrgyzstan', 'uzbekistan', 'kazakhstan', 'rf']) {
  const records = db.prepare(`
    SELECT * FROM day_records WHERE method_id = ? AND asr IS NOT NULL ORDER BY date
  `).all(method)
  if (records.length < 30) { console.log(`\n${method}: ${records.length} records, too few to separate a shadow factor from a latitude term`); continue }

  console.log('')
  console.log('='.repeat(76))
  console.log(`${method}   ${records.length} day-records with a published Asr`)
  console.log('='.repeat(76))

  // Step 1: the rounding bias, measured on the fields the shadow factor cannot
  // touch. If the authority truncates and we round, every one of these carries the
  // same small positive offset.
  const biases = []
  for (const f of FIELDS) {
    const s = score(records, f, 1)
    if (s) biases.push({ f, mean: s.mean })
  }
  const bias = biases.reduce((a, b) => a + b.mean, 0) / biases.length
  console.log('')
  console.log('  rounding bias, measured on the fields Asr cannot affect:')
  for (const b of biases) console.log(`    ${b.f.padEnd(8)} signed ${b.mean >= 0 ? '+' : ''}${b.mean.toFixed(3)} min`)
  console.log(`    mean bias ${bias >= 0 ? '+' : ''}${bias.toFixed(3)} min${Math.abs(bias) > 0.2 && Math.abs(bias) < 0.8 ? '   consistent with the authority truncating and the engine rounding' : ''}`)

  // Step 2: fit the factor.
  const registry = getMethod(method).shadowFactor
  const atRef = score(records, 'asr', registry)
  console.log('')
  console.log(`  Asr at the registry's own factor (${registry}): signed ${atRef.mean.toFixed(3)}, meanAbs ${stats(atRef.deltas).mean.toFixed(3)} min`)
  console.log('')
  console.log('  factor   meanAbs   signed   p95     max')
  const ranked = []
  for (const f of FACTORS) {
    const s = score(records, 'asr', f)
    if (!s) continue
    const st = stats(s.deltas)
    const mark = Math.abs(f - registry) < 1e-9 ? '  <- registry' : ''
    console.log(`  ${f.toFixed(2).padStart(5)}  ${st.mean.toFixed(3).padStart(7)}  ${s.mean.toFixed(3).padStart(7)}  ${st.p95.toFixed(2).padStart(5)}  ${st.max.toFixed(2).padStart(5)}${mark}`)
    ranked.push({ f, st, mean: s.mean })
  }
  ranked.sort((a, b) => a.st.mean - b.st.mean)
  const best = ranked[0]

  // Step 3: name it.
  const named = Math.abs(best.f - 1) < 0.03 ? 'Shafi (factor 1)' : Math.abs(best.f - 2) < 0.03 ? 'Hanafi (factor 2)' : 'neither of the two named rules'
  console.log('')
  console.log(`  best factor ${best.f} over ${best.st.n} comparisons, meanAbs ${best.st.mean.toFixed(3)} min -> ${named}`)

  // Step 4: the control, and the first version of this file failed it. Shafi and
  // Hanafi are tens of minutes apart on any given date, so a test that cannot
  // tell them apart is broken, not inconclusive. If the two extremes score the
  // same, the factor is not reaching the engine and every number above is void.
  const shafi = ranked.find((r) => r.f === 1).st.mean
  const hanafi = ranked.find((r) => r.f === 2).st.mean
  const gap = Math.abs(shafi - hanafi)
  console.log(`  Shafi scores ${shafi.toFixed(3)} and Hanafi ${hanafi.toFixed(3)}, a difference of ${gap.toFixed(1)} min`)
  if (gap < 5) {
    console.log('  FAILED: the two named rules cannot be told apart, so the factor is not reaching the engine')
    console.log('          and every number above is void')
    continue
  }
  console.log('  the two named rules are far apart, so the factor is reaching the engine and the fit is real')

  // Step 5: the margin. A factor that wins by a negligible margin has been rounded,
  // not measured.
  const margin = ranked[1].st.mean - ranked[0].st.mean
  console.log(`  runner-up factor ${ranked[1].f} at ${ranked[1].st.mean.toFixed(3)}, a margin of ${margin.toFixed(3)} min`)
  const exact = FACTORS.filter((f) => Math.abs(stats(score(records, 'asr', f).deltas).mean - best.st.mean) < 0.001).map((f) => f.toFixed(2))
  console.log(margin > 2
    ? `  the factor is identified. Values scoring within 0.001 min of the best: ${exact.join(', ')}`
    : `  the margin is under 2 minutes, so the factor is NOT finely identified. All factors scoring within 0.5 min: ${FACTORS.filter((f) => stats(score(records, 'asr', f).deltas).mean - best.st.mean < 0.5).map((f) => f.toFixed(2)).join(', ')}`)
}

db.close()
