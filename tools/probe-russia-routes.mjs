// Two remaining routes to Russian high-latitude data.
//
// azan.su serves only the current month and the current month is September, so
// it cannot show the behaviour in question. DUM RF publishes monthly schedules
// per region, and region Sakha is Yakutia, so the authority's own June document
// would be the ideal source. A previous session recorded archive.org as
// DNS-blocked, which may have been transient, so it gets retested too.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const dec = (s) => { const p = String(s).split(':'); return Number(p[0]) + Number(p[1]) / 60 }

async function get (url, timeout = 40000) {
  const t0 = Date.now()
  try {
    const c = new AbortController()
    const timer = setTimeout(() => c.abort(), timeout)
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, signal: c.signal })
    clearTimeout(timer)
    const ct = r.headers.get('content-type') ?? ''
    const body = ct.includes('json') ? await r.text() : await r.text()
    return { status: r.status, ms: Date.now() - t0, bytes: body.length, body, ct }
  } catch (e) {
    return { status: 0, ms: Date.now() - t0, bytes: 0, error: e.name === 'AbortError' ? `TIMEOUT ${timeout}ms` : e.message }
  }
}

console.log('ROUTE 1  Wayback Machine')
const wayback = [
  'https://archive.org/wayback/available?url=azan.su/yakutsk/&timestamp=20260615',
  'https://web.archive.org/web/20260615000000/https://azan.su/yakutsk/',
]
for (const url of wayback) {
  const r = await get(url, 30000)
  if (r.status === 0) { console.log(`  ${url}\n     FAIL ${r.error}`); continue }
  console.log(`  ${url}\n     ${r.status}  ${r.bytes}B  ${r.ms}ms`)
  console.log(`     ${r.body.slice(0, 300).replace(/\s+/g, ' ')}`)
}

console.log('\nROUTE 2  DUM RF regional documents')
const home = await get('https://dumrf.ru/')
if (home.status === 0) { console.log(`  home FAIL ${home.error}`) } else {
  // Which month is the main page showing?
  const times = [...(home.body ?? '').matchAll(/\b([0-2]\d):([0-5]\d)\b/g)].map((m) => m[0])
  const dateHits = [...(home.body ?? '').matchAll(/\b(\d{1,2})\s+(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)\w*/gi)].map((m) => m[0])
  console.log(`  home ${home.status}  ${home.bytes}B  times=${times.length}  dateMentions=${[...new Set(dateHits)].slice(0, 6).join(' | ')}`)
  if (times.length) console.log(`  first times: ${times.slice(0, 8).join(' ')}`)

  const regions = [...(home.body ?? '').matchAll(/href="(\/regions\/\d+\/[^"]*)"/g)].map((m) => m[1])
  const uniq = [...new Set(regions)]
  console.log(`  region document links found: ${uniq.length}`)
  for (const u of uniq.slice(0, 10)) console.log(`     ${u}`)
}

console.log('\n  Sakha is region 14, Murmansk is 51. Probing their document lists for a summer month.')
for (const [name, code] of [['Sakha (Yakutia)', '14'], ['Murmansk', '51']]) {
  for (const path of [`/regions/${code}/documents/`, `/regions/${code}`, `/regions/${code}/documents`]) {
    const r = await get(`https://dumrf.ru${path}`)
    if (r.status === 0) { console.log(`  ${name} ${path}  FAIL ${r.error}`); continue }
    const docs = [...new Set([...(r.body ?? '').matchAll(/href="(\/regions\/\d+\/documents\/\d+)"/g)].map((m) => m[1]))]
    const months = [...new Set([...(r.body ?? '').matchAll(/\b(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)\w*/gi)].map((m) => m[1].toLowerCase()))]
    console.log(`  ${name.padEnd(16)} ${path.padEnd(26)} ${r.status}  ${String(r.bytes).padStart(6)}B  docs=${docs.length}  months=${months.join(',') || '-'}`)
    for (const d of docs.slice(0, 4)) console.log(`       ${d}`)
  }
}

console.log('\nROUTE 3  Does the Kazakh API mirror cover Russian-speaking latitudes?')
console.log('  Not applicable directly, but worth one probe: DUM RF sometimes reuses')
console.log('  the same calculation library as DUM KZ, and if so the Kazakh rule would')
console.log('  already be a sourced answer for Russia rather than a guess.')
const kzRu = await get('https://api.muftyat.kz/prayer-times/2026/62.03/129.72')
console.log(`  api.muftyat.kz at Yakutsk coordinates: ${kzRu.status}  ${kzRu.bytes}B`)
if (kzRu.status === 200) console.log(`     ${kzRu.body.slice(0, 200)}`)
