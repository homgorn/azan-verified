// Enumerate what Wayback actually holds, instead of guessing snapshot dates.
//
// Requesting a date gets you the NEAREST capture, not that date, so the earlier
// fetch returned April for one city and August for another. The CDX API lists
// the real captures, which turns this from guesswork into a lookup.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const CITIES = ['yakutsk', 'murmansk', 'noyabrsk', 'norilsk', 'vorkuta', 'arkhangelsk', 'surgut', 'tomsk']

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

async function cdx (url) {
  const t0 = Date.now()
  try {
    const c = new AbortController()
    const timer = setTimeout(() => c.abort(), 60000)
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal })
    clearTimeout(timer)
    if (!r.ok) return { ok: false, status: r.status }
    return { ok: true, status: r.status, text: await r.text(), ms: Date.now() - t0 }
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'TIMEOUT' : e.message }
  }
}

console.log('Captures held by the Wayback Machine for azan.su city pages\n')
const inventory = {}
for (const city of CITIES) {
  const url = `https://web.archive.org/cdx/search/cdx?url=azan.su/${city}/&output=text&fl=timestamp,statuscode,length&collapse=timestamp:6&limit=400`
  const r = await cdx(url)
  if (!r.ok) { console.log(`  ${city.padEnd(12)} FAIL ${r.error ?? r.status}`); continue }
  const lines = r.text.trim().split('\n').filter(Boolean)
  const caps = lines.map((l) => {
    const [ts, sc, len] = l.split(/\s+/)
    return { ts, status: Number(sc), bytes: Number(len) }
  }).filter((c) => c.status === 200)
  inventory[city] = caps
  const byMonth = {}
  for (const c of caps) {
    const y = c.ts.slice(0, 4)
    const m = Number(c.ts.slice(4, 6))
    byMonth[`${y}-${String(m).padStart(2, '0')}`] = (byMonth[`${y}-${String(m).padStart(2, '0')}`] ?? 0) + 1
  }
  console.log(`  ${city.padEnd(12)} ${String(caps.length).padStart(3)} captures   months: ${Object.entries(byMonth).map(([k, v]) => `${k}x${v}`).join(' ')}`)
}

console.log('\nFor a 16 degree Fajr angle the high-latitude window is roughly May to July.')
console.log('Which cities have a capture inside that window?')
for (const [city, caps] of Object.entries(inventory)) {
  const summer = caps.filter((c) => {
    const m = Number(c.ts.slice(4, 6))
    return m >= 5 && m <= 8
  })
  console.log(`  ${city.padEnd(12)} ${summer.length ? summer.map((c) => c.ts).join(' ') : '(none)'}`)
}

const { writeFile } = await import('node:fs/promises')
await writeFile('data/ru-wayback-inventory.json', JSON.stringify(inventory, null, 1))
console.log('\nwrote data/ru-wayback-inventory.json')
