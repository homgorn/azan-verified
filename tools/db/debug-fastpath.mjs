// Why does the fast path in fit-highlat.mjs disagree with the engine?
//
// The linear relation between the night fraction and the returned time is exact
// to three decimals when tested by hand, so the disagreement must come from the
// other branch: the ordinary angle answer. This finds the worst case and prints
// every quantity involved, rather than reasoning about which line is at fault.

import { open } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const db = open()
const records = db.prepare("SELECT * FROM day_records WHERE method_id = 'kazakhstan' AND fajr IS NOT NULL ORDER BY date").all()

const call = (r, th, ff, isf) => {
  const [y, m, d] = r.date.split('-').map(Number)
  return computePrayerTimes({
    latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
    date: { year: y, month: m, day: d }, method: r.method_id,
    allowUnconfirmed: true, debug: true,
    highLatsThreshold: th, highLatsFajrFrac: ff, highLatsIshaFrac: isf,
  })
}

const wrap = (v) => ((v % 24) + 24) % 24
let worst = 0
let wc = null
let byBranch = { rule: { n: 0, worst: 0 }, ordinary: { n: 0, worst: 0 } }

for (let i = 0; i < records.length; i += 37) {
  const r = records[i]
  let on, off
  try { on = call(r, -90, 0.5, 0.5); off = call(r, 90, 0.5, 0.5) } catch { continue }
  const nl = on.debug.nightLength
  for (const cand of [
    { threshold: -10, fajrFrac: 0.25, ishaFrac: 0.25 },
    { threshold: -40, fajrFrac: 0.1, ishaFrac: 0.1 },
    { threshold: -21.56, fajrFrac: 0.24736, ishaFrac: 0.22659 },
  ]) {
    let real
    try { real = call(r, cand.threshold, cand.fajrFrac, cand.ishaFrac) } catch { continue }
    for (const f of ['fajr', 'isha']) {
      const reachableInOff = f === 'fajr' ? off.debug.raw.fajrReachable : off.debug.raw.ishaReachable
      const usesRule = on.debug.midnightAltitude > cand.threshold || !reachableInOff
      const frac = f === 'fajr' ? cand.fajrFrac : cand.ishaFrac
      const pred = usesRule
        ? wrap((f === 'fajr' ? on.debug.fajrUnwrapped : on.debug.ishaUnwrapped) +
            (f === 'fajr' ? 1 : -1) * (0.5 - frac) * nl)
        : (f === 'fajr' ? off.fajr : off.isha)
      if (!Number.isFinite(pred) || !Number.isFinite(real[f])) continue
      const d = Math.abs(pred - real[f]) * 60
      const branch = usesRule ? 'rule' : 'ordinary'
      byBranch[branch].n++
      if (d > byBranch[branch].worst) byBranch[branch].worst = d
      if (d > worst) {
        worst = d
        wc = {
          date: r.date, lat: r.lat, method: r.method_id,
          altitude: on.debug.midnightAltitude, nightLength: nl,
          candidate: cand, field: f, branch,
          predicted: pred, engine: real[f], diffMin: d,
          offValue: f === 'fajr' ? off.fajr : off.isha,
          reachableInOffPass: f === 'fajr' ? off.debug.raw.fajrReachable : off.debug.raw.ishaReachable,
          onUnwrapped: f === 'fajr' ? on.debug.fajrUnwrapped : on.debug.ishaUnwrapped,
        }
      }
    }
  }
}

console.log('per branch:')
for (const [k, v] of Object.entries(byBranch)) {
  console.log(`  ${k.padEnd(9)} ${v.n} comparisons, worst ${v.worst.toFixed(4)} min`)
}
console.log('')
console.log('worst case overall:')
console.log(JSON.stringify(wc, (k, v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v), 2))
db.close()
