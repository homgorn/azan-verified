// Can I observe the Russian high-latitude regime at all?
//
// The Kazakh answer came from an authority API that serves a whole year. Russia
// has no equivalent that I have found, and azan.su serves only the current
// month, which is September. At Yakutsk, 62 N, the sun's midnight altitude in
// September is about -28 degrees, comfortably inside the angle regime, so the
// current month cannot show me the behaviour I need.
//
// This probes for a Russian source that will serve a date in the high-latitude
// window, which for a 16 degree Fajr angle is roughly May to July.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

async function get (url) {
  const t0 = Date.now()
  try {
    const c = new AbortController()
    const timer = setTimeout(() => c.abort(), 45000)
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, signal: c.signal })
    clearTimeout(timer)
    const body = await r.text()
    return { url, status: r.status, ms: Date.now() - t0, bytes: body.length, body }
  } catch (e) {
    return { url, status: 0, ms: Date.now() - t0, bytes: 0, error: e.name === 'AbortError' ? 'TIMEOUT 45s' : e.message }
  }
}

const timesIn = (body) => {
  const m = body.match(/\b([0-2]\d):([0-5]\d)\b/g)
  return m ? m.length : 0
}
const monthsIn = (body) => {
  const found = []
  for (const m of ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр']) {
    if (new RegExp(m, 'i').test(body)) found.push(m)
  }
  return found
}
const datesIn = (body) => {
  const s = new Set()
  for (const m of body.matchAll(/\b(\d{1,2})[.\s-](?:январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)/gi)) s.add(m[0].trim())
  for (const m of body.matchAll(/\b20\d{2}-\d{2}-\d{2}\b/g)) s.add(m[0])
  for (const m of body.matchAll(/\b\d{2}\.\d{2}\.20\d{2}\b/g)) s.add(m[0])
  return [...s]
}

const probes = [
  ['azan.su, current month', 'https://azan.su/yakutsk/'],
  ['azan.su, ?month=6', 'https://azan.su/yakutsk/?month=6'],
  ['azan.su, ?m=2026-06', 'https://azan.su/yakutsk/?m=2026-06'],
  ['azan.su, ?date=2026-06-21', 'https://azan.su/yakutsk/?date=2026-06-21'],
  ['azan.su, /2026-06/', 'https://azan.su/yakutsk/2026-06/'],
  ['azan.su, ?year=2026&month=6', 'https://azan.su/yakutsk/?year=2026&month=6'],
  ['dumrf.ru main', 'https://dumrf.ru/'],
  ['dumrf.ru prayers', 'https://dumrf.ru/prayer/'],
  ['dumrf.ru regions 77', 'https://dumrf.ru/regions/77/documents/18782'],
  ['islam.ru', 'https://islam.ru/'],
  ['prayer-time.ru', 'https://prayer-time.ru/'],
  ['5namaz yakutsk', 'https://5namaz.com/ru/vremya-namaz/yakutsk/'],
  ['namazvakti sakha', 'https://namazvakti.com/ru/sakha/yakutsk'],
]

console.log('Russian sources: can any serve a date in the high-latitude window?\n')
for (const [label, url] of probes) {
  const r = await get(url)
  if (r.status === 0) { console.log(`  ${label.padEnd(30)} FAIL  ${r.error}`); continue }
  const months = monthsIn(r.body ?? '')
  const dates = datesIn(r.body ?? '')
  console.log(`  ${label.padEnd(30)} ${String(r.status).padStart(3)}  ${String(r.bytes).padStart(7)}B  ${String(r.ms).padStart(6)}ms  times=${String(timesIn(r.body ?? '')).padStart(4)}  distinctDates=${String(dates.length).padStart(3)}  months=${months.length}`)
  if (dates.length && dates.length <= 8) console.log(`        dates: ${dates.slice(0, 8).join(', ')}`)
}

console.log('\nThe baseline fixture I already hold, and whether it can show the regime:')
const { readFile } = await import('node:fs/promises')
try {
  const b = JSON.parse(await readFile('baseline/azan-su-baseline.json', 'utf8'))
  const cities = b.cities ?? b
  for (const [name, rows] of Object.entries(cities)) {
    const arr = Array.isArray(rows) ? rows : rows.days ?? []
    if (!arr.length) continue
    console.log(`  ${name.padEnd(14)} ${arr.length} days, first ${arr[0].date ?? arr[0].Date}, last ${arr[arr.length - 1].date ?? arr[arr.length - 1].Date}`)
  }
} catch (e) {
  console.log(`  could not read baseline: ${e.message}`)
}

console.log('\nFor reference, when does a 16 degree Fajr angle become unreachable?')
console.log('  the sun reaches the angle unless its midnight altitude is above -16.')
console.log('  that needs |lat + declination| > 74.')
for (const [name, lat] of [['Yakutsk', 62.03], ['Murmansk', 68.97], ['Noyabrsk', 63.12]]) {
  // declination exceeds 74 - lat
  const need = 74 - lat
  console.log(`  ${name.padEnd(10)} lat ${lat}  needs declination above ${need.toFixed(2)}`)
  if (need > 23.44) { console.log('             never: the sun does not reach that declination'); continue }
  const roughDay = (Math.asin(need / 23.44) * 180 / Math.PI) * 1.0
  console.log(`             reached around solar longitude giving decl ${need.toFixed(1)}, roughly ${((roughDay / 360) * 365).toFixed(0)} days either side of the equinoxes, so mid-May to late July`)
}
