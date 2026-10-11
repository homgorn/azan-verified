// Does the asrOffsetMinutes override actually reach the returned Asr?
//
// tools/db/fit-asr-offset.mjs reported no change for every constant, and the
// reason was not the constant. Two things could produce that: the override never
// arriving, or the harness cancelling it. The Isha control ruled out a wrong
// constant but says nothing about the plumbing, so this tests the plumbing
// directly, on one date, with no database and no statistics.
//
// The baseline is computed with the override explicitly set to zero, NOT left
// unset. Kyrgyzstan now carries asrOffsetMinutes 1.33 in the registry, so an
// unset call already includes it, and comparing an offset call against that
// baseline made this control fail for a correct engine. A test whose baseline is
// the thing under test is measuring the wrong difference.

import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const base = {
  latitude: 42.8746,
  longitude: 74.5698,
  utcOffset: 6,
  date: { year: 2026, month: 9, day: 1 },
  method: 'kyrgyzstan',
  allowUnconfirmed: true,
}

const plain = computePrayerTimes({ ...base, asrOffsetMinutes: 0 })
const fromRegistry = computePrayerTimes(base)
console.log(`  override 0          asr ${plain.asr.toFixed(6)}  (${(plain.asr * 60).toFixed(4)} min)`)
console.log(`  the registry's own  asr ${fromRegistry.asr.toFixed(6)}  (${(fromRegistry.asr * 60).toFixed(4)} min), a difference of ${((fromRegistry.asr - plain.asr) * 60).toFixed(4)} min`)
console.log('    the second line is the registry value reaching the engine, which is the point of')
console.log('    the asrOffsetMinutes column, and the two must differ or the column is dead')

let failed = 0
if (Math.abs(fromRegistry.asr - plain.asr) < 1e-9) {
  console.log('  FAILED: the registry offset has no effect, so asrOffsetMinutes is not wired up')
  failed++
}

for (const mins of [1, 5, -3, 1.33]) {
  const t = computePrayerTimes({ ...base, asrOffsetMinutes: mins })
  const expectedMinutes = plain.asr * 60 + mins
  const diff = t.asr * 60 - expectedMinutes
  const ok = Math.abs(diff) < 1e-6
  if (!ok) failed++
  console.log(`  offset ${String(mins).padStart(6)}       asr ${t.asr.toFixed(6)}  expected ${(expectedMinutes / 60).toFixed(6)}  diff ${(diff * 60).toExponential(2)} s  ${ok ? 'ok' : 'MISMATCH'}`)
}

console.log('')
console.log('  and the other prayers must be untouched by an Asr offset:')
let moved = 0
for (const f of ['fajr', 'sunrise', 'dhuhr', 'maghrib', 'isha']) {
  const t = computePrayerTimes({ ...base, asrOffsetMinutes: 7 })
  const d = (t[f] - plain[f]) * 60
  if (Math.abs(d) > 1e-9) { console.log(`    ${f} moved by ${d.toFixed(6)} min, which is wrong`); failed++; moved++ }
}
if (!moved) console.log('    none of them moved')

console.log('')
if (failed) {
  console.log('  FAILED: the override is not reaching the returned value')
  process.exitCode = 1
} else {
  console.log('  the override arrives, it reaches the registry value, and it touches Asr only')
}
