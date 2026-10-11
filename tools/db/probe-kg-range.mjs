// Can the Kyrgyzstan API take a date range, or is the range only on the HTML page?
//
// The page at /ru/calendar/?start=DD-MM-YYYY&end=DD-MM-YYYY renders a whole month
// and the one-day JSON API does not. That was recorded as "the endpoint serves
// today only", which is a statement about one endpoint rather than about the
// authority. If the API also takes start and end, a month costs one request
// instead of a browser scrape, and the difference matters because a browser
// session is not re-runnable in CI.
//
// Every shape is probed rather than assumed, and a 200 that returns one day when
// a month was asked for is treated as a failure, because that is what the current
// endpoint does.

const LAT = 42.8746
const LNG = 74.5698
const BASE = 'https://muftiyat.kg/ru/api/v1/calendar/.'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

const SHAPES = [
  ['known-good, no range', `${BASE}?lat=${LAT}&lng=${LNG}`],
  ['start/end ISO', `${BASE}?lat=${LAT}&lng=${LNG}&start=2026-09-01&end=2026-09-30`],
  ['start/end DD-MM-YYYY', `${BASE}?lat=${LAT}&lng=${LNG}&start=01-09-2026&end=30-09-2026`],
  ['from/to ISO', `${BASE}?lat=${LAT}&lng=${LNG}&from=2026-09-01&to=2026-09-30`],
  ['date= one day', `${BASE}?lat=${LAT}&lng=${LNG}&date=2026-09-15`],
  ['year+month', `${BASE}?lat=${LAT}&lng=${LNG}&year=2026&month=9`],
  ['no trailing dot', `https://muftiyat.kg/ru/api/v1/calendar?lat=${LAT}&lng=${LNG}&start=2026-09-01&end=2026-09-30`],
]

for (const [label, url] of SHAPES) {
  let status = 0
  let note = ''
  let days = 0
  try {
    const c = new AbortController()
    const t = setTimeout(() => c.abort(), 25000)
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
    clearTimeout(t)
    status = r.status
    const body = await r.text()
    if (r.status === 200) {
      try {
        const j = JSON.parse(body)
        const arr = j.prayertimes ?? j.result ?? (Array.isArray(j) ? j : null)
        days = Array.isArray(arr) ? arr.length : 0
        note = days ? `returned ${days} day(s)` : `200 but no array, keys: ${Object.keys(j).slice(0, 6).join(',')}`
      } catch {
        note = `200 but not JSON, ${body.length} bytes: ${body.slice(0, 80).replace(/\s+/g, ' ')}`
      }
    } else {
      note = body.slice(0, 100).replace(/\s+/g, ' ')
    }
  } catch (e) {
    note = (e.cause?.code ?? e.message)
  }
  console.log(`  ${String(status).padEnd(4)} ${label.padEnd(24)} ${note}`)
}
