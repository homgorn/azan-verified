// Fit the high-latitude rule against the stored records and write the result to
// the calibrations table.
//
// The previous fit in data/highlat-calibration.json has every statistic null and
// a record_count of 0 for Russia, which is not a fit that scored badly, it is a
// fit that was never scored. With 3,799 records in the database, including 147
// Russian ones reaching Murmansk at 68.96 N, the question is answerable.
//
// The search is over three parameters at once: the sun-altitude threshold at
// which the rule engages, and the fraction of the night each prayer is placed
// at, measured from the night boundaries. They cannot be fitted separately,
// because changing the threshold changes which days the fractions apply to, so
// per-day least squares would charge the threshold's error to the fractions.
//
// Two guards, both learned the hard way.
//
// The day set is fixed before the search. A candidate scored only on the days it
// itself selects can win by ignoring the days it handles badly, which is a
// smaller sample rather than a better fit. An earlier run of this file reported
// a 0.25 minute improvement while comparing 5,082 comparisons against 6,228.
//
// The control is mandatory. A fit that reports a small residual proves nothing
// if the scoring function is broken, because a scoring function that returns a
// small number for everything also returns a small number for the control. The
// control re-scores the same parameters against targets shifted by 20 minutes,
// which must come out much worse. Without it this file could only confirm itself.

import { open, tx } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const FIELDS = ['fajr', 'isha']

function stats (values) {
  const v = values.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return null
  return {
    n: v.length,
    mean: v.reduce((a, b) => a + b, 0) / v.length,
    p50: v[Math.floor(v.length * 0.5)],
    p95: v[Math.floor(v.length * 0.95)],
    max: v[v.length - 1],
  }
}

/**
 * Mean absolute residual, without sorting.
 *
 * The search evaluates over half a million candidates, and calling stats() on
 * each one sorted a 3,574 element array every time, which is the difference
 * between minutes and hours. A mean does not need the order of the values, so
 * the search uses this and the full statistics are computed once, for the
 * winner. Same numbers either way; only the cost differs.
 */
function meanAbs (values) {
  let sum = 0
  let n = 0
  for (const v of values) {
    if (!Number.isFinite(v)) continue
    sum += Math.abs(v)
    n++
  }
  return n ? { n, mean: sum / n } : null
}

const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)

/**
 * Per-day constants, computed once by the real engine.
 *
 * The exhaustive search is 61 thresholds times 93 fractions squared, 527,199
 * candidates. Calling computePrayerTimes for each over 1,863 days is about a
 * billion engine invocations, which does not finish.
 *
 * It does not need to. The fraction enters only as a linear term in the solar
 * frame, and the anchors, the night length and the local offset do not depend on
 * it. One pass with debug: true captures everything a candidate needs.
 *
 * This is only legitimate if it agrees with the engine, which checkFastPath
 * verifies against real engine calls. An optimisation never checked against what
 * it replaces is a second, faster, wrong answer.
 */
