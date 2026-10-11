// Does the engine actually report a day offset when a prayer crosses midnight?
//
// The offset columns were added to engine_output so that an Isha after local
// midnight is recorded as falling on the next civil day rather than being folded
// into a 24-hour residual. If the computation is wrong then the columns are all
// zero, which is worse than not having them: the schema asserts the case is
// handled and nothing checks that it is.
//
// The engine's own debug output exposes ishaUnwrapped, which is the value BEFORE
// fixHour folds it, so the correct answer is available to compare against. This
// prints both and counts.

import { open } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()

// Murmansk in late August is the case that motivated this: Isha is genuinely
// after local midnight there.
const cases = [
  { label: 'Murmansk 2026-08-15', lat: 68.9585, lng: 33.0827, utc: 3, date: { year: 2026, month: 8, day: 15 }, method: 'rf' },
  { label: 'Murmansk 2026-06-21', lat: 68.9585, lng: 33.0827, utc: 3, date: { year: 2026, month: 6, day: 21 }, method: 'rf' },
  { label: 'Petropavl 2026-06-23', lat: 54.8622, lng: 69.15, utc: 5, date: { year: 2026, month: 6, day: 23 }, method: 'kazakhstan' },
  { label: 'Almaty 2026-03-10', lat: 43.2383, lng: 76.8897, utc: 5, date: { year: 2026, month: 3, day: 10 }, method: 'kazakhstan' },
]

console.log('label                     isha     unwrapped   offset  truth')
let allZero = true
for (const c of cases) {
  const t = computePrayerTimes({
    latitude: c.lat, longitude: c.lng, utcOffset: c.utc,
    date: c.date, method: c.method, allowUnconfirmed: true, debug: true,
  })
  const unwrapped = t.debug.ishaUnwrapped
  // The honest answer, from the value the engine had before folding it.
  const truth = Math.floor(unwrapped / 24)
  const reported = t.ishaDayOffset ?? '(absent)'
  // NaN is not equal to NaN, so a case where the prayer does not exist at all
  // compared unequal and the summary said MISMATCH while the real cases agreed.
  // The verdict has to be about cases that HAVE an answer.
  const haveAnswer = Number.isFinite(unwrapped)
  if (haveAnswer && reported !== truth) allZero = false
  console.log(`  ${c.label.padEnd(24)} ${Number.isFinite(t.isha) ? t.isha.toFixed(4) : 'NaN'}  ${Number.isFinite(unwrapped) ? unwrapped.toFixed(4) : 'NaN'}   ${String(reported).padStart(5)}  ${haveAnswer ? String(truth) : '(no answer)'}`)
}

console.log('')
console.log(allZero
  ? '  the reported offsets match the unwrapped values on every case that has an answer'
  : '  MISMATCH: the reported offset does not follow from the unwrapped value')

// And the same question across every stored record, because a single case proves
// nothing about a rule.
const records = db.prepare("SELECT * FROM day_records WHERE country='RU' ORDER BY date").all()
let rowsWithTruth = 0
let reportedCorrect = 0
for (const r of records) {
  const [y, m, d] = r.date.split('-').map(Number)
  const t = computePrayerTimes({
    latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
    date: { year: y, month: m, day: d }, method: r.method_id, allowUnconfirmed: true, debug: true,
  })
  const truth = Math.floor(t.debug.ishaUnwrapped / 24)
  if (truth === 0) continue
  rowsWithTruth++
  if ((t.ishaDayOffset ?? -99) === truth) reportedCorrect++
}
console.log('')
console.log(`  across the ${records.length} stored Russian records, ${rowsWithTruth} have an Isha on a later civil day`)
console.log(`  the engine reports the right offset on ${reportedCorrect} of them`)

db.close()
