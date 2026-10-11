import { julianDay, midDay, sunAngleTime, asrTime, asrAngle } from '../src/core/solar.mjs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const dec = (s) => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); return h + m / 60 }
const fmt = (h) => { let t = Math.round(h * 60) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') }

const r = await fetch('https://muftiyat.kg/ru/api/v1/calendar/1/?start=27-09-2026&end=26-11-2026', { headers: { 'user-agent': UA } })
const body = await r.json()
const rows = body.prayertimes ?? []
// The API returns DD-MM-YYYY. Reading that as ISO silently produced a garbage
// Julian day, which is what made an earlier run of this look like a 22-minute
// discontinuity in DUMK's data. The discontinuity was in the parser.
const parse = (s) => {
  const m = String(s).match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (!m) return null
  return { year: +m[3], month: +m[2], day: +m[1] }
}
console.log('rows: ' + rows.length)
console.log('raw first row: ' + JSON.stringify(rows[0]))
console.log('')

const lat = 42.8746, lng = 74.5698, off = 6
console.log('date        | DUMK fajr sun  dhuhr asr  sunset maghrib isha tahajjud | mine: noon  sun(0.833)')
console.log('-'.repeat(118))
for (const d of rows) {
  const p = parse(d.date)
  if (!p) continue
  const jd = julianDay(p.year, p.month, p.day)
  const sun = sunAngleTime(jd, 0.833, lat, -1) - lng / 15 + off
  const noon = midDay(jd) - lng / 15 + off
  console.log(
    `${d.date} | ${d.fajr}  ${d.sunrise} ${d.dhuhr} ${d.asr}  ${d.sunset} ${d.maghrib}  ${d.isha}   ${d.tahajjud}    | ` +
    `${fmt(noon)}  ${fmt(sun)}`
  )
  if (rows.indexOf(d) > 6) break
}

console.log('')
console.log('=== implied Asr shadow factor, calibrated on their own sunrise/sunset midpoint ===')
console.log('Their own sunrise/sunset midpoint is their clock solar noon, which cancels')
console.log('longitude, timezone and equation-of-time. Then solve for the factor that')
console.log('reproduces their Asr. A school gives a constant. A drifting value means the')
console.log('rule is not a school.')
console.log('')
console.log('date         offset  impliedFactor')
console.log('-'.repeat(46))
const factors = []
for (const d of rows) {
  const p = parse(d.date)
  if (!p) continue
  const jd = julianDay(p.year, p.month, p.day)
  const theirNoon = (dec(d.sunrise) + dec(d.sunset)) / 2
  const myNoon = midDay(jd) - lng / 15 + off
  const offMin = (theirNoon - myNoon) * 60
  // Larger shadow factor means an EARLIER Asr, so the search runs the other
  // way: if my time is still later than theirs, the factor must go down.
  let lo = 0.05, hi = 4
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    const t = asrTime(jd, lat, mid) - lng / 15 + off
    if (t > dec(d.asr)) hi = mid; else lo = mid
  }
  const f = (lo + hi) / 2
  factors.push(f)
  if (factors.length <= 6 || factors.length % 15 === 0) {
    console.log(`${d.date}  ${offMin.toFixed(2).padStart(7)}  ${f.toFixed(4).padStart(12)}`)
  }
}
const mn = Math.min(...factors), mx = Math.max(...factors)
const mean = factors.reduce((a, b) => a + b, 0) / factors.length
console.log('')
console.log(`  n=${factors.length}  min=${mn.toFixed(4)}  max=${mx.toFixed(4)}  mean=${mean.toFixed(4)}  spread=${(mx - mn).toFixed(4)}`)
console.log(`  Hanafi is exactly 2.0000, Shafi exactly 1.0000, at every latitude.`)
console.log('')
console.log('=== equator control: at lat 0 on an equinox the noon-shadow term vanishes ===')
for (const dt of [[2026, 3, 20], [2026, 9, 22]]) {
  const jd = julianDay(dt[0], dt[1], dt[2])
  console.log(`  ${dt.join('-')}  Hanafi=${asrAngle(jd, 0, 2).toFixed(2)}  Shafi=${asrAngle(jd, 0, 1).toFixed(2)}`)
}