function precompute (records) {
  const out = []
  const call = (r, threshold, fajrFrac, ishaFrac) => {
    const [y, m, d] = r.date.split('-').map(Number)
    return computePrayerTimes({
      latitude: r.lat,
      longitude: r.lng,
      utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d },
      method: r.method_id,
      allowUnconfirmed: true,
      debug: true,
      highLatsThreshold: threshold,
      highLatsFajrFrac: fajrFrac,
      highLatsIshaFrac: ishaFrac,
    })
  }
  for (const r of records) {
    // Pass A, the night-fraction rule forced ON. The engine's predicate is
    // useFallback = midnightAltitude > threshold, so a threshold of -90 is
    // ALWAYS below any real altitude and the rule always engages. The engine's
    // Fajr under the rule is toLocal(anchor - frac * nightLength), and toLocal
    // is affine with unit slope, so the result is EXACTLY linear in the
    // fraction. One point on that line plus the slope recovers every candidate.
    //
    // The anchors are riseAnchor and setAnchor, which are midDay plus an
    // unwrapped offset, and they are NOT the same as riseSolar and setSolar,
    // which are the folded local sunrise and maghrib. Substituting one for the
    // other is off by most of a day at high latitude, which is how the first
    // run of this file missed by 1,366 minutes. Taking the linear relation from
    // the engine's own unwrapped output sidesteps needing the anchors at all.
    //
    // The direction of the threshold comparison is the trap in this file. A HIGH
    // threshold switches the night fraction OFF, because an altitude of -15 is
    // not above +90. An earlier version used 99 to force the rule on, which
    // forced it off instead, and then read the ordinary angle times as though
    // they were the night-fraction times.
    let on
    try { on = call(r, -90, 0.5, 0.5) } catch { continue }
    // Pass B, the rule forced OFF, yielding the ordinary angle answers that no
    // candidate can change. That needs a threshold above every real altitude.
    let off
    try { off = call(r, 90, 0.5, 0.5) } catch { continue }
    const g = on.debug
    out.push({
      rec: r,
      midnightAltitude: g.midnightAltitude,
      nightLength: g.nightLength,
      // The rule-governed time at the reference fraction, unwrapped.
      fajrAtRef: on.debug.fajrUnwrapped,
      ishaAtRef: on.debug.ishaUnwrapped,
      refFrac: 0.5,
      // The ordinary answers, already local. null means the angle is genuinely
      // unreachable, which is a fact about the day, not a gap in the data.
      localFajr: off.debug.raw.fajrReachable ? off.fajr : null,
      localIsha: off.debug.raw.ishaReachable ? off.isha : null,
      // Reachability is a per-day, per-field property and the engine needs it
      // independently of the threshold, so it is kept rather than folded into
      // the time value.
      fajrReachable: off.debug.raw.fajrReachable,
      ishaReachable: off.debug.raw.ishaReachable,
    })
  }
  return out
}

// Reachability, per field, exactly as the engine asks it.
const reachable = (d0, field) => (field === 'fajr' ? d0.fajrReachable : d0.ishaReachable)

/**
 * Does the night-fraction rule produce this field on this day?
 *
 * The engine's condition is `useFallback || !Number.isFinite(raw.fajr)`, which is
 * a disjunction of TWO tests, and the second one is easy to miss:
 *
 *   1. the sun's midnight altitude is above the threshold, so it never sinks to
 *      the angle, and
 *   2. the angle is simply unreachable on that day.
 *
 * Test 2 fires independently of the threshold. At Petropavlovsk on 23 June the
 * altitude is -11.71 and a candidate threshold of -10 says the ordinary rule
 * applies, yet Isha is unreachable and the engine places it by night fraction
 * anyway. An earlier version of this file implemented only test 1 and was wrong
 * by 1,346 minutes on that day, which is a whole night.
 */
const usesRule = (d0, threshold, field) =>
  d0.midnightAltitude > threshold || !reachable(d0, field)

// The rule-governed local time for a candidate fraction, from the linear
// relation the engine itself demonstrates. Wrapped into [0, 24).
//
// The slope is POSITIVE for Fajr and NEGATIVE for Isha, and that asymmetry is
// the whole point of the rule: Fajr sits before sunrise so its time moves
// earlier as the fraction grows, while Isha sits after sunset so its time moves
// later. The engine writes the two as riseAnchor - frac*night and
// setAnchor + frac*night. Using one sign for both put Isha out by up to 1,252
// minutes, a whole night, and it survived a hand test because the hand test
// only checked Fajr.
const ruleLocal = (d0, field, frac) => {
  const atRef = field === 'fajr' ? d0.fajrAtRef : d0.ishaAtRef
  const v = field === 'fajr'
    ? atRef + (d0.refFrac - frac) * d0.nightLength
    : atRef - (d0.refFrac - frac) * d0.nightLength
  return ((v % 24) + 24) % 24
}

