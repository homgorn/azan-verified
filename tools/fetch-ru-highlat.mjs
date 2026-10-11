// Get Russian high-latitude prayer times from the Wayback Machine.
//
// azan.su serves only the current month, and the current month is September,
// which at Yakutsk sits at -28 degrees of midnight altitude, inside the normal
// angle regime. A previous session recorded archive.org as DNS-blocked, so that
// was re-tested and web.archive.org answers 200. That makes June retrievable,
// and June is inside the window a 16 degree Fajr angle cannot reach.

import { writeFile } from 'node:fs/promises'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const CITIES = ['yakutsk', 'murmansk', 'noyabrsk']
// Mid-window for a 16 degree angle at these latitudes.
const SNAPSHOTS = ['20260610', '20260620', '20260628', '20260705']

async function get (url, timeout = 60000) {
  const t0 = Date.now()
  try {
    const c = new AbortController()
    const timer = setTimeout(() => c.abort(), timeout)
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
    clearTimeout(timer)
    return { status: r.status, ms: Date.now() - t0, body: await r.text() }
  } catch (e) {
    return { status: 0, ms: Date.now() - t0, error: e.name === 'AbortError' ? `TIMEOUT ${timeout}ms` : e.message }
  }
}

/**
 * azan.su renders a month table. Each row is a date, and the row carries the
 * six times. This pulls rows out of the archived HTML by locating the table.
 */
function parseMonth (html) {
  const rows = []
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let m
  while ((m = rowRe.exec(html)) !== null) {
    const cells = [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) =>
      c[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim())
    if (cells.length < 5) continue
    const times = cells.filter((c) => /^\d{1,2}:\d{2}$/.test(c))
    if (times.length < 5) continue
    const dateCell = cells.find((c) => /\d/.test(c) && !/^\d{1,2}:\d{2}$/.test(c)) ?? ''
    rows.push({ dateCell, cells, times })
  }
  return rows
}

const out = {}
for (const city of CITIES) {
  out[city] = []
  for (const snap of SNAPSHOTS) {
    const url = `https://web.archive.org/web/${snap}120000id_/https://azan.su/${city}/`
    const r = await get(url)
    if (r.status !== 200) {
      console.log(`  ${city} ${snap}  ${r.status}  ${r.error ?? 'no body'}`)
      continue
    }
    const rows = parseMonth(r.body)
    // Confirm the archive really served the requested month rather than
    // redirecting to the live page. If it did, the data is September and the
    // whole exercise is pointless, so this is checked rather than assumed.
    const monthWords = ['январ', 'феврал', 'март', 'апрел', 'ма[йя]', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр']
    const mentioned = monthWords.filter((w) => new RegExp(w, 'i').test(r.body))
    const hasJune = /июн/i.test(r.body)
    const hasSept = /сентябр/i.test(r.body)
    console.log(`  ${city} ${snap}  ${r.status}  ${String(r.bytes ?? r.body.length).padStart(6)}B  rows=${rows.length}  june=${hasJune} september=${hasSept}  months=${mentioned.join(',') || '-'}`)
    if (rows.length) {
      console.log(`      first row: ${JSON.stringify(rows[0].cells.slice(0, 9))}`)
      console.log(`      last  row: ${JSON.stringify(rows[rows.length - 1].cells.slice(0, 9))}`)
    }
    out[city].push({ snapshot: snap, status: r.status, hasJune, hasSept, rows })
  }
}

await writeFile('data/ru-highlat-raw.json', JSON.stringify(out, null, 1))
console.log('\nwrote data/ru-highlat-raw.json')
const total = Object.values(out).reduce((a, cs) => a + cs.reduce((b, s) => b + s.rows.length, 0), 0)
console.log(`total rows across all snapshots: ${total}`)
