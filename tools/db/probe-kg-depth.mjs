// How far does the Kyrgyzstan date range actually go, and for how many cities?
//
// The API takes start and end as DD-MM-YYYY and returns the whole span, which
// removes the reason the Kyrgyz result was a single day. Before building an
// importer this answers the two questions that decide its shape: does a year work
// in one request, and does the range work for cities other than Bishkek.
//
// The city list is taken from the site's own region selector rather than guessed,
// so the importer covers what the authority actually publishes for.

const BASE = 'https://muftiyat.kg/ru/api/v1/calendar/.'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

async function get (url, timeout = 40000) {
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), timeout)
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
  clearTimeout(t)
  const body = await r.text()
  if (r.status !== 200) return { status: r.status, error: body.slice(0, 120) }
  return { status: 200, json: JSON.parse(body) }
}

const fmt = (d) => `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`

console.log('=== how large a span does one request return?')
for (const [label, days] of [
  ['7 days', 7], ['30 days', 30], ['90 days', 90],
  ['180 days', 180], ['365 days', 365], ['730 days', 730],
]) {
  const start = new Date(Date.UTC(2026, 0, 1))
  const end = new Date(start.getTime() + (days - 1) * 86400000)
  const r = await get(`${BASE}?lat=42.8746&lng=74.5698&start=${fmt(start)}&end=${fmt(end)}`)
  const arr = r.json?.prayertimes
  const got = Array.isArray(arr) ? arr.length : 0
  const span = Array.isArray(arr) && arr.length
    ? `${arr[0].date} .. ${arr[arr.length - 1].date}`
    : r.error ?? 'no array'
  console.log(`  asked ${String(days).padStart(4)}  got ${String(got).padStart(4)}  ${span}`)
  if (days === 365 && got < 300) { console.log('    a year does not come back in one request, so the importer must chunk') }
}

console.log('')
console.log('=== the field names and types in a real row')
const r = await get(`${BASE}?lat=42.8746&lng=74.5698&start=01-09-2026&end=03-09-2026`)
const row = r.json?.prayertimes?.[0]
if (row) {
  for (const [k, v] of Object.entries(row)) {
    console.log(`  ${k.padEnd(14)} ${typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v)}`)
  }
}

console.log('')
console.log('=== does the range work away from Bishkek?')
for (const [name, lat, lng] of [
  ['Osh', 40.5283, 72.7985],
  ['Karakol', 42.4900, 77.8300],
  ['Naryn', 41.4333, 76.0000],
  ['Jalal-Abad', 40.9333, 73.0000],
  ['Talas', 42.5178, 72.2403],
]) {
  const rr = await get(`${BASE}?lat=${lat}&lng=${lng}&start=01-09-2026&end=30-09-2026`)
  const n = rr.json?.prayertimes?.length ?? 0
  const first = rr.json?.prayertimes?.[0]?.fajr
  console.log(`  ${name.padEnd(12)} ${rr.status}  ${String(n).padStart(2)} days  fajr on the 1st ${first ?? rr.error ?? '-'}`)
}