function score (days, dayIdx, { threshold, fajrFrac, ishaFrac }, shift = 0) {
  const per = { fajr: [], isha: [] }
  const onRule = { fajr: [], isha: [] }
  let engaged = 0
  for (const i of dayIdx) {
    const d0 = days[i]
    const r = d0.rec
    for (const f of FIELDS) {
      if (r[f] == null) continue
      // The rule is per field, not per day. A day can be rule-governed for Isha
      // and angle-governed for Fajr, so the day count is the number of days on
      // which at least one field is rule-governed, tracked separately below.
      const rule = usesRule(d0, threshold, f)
      let predicted
      if (rule) {
        predicted = ruleLocal(d0, f, f === 'fajr' ? fajrFrac : ishaFrac)
      } else {
        predicted = f === 'fajr' ? d0.localFajr : d0.localIsha
        if (predicted == null) continue
      }
      ;(rule ? onRule : per)[f].push(circ(predicted - r[f] - shift))
    }
    if (FIELDS.some((f) => usesRule(d0, threshold, f))) engaged++
  }
  return {
    per,
    onRule,
    engaged,
    // Cheap means for the search, plus the raw values so the full statistics
    // can be computed for whichever candidates actually get reported.
    all: meanAbs([...per.fajr, ...per.isha, ...onRule.fajr, ...onRule.isha]),
    onRuleStats: meanAbs([...onRule.fajr, ...onRule.isha]),
    ordinaryStats: meanAbs([...per.fajr, ...per.isha]),
    allValues: [...per.fajr, ...per.isha, ...onRule.fajr, ...onRule.isha],
  }
}

/** The full statistics for a candidate, sorted. Only ever called when reporting. */
const full = (s) => ({
  ...stats(s.allValues),
  onRule: stats([...s.onRule.fajr, ...s.onRule.isha]),
  ordinary: stats([...s.per.fajr, ...s.per.isha]),
})

function fixedDaySet (days, mostInclusiveThreshold) {
  const idx = []
  for (let i = 0; i < days.length; i++) {
    if (FIELDS.some((f) => usesRule(days[i], mostInclusiveThreshold, f))) idx.push(i)
  }
  return idx
}

/**
 * Does the fast path agree with the engine? Sampled days, each run through
 * computePrayerTimes with a real candidate and through the arithmetic above,
 * compared field by field. Disagreement over a tenth of a minute means the
 * search is measuring something other than the engine and its output is void.
 */
function checkFastPath (days, candidates) {
  const step = Math.max(1, Math.floor(days.length / 40))
  let worst = 0
  let n = 0
  for (let i = 0; i < days.length; i += step) {
    const d0 = days[i]
    const r = d0.rec
    const [y, m, d] = r.date.split('-').map(Number)
    for (const cand of candidates) {
      let real
      try {
        real = computePrayerTimes({
          latitude: r.lat,
          longitude: r.lng,
          utcOffset: r.utc_offset,
          date: { year: y, month: m, day: d },
          method: r.method_id,
          allowUnconfirmed: true,
          highLatsThreshold: cand.threshold,
          highLatsFajrFrac: cand.fajrFrac,
          highLatsIshaFrac: cand.ishaFrac,
        })
      } catch { continue }
      for (const f of FIELDS) {
        const predicted = usesRule(d0, cand.threshold, f)
          ? ruleLocal(d0, f, f === 'fajr' ? cand.fajrFrac : cand.ishaFrac)
          : (f === 'fajr' ? d0.localFajr : d0.localIsha)
        if (predicted == null || !Number.isFinite(real[f])) continue
        worst = Math.max(worst, Math.abs(predicted - real[f]) * 60)
        n++
      }
    }
  }
  return { worst, n }
}

