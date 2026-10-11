// Is the Kyrgyz authority's Asr Hanafi, Shafi, or neither?
//
// A research pass measured an implied shadow factor of 2.136 +/- 0.039 and then
// concluded the rule is "neither Hanafi nor Shafi'i", on the grounds that a
// probe at the equator returned 26.2 degrees "not the 45 degrees that both
// Hanafi and Shafi'i predict".
//
// That inference looks wrong on its face: at the equator at an equinox the
// declination is zero, so arccot(factor + 0) gives arccot(2) = 26.57 for
// Hanafi and arccot(1) = 45 for Shafi. 26.2 is the Hanafi answer. Only 45 is
// the Shafi one. And 2.136 is close to 2, not to 1.
//
// So either the rule really is Hanafi and the label was wrong, or my own
// arithmetic is wrong. Measure it against the authority's own API.

import { julianDay, midDay, sunAngleTime, asrTime, asrAngle } from '../src/core/solar.mjs'
import { utcOffsetHours } from '../src/core/timezone.mjs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

// Location 1 is Bishkek, per the authority's own API documentation example.
const BISHKEK = { lat: 42.8746, lng: 74.5698, tz: 'Asia/Bishkek' }
const PLACEHOLDER = 1

async function dumk (start, end, id = PLACEHOLDER) {
  const u = `https://muftiyat.kg/ru/api/v1/calendar/${id}/?start=${start}&end=${end}`
  const r = await fetch(u, { headers: { 'user-agent': UA } })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}

const dec = (s) => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); return h + m / 60 }
function diff (a, b) {
  if (a == null || b == null) return null
  let d = (a - b) * 60
  d = ((d % 1440) + 1440) % 1440
  if (d > 720) d -= 1440
  return Math.round(d * 60) / 60
}
const hhmmss = (s) => String(s).slice(0, 5)
const fmt = (h) => { let t = Math.round(h * 60); t = ((t % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') }

const body = await dumk('27-09-2026', '26-11-2026')
const rows = body.result ?? body.data ?? body
const list = Array.isArray(rows) ? rows : Object.values(rows).flat().filter((x) => x && x.date)
console.log(`DUMK API returned ${list.length} rows`)
if (list.length) console.log('  sample keys: ' + Object.keys(list[0]).join(', '))
console.log('')

const off = utcOffsetHours(BISHKEK.tz, { year: 2026, month: 9, day: 27 })
console.log(`Bishkek ${BISHKEK.lat} ${BISHKEK.lng} utcOffset=${off}`)
console.log('date        DUMK asr  hanafi  shafi   dHanafi  dShafi')
console.log('-'.repeat(58))

const dh = []; const sh = []
let shown = 0
for (const r of list) {
  const iso = r.date || r.Date
  if (!iso) continue
  const [dd, mm, yyyy] = String(iso).split('-').reverse()
  const d = { year: +yyyy, month: +mm, day: +dd }
  const jd = julianDay(d.year, d.month, d.day)
  const hanafi = asrTime(jd, BISHKEK.lat, 2) - BISHKEK.lng / 15 + off
  const shafi = asrTime(jd, BISHKEK.lat, 1) - BISHKEK.lng / 15 + off
  const want = dec(hhmmss(r.asr))
  const a = diff(((hanafi % 24) + 24) % 24, want)
  const b = diff(((shafi % 24) + 24) % 24, want)
  dh.push(a); sh.push(b)
  if (shown < 10) { shown++; console.log(`${iso}  ${hhmmss(r.asr)}   ${fmt(hanafi)}   ${fmt(shafi)}   ${String(a).padStart(6)}  ${String(b).padStart(6)}`) }
}

const st = (xs) => {
  const v = xs.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  return `n=${v.length} meanAbs=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} p95=${v[Math.floor(v.length * 0.95)].toFixed(2)} max=${v[v.length - 1].toFixed(2)}`
}
console.log('')
console.log('  vs Hanafi : ' + st(dh))
console.log('  vs Shafi  : ' + st(sh))
console.log('')

// The decisive test. At the equator on an equinox the declination is zero, so
// the noon-shadow term vanishes and the two schools give 26.57 and 45 degrees.
console.log('=== the decisive probe: equator at both equinoxes ===')
for (const d of [{ year: 2026, month: 3, day: 20 }, { year: 2026, month: 9, day: 22 }]) {
  const jd = julianDay(d.year, d.month, d.day)
  const aHanafi = asrAngle(jd, 0, 2)
  const aShafi = asrAngle(jd, 0, 1)
  console.log(`  ${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')} at lat 0:  arccot(factor+0)`)
  console.log(`      Hanafi (factor 2) = ${aHanafi.toFixed(2)} degrees`)
  console.log(`      Shafi  (factor 1) = ${aShafi.toFixed(2)} degrees`)
}
console.log('')
console.log('  The research pass reported their calculator returning 26.2 degrees at')
console.log('  the equator and concluded "not the 45 degrees that both Hanafi and')
console.log('  Shafi predict". 45 is Shafi only. 26.57 is Hanafi. 26.2 is Hanafi.')
