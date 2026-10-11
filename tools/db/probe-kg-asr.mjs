// Why is Kyrgyzstan's Asr off by a constant 1.33 minutes when every other field
// shows a clean half-minute truncation bias?
//
// The measured picture: for Kyrgyzstan the engine reads 0.40 minutes LATE on
// Fajr, sunrise, Maghrib and Isha alike, which is exactly what you get when the
// authority truncates to the whole minute and the engine rounds. Asr should show
// the same. It shows 1.33 minutes EARLY, which is 1.8 minutes the wrong way.
//
// One hypothesis fits that shape: the authority rounds the Asr ANGLE to a whole
// number of degrees before converting it to a time. The Hanafi Asr angle at these
// latitudes runs from about 20 to 23 degrees through the year, so truncating it
// costs up to a degree, and a degree of Asr shadow angle is several minutes.
//
// This tests the hypothesis rather than asserting it. It has to beat the
// unrounded angle, and it has to beat it by more than the noise, or the
// hypothesis is wrong and the 1.33 minutes is still unexplained.

import { open } from './index.mjs'
import { julianDay, sunPosition, sunAngleTime, asrAngle } from '../../src/core/solar.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { formatTime } from '../../src/core/prayer-times.mjs'

const db = open()
const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)

const records = db.prepare(`
  SELECT * FROM day_records WHERE method_id = 'kyrgyzstan' AND asr IS NOT NULL ORDER BY date
`).all()

const FACTOR = 2

/** Our own Asr, with the authority's angle quantisation applied. */
function ourAsr (r, quantise) {
  const [y, m, d] = r.date.split('-').map(Number)
  const jDate = julianDay(y, m, d)
  const angle = asrAngle(jDate, r.lat, FACTOR)
  const q = quantise ? Math.trunc(angle) : angle
  const solar = sunAngleTime(jDate, -q, r.lat, 1)
  if (!Number.isFinite(solar)) return null
  const utc = r.utc_offset
  return solar - r.lng / 15 + utc
}

const rounds = [
  { label: 'no quantisation, as the engine does it', fn: (a) => a },
  { label: 'angle truncated to whole degrees', fn: (a) => Math.trunc(a) },
  { label: 'angle rounded to whole degrees', fn: (a) => Math.round(a) },
  { label: 'angle truncated to half a degree', fn: (a) => Math.trunc(a * 2) / 2 },
  { label: 'angle rounded to half a degree', fn: (a) => Math.round(a * 2) / 2 },
  { label: 'angle truncated to 0.1 degrees', fn: (a) => Math.trunc(a * 10) / 10 },
]

console.log(`Kyrgyzstan Asr, ${records.length} day-records, shadow factor ${FACTOR}`)
console.log('')
console.log('  hypothesis                        meanAbs   signed    p95    max')
const results = []
for (const round of rounds) {
  const deltas = []
  for (const r of records) {
    const v = ourAsr(r, round.label !== rounds[0].label)
    if (v == null || r.asr == null) continue
    // Truncate to the minute, the way the authority is measured to do, so the
    // two are compared on equal terms.
    const ours = Math.floor(v * 60) / 60
    deltas.push(circ(ours - r.asr))
  }
  if (!deltas.length) continue
  const a = deltas.map(Math.abs).sort((x, y) => x - y)
  const mean = deltas.reduce((x, y) => x + y, 0) / deltas.length
  const st = { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1] }
  results.push({ label: round.label, st, mean, deltas })
  console.log(`  ${round.label.padEnd(32)} ${st.mean.toFixed(3).padStart(7)}  ${mean.toFixed(3).padStart(7)}  ${st.p95.toFixed(2).padStart(5)}  ${st.max.toFixed(2).padStart(5)}`)
}

const best = results.slice().sort((a, b) => a.st.mean - b.st.mean)[0]
const base = results[0]
console.log('')
console.log(`  best: ${best.label} at ${best.st.mean.toFixed(3)} min, against ${base.st.mean.toFixed(3)} for no quantisation`)
console.log(best.st.mean < base.st.mean * 0.5
  ? `  the hypothesis is supported: quantising the angle removes more than half the error`
  : '  the hypothesis is NOT supported, the 1.33 minutes is still unexplained')

// Seasonal shape. A constant offset and a quantisation error look different: a
// quantisation error varies through the year as the angle crosses whole degrees,
// a constant offset does not.
console.log('')
console.log('  the signed Asr residual by month, unrounded:')
const byMonth = new Map()
for (let i = 0; i < records.length; i++) {
  const m = Number(records[i].date.slice(5, 7))
  if (!byMonth.has(m)) byMonth.set(m, [])
  byMonth.get(m).push(base.deltas[i])
}
for (const m of [...byMonth.keys()].sort()) {
  const v = byMonth.get(m)
  const mean = v.reduce((x, y) => x + y, 0) / v.length
  const sd = Math.sqrt(v.reduce((x, y) => x + (y - mean) ** 2, 0) / v.length)
  console.log(`    month ${String(m).padStart(2)}  signed mean ${mean.toFixed(3).padStart(7)}  sd ${sd.toFixed(3)}`)
}

db.close()