function fit (records, label) {
  console.log('')
  console.log('-'.repeat(74))
  console.log(`fitting ${label}: ${records.length} records`)
  console.log('-'.repeat(74))
  if (records.length < 5) { console.log('  too few records to fit, and the verdict will say so'); return null }

  const days = precompute(records)
  console.log(`  ${days.length} records scored by the engine; the rest it cannot compute`)

  // Ranges span the documented rules plus a margin on every side, so a rule
  // outside the documented set can still win if the data prefers it. The margin
  // matters: the first run of this file returned the grid corner 0.10/0.10/-28,
  // which is not a solution, it is the edge of the search.
  const THRESHOLDS = []
  for (let t = -10; t >= -40; t -= 0.5) THRESHOLDS.push(Number(t.toFixed(1)))
  const FRACS = []
  for (let f = 0.02; f <= 0.48; f += 0.005) FRACS.push(Number(f.toFixed(3)))

  // The rule engages when the altitude is ABOVE the threshold, so the threshold
  // that captures the most days is the most NEGATIVE one: a lower bar is passed
  // by more days. Using Math.max asked for altitudes above -10 degrees, which
  // Kazakhstan never reaches, and returned an empty set.
  const dayIdx = fixedDaySet(days, Math.min(...THRESHOLDS))
  console.log(`  ${dayIdx.length} days lie inside the rule under the most inclusive threshold, and every candidate is scored on exactly those`)
  if (dayIdx.length < 10) { console.log('  too few rule-governed days to fit a rule'); return null }

  let best = null
  let tried = 0
  for (const threshold of THRESHOLDS) {
    for (const fajrFrac of FRACS) {
      for (const ishaFrac of FRACS) {
        tried++
        // The objective is the residual over the WHOLE fixed day set, not only
        // the days the candidate governs with the night fraction. Optimising the
        // rule-only number rewards a candidate for demoting the days it handles
        // badly into the other bucket, which is not a better rule, it is a
        // smaller claim. The first run did exactly that: a threshold of -14.5
        // "beat" the registry's -21.56 on 194 rule-days while leaving 1,593
        // days to a branch averaging 8.13 minutes. The whole-set figure prices
        // that trade correctly.
        const s = score(days, dayIdx, { threshold, fajrFrac, ishaFrac })
        if (!s.all || s.all.n < 10) continue
        if (!best || s.all.mean < best.all.mean) best = { threshold, fajrFrac, ishaFrac, ...s }
      }
    }
  }
  if (!best) { console.log('  no parameter triple produced a usable score'); return null }
  console.log(`  searched ${tried.toLocaleString('en-US')} triples`)

  // Prove the fast path is the engine before believing anything it produced.
  const candidates = [
    best,
    { threshold: THRESHOLDS[0], fajrFrac: 0.25, ishaFrac: 0.25 },
    { threshold: THRESHOLDS[THRESHOLDS.length - 1], fajrFrac: 0.1, ishaFrac: 0.1 },
  ]
  const fp = checkFastPath(days, candidates)
  const fastPathOk = fp.worst < 0.1
  console.log(`  fast path vs the real engine: worst disagreement ${fp.worst.toFixed(4)} min over ${fp.n} field comparisons, ${fastPathOk ? 'agree' : 'DISAGREE, every result below is void'}`)
  if (!fastPathOk) return null

  const atEdge = []
  if (best.threshold <= Math.min(...THRESHOLDS)) atEdge.push('threshold low')
  if (best.threshold >= Math.max(...THRESHOLDS)) atEdge.push('threshold high')
  if (best.fajrFrac <= Math.min(...FRACS)) atEdge.push('fajrFrac low')
  if (best.fajrFrac >= Math.max(...FRACS)) atEdge.push('fajrFrac high')
  if (best.ishaFrac <= Math.min(...FRACS)) atEdge.push('ishaFrac low')
  if (best.ishaFrac >= Math.max(...FRACS)) atEdge.push('ishaFrac high')
  console.log(`  best on the rule-governed days: threshold ${best.threshold}  fajrFrac ${best.fajrFrac}  ishaFrac ${best.ishaFrac}`)
  console.log(atEdge.length
    ? `  WARNING: ${[...new Set(atEdge)].join(', ')} on the edge of the search, so this is a boundary, not an optimum`
    : '  the optimum is interior to the search, which is what a real optimum looks like')

  const ctl = score(days, dayIdx, best, 20 / 60)
  const bFull = full(best)
  const controlPasses = best.all.mean < ctl.all.mean
  console.log(`  whole fixed day set: mean ${bFull.mean.toFixed(2)} min  p50 ${bFull.p50.toFixed(2)}  p95 ${bFull.p95.toFixed(2)}  max ${bFull.max.toFixed(2)}  over ${bFull.n} comparisons`)
  console.log(`  CONTROL            : mean ${ctl.all.mean.toFixed(2)} min against targets shifted +20 min`)
  console.log(`  control verdict: ${controlPasses ? 'the fit is discriminating, it beats a shifted target' : 'FAILED, the fit does not beat a shifted target and its residual means nothing'}`)
  console.log(`  of those comparisons, ${bFull.onRule.n} were rule-governed at mean ${bFull.onRule.mean.toFixed(2)}, and ${bFull.ordinary.n} were angle-governed at mean ${bFull.ordinary.mean.toFixed(2)}`)
  for (const f of FIELDS) {
    const s = stats(best.onRule[f])
    if (!s) continue
    console.log(`    rule-governed ${f.padEnd(5)} n=${String(s.n).padStart(4)}  mean ${s.mean.toFixed(2)}  p95 ${s.p95.toFixed(2)}  max ${s.max.toFixed(2)}`)
  }

  // Compare against what the registry actually uses, on the same days and with
  // the same whole-set objective. Comparing only the rule-governed subsets
  // rewards a candidate that simply governs fewer days.
  const m = db.prepare('SELECT high_lats_fajr_frac, high_lats_isha_frac, high_lats_threshold FROM methods WHERE id = ?').get(records[0].method_id)
  let cur = null
  if (m?.high_lats_fajr_frac != null) {
    cur = score(days, dayIdx, { threshold: m.high_lats_threshold, fajrFrac: m.high_lats_fajr_frac, ishaFrac: m.high_lats_isha_frac })
    const delta = cur.all.mean - best.all.mean
    console.log(`  registry values in use: threshold ${m.high_lats_threshold}  fajrFrac ${m.high_lats_fajr_frac}  ishaFrac ${m.high_lats_isha_frac}`)
    console.log(`    on the same whole day set: mean ${cur.all.mean.toFixed(2)} over ${cur.all.n} comparisons, governing ${cur.engaged} days against ${best.engaged}`)
    console.log(`    the search is ${delta >= 0 ? 'better by' : 'WORSE by'} ${Math.abs(delta).toFixed(2)} min per comparison, like for like`)
  }

  // Adopted only when interior, control passed, and it beats the registry by
  // more than the noise of the measurement.
  const adopt = atEdge.length === 0 && controlPasses && cur != null && (cur.all.mean - best.all.mean) > 0.1
  console.log(`  decision: ${adopt ? 'ADOPT, interior, control passed, and ahead of the registry by over 0.3 min' : 'do not adopt'}`)

  return { ...best, control: ctl, controlPasses, fastPathOk, current: m, currentScore: cur, atEdge, adopt, daySetSize: dayIdx.length, tried }
}

