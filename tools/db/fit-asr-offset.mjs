// Kyrgyzstan's Asr is off by a constant, and the constant is not an angle.
//
// The angle-quantisation hypothesis failed: truncating the Asr angle to whole
// degrees, half degrees or tenths did not improve the residual, and every
// quantisation gave the identical 1.820. An angle error would also vary through
// the year, because the Hanafi Asr angle runs from about 20 to 23 degrees as the
// declination moves.
//
// Measured by month, the residual is flat: -1.80 to -1.90 with a standard
// deviation of about 0.37, in every month of the year. A flat error in a time is
// a time offset, not an angle error.
//
// So the question is only whether a single constant removes it, and whether doing
// so leaves anything behind. A constant that fixes the mean but leaves a large
// spread has merely absorbed one symptom.

import { open, ENGINE_REV } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)

function residuals (records, field, opts = {}) {
  const out = []
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    let t
    try {
      t = computePrayerTimes({
        latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
        date: { year: y, month: m, day: d }, method: r.method_id, allowUnconfirmed: true,
        shadowFactor: opts.shadowFactor,
        // Read under the same name it is passed in. This said opts.asrOffset
        // while every caller passed asrOffsetMinutes, so the engine always
        // received undefined and every report came back identical to the run
        // before the offset existed. A parameter that is silently misnamed is
        // indistinguishable from a parameter that does nothing, which is why the
        // plumbing is tested on its own in check-asr-offset.mjs.
        asrOffsetMinutes: opts.asrOffsetMinutes,
      })
    } catch { continue }
    if (r[field] == null || !Number.isFinite(t[field])) continue
    // The offset is applied INSIDE the engine, through the input override. It is
    // deliberately not added again here: an earlier version of this file added it
    // in both places, the two cancelled, and every row of the report read exactly
    // as it did before the offset existed. The Isha control below is what showed
    // it, because a constant that changes nothing everywhere is the signature of
    // an offset that never arrived.
    out.push(circ(t[field] - r[field]))
  }
  return out
}

function report (label, v) {
  if (!v.length) { console.log(`  ${label.padEnd(34)} no data`); return null }
  const a = v.map(Math.abs).sort((x, y) => x - y)
  const mean = v.reduce((x, y) => x + y, 0) / v.length
  const sd = Math.sqrt(v.reduce((x, y) => x + (y - mean) ** 2, 0) / v.length)
  const st = {
    n: v.length, mean, sd,
    meanAbs: a.reduce((x, y) => x + y, 0) / a.length,
    p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1],
  }
  console.log(`  ${label.padEnd(34)} n=${String(st.n).padStart(4)}  mean ${mean.toFixed(3).padStart(7)}  sd ${st.sd.toFixed(3)}  meanAbs ${st.meanAbs.toFixed(3).padStart(6)}  p95 ${st.p95.toFixed(2).padStart(5)}  max ${st.max.toFixed(2).padStart(5)}`)
  return st
}

for (const method of ['kyrgyzstan', 'kazakhstan', 'rf']) {
  const records = db.prepare(`SELECT * FROM day_records WHERE method_id = ? AND asr IS NOT NULL ORDER BY date`).all(method)
  if (records.length < 30) continue
  console.log('')
  console.log('='.repeat(92))
  console.log(`${method}, Asr, ${records.length} day-records`)
  console.log('='.repeat(92))

  const raw = residuals(records, 'asr')
  const base = report('as the engine stands', raw)

  // The constant that would zero the mean, applied and re-measured.
  const fix = -base.mean
  const fixed = residuals(records, 'asr', { asrOffsetMinutes: fix })
  const after = report(`with a constant of ${fix.toFixed(2)} min`, fixed)

  // And the same constant applied to a field it has no business touching, as the
  // control. If a constant improves Asr it must make the other fields worse; if it
  // improves both, it is not fitting Asr, it is fitting the rounding.
  const other = residuals(records, 'isha', { asrOffsetMinutes: fix })
  const otherBase = residuals(records, 'isha')
  report('Isha, unchanged', otherBase)
  report('Isha, with the same constant', other)

  // The decisive question: does the constant absorb a real offset, or does it
  // just hide a spread? A genuine constant leaves the standard deviation alone.
  console.log('')
  console.log(`  meanAbs ${base.meanAbs.toFixed(3)} -> ${after.meanAbs.toFixed(3)}`)
  console.log(`  standard deviation ${base.sd.toFixed(3)} -> ${after.sd.toFixed(3)}, ` +
    (after.sd < base.sd * 1.1
      ? 'so the spread is unchanged and the constant removed a real offset'
      : 'so the spread grew and the constant is absorbing something else'))
}

db.close()