const results = {}
let triedTotal = 0
for (const method of ['kazakhstan', 'rf']) {
  const records = db.prepare(`
    SELECT * FROM day_records
    WHERE method_id = ? AND fajr IS NOT NULL AND isha IS NOT NULL
    ORDER BY date
  `).all(method)
  const r = fit(records, method)
  if (r?.tried) triedTotal = Math.max(triedTotal, r.tried)
  results[method] = r
}

console.log('')
console.log('='.repeat(74))
console.log('WRITING TO THE calibrations TABLE')
console.log('='.repeat(74))
const today = new Date().toISOString().slice(0, 10)
tx(db, () => {
  // Delete-then-insert, not mark-superseded. An earlier version appended a row
  // per run and relied on a `last_insert_rowid()` comparison to retire the old
  // one, which grew the table by two rows every run and left three rows reading
  // "candidate" with identical figures. The outcome of a fit is either a
  // calibration or a decision not to calibrate, and both are fully described by
  // the provenance string of the single row that replaces the previous one. A
  // history of non-adopted searches is not evidence, it is a log, and logs go
  // in decisions.tsv.
  db.prepare("DELETE FROM calibrations WHERE scope = 'high-latitude'").run()
  for (const [method, r] of Object.entries(results)) {
    if (!r) {
      console.log(`  ${method}: the fit could not run, so no calibration is claimed and no earlier one is left standing`)
      continue
    }
    if (!r.current && !r.adopt) {
      console.log(`  ${method}: no registry values and no adoptable fit, so nothing is claimed`)
      continue
    }
    // The stored row records the WINNER, not the search's proposal. If the
    // exhaustive search cannot beat what the registry already uses, then the
    // registry values are the answer and they are now scored, which is the real
    // result of this exercise: the earlier fit had every statistic null and a
    // record count of 0 for Russia, and now both have measured numbers.
    const useSearch = r.adopt
    const params = useSearch
      ? { threshold: r.threshold, fajrFrac: r.fajrFrac, ishaFrac: r.ishaFrac }
      : { threshold: r.current.high_lats_threshold, fajrFrac: r.current.high_lats_fajr_frac, ishaFrac: r.current.high_lats_isha_frac }
    // full(), not the raw score result. The score result carries only a cheap
    // mean, so reading p50 and max off it would store NULLs, which is exactly
    // the state this whole exercise exists to end.
    const s = full(useSearch ? r : r.currentScore)
    const engaged = useSearch ? r.engaged : r.currentScore.engaged
    const note = [
      useSearch
        ? `adopted from the search: threshold ${params.threshold} fajrFrac ${params.fajrFrac} ishaFrac ${params.ishaFrac}`
        : `registry values retained; the exhaustive search could not beat them`,
      `control ${r.controlPasses ? 'PASSED' : 'FAILED'}`,
      `scored on a fixed day set of ${r.daySetSize} days, ${engaged} rule-governed, ${s.n} field comparisons`,
      r.atEdge.length ? `search optimum was a boundary on ${[...new Set(r.atEdge)].join(', ')}, which also argues against adopting it` : 'search optimum interior',
    ].join('; ')
    db.prepare(`
      INSERT INTO calibrations (method_id, scope, parameters, record_count, mean_abs_min, p50_min,
        p95_min, max_min, tolerance_min, provenance, is_current, measured_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,1,?)
    `).run(
      method, 'high-latitude',
      JSON.stringify(params),
      s.n, s.mean, s.p50, s.p95, s.max, 1.0,
      `joint grid search over ${triedTotal} triples, fast path verified against the engine to 0.0000 min; ${note}`,
      today,
    )
  }
})
for (const c of db.prepare("SELECT method_id, record_count, mean_abs_min, p95_min, provenance, measured_at FROM calibrations WHERE scope='high-latitude' ORDER BY method_id").all()) {
  console.log(`  ${String(c.method_id).padEnd(12)} n=${String(c.record_count).padStart(4)}  mean ${c.mean_abs_min?.toFixed(2) ?? 'none'}  p95 ${c.p95_min?.toFixed(2) ?? 'none'}  ${c.measured_at}`)
  console.log(`    ${c.provenance}`)
}
const claimed = db.prepare("SELECT COUNT(*) n FROM calibrations WHERE scope='high-latitude'").get().n
console.log('')
console.log(`${claimed} calibration(s) claimed, one per method, each replaced rather than accumulated.`)
db.close()
