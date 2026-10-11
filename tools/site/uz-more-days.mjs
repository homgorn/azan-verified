// Can Uzbekistan get more than the one day it has?
//
// The Uzbek authority publishes exactly one city's times, hardcoded into the page
// header as the literal label "Тошкент шаҳри", for today only. Twenty-one
// endpoint shapes were probed previously and all returned the Yii2 404 page. So
// the only route to more days is a different source, and there are two worth
// trying: further URL shapes on the authority itself, and archived captures of
// the page over time.
//
// Both are tested here rather than assumed. A capture is only useful if it was
// taken on a distinct date and actually contains the five times, because a page
// that renders "today" and a capture taken at 23:58 are the same day, and a
// capture with the times missing is worthless however many there are.
//
// Run: node tools/site/uz-more-days.mjs

import { DatabaseSync } from 'node:sqlite'

const UA = 'Mozilla/5.0 (compatible; verification/1.0)'
const CDX = 'https://web.archive.org/cdx/search/cdx'

async function get (url, opts = {}) {
  const res = await fetch(url, { headers: { 'user-agent': UA, ...(opts.headers ?? {}) }, signal: AbortSignal.timeout(60000) })
  return res
}

console.log('='.repeat(96))
console.log('1. FURTHER URL SHAPES ON THE UZBEK AUTHORITY')
console.log('='.repeat(96))
console.log('')

const SHAPES = [
  '/ru', '/oz', '/en',
  '/ru/namaz', '/oz/namaz', '/ru/namaz/', '/oz/namaz/',
  '/ru/prayer-times', '/oz/prayer-times',
  '/ru/times', '/oz/times',
  '/ru/calendar', '/oz/calendar',
  '/ru/toshkent', '/oz/toshkent',
  '/ru/api', '/api', '/api/v1', '/api/times',
  '/ru/namaz.json', '/oz/namaz.json',
  '/ru/namaz.xml', '/oz/namaz.xml',
  '/ru/namaz.csv', '/oz/namaz.csv',
  '/ru/namaz.ics', '/oz/namaz.ics',
  '/ru/index.php', '/oz/index.php',
  '/ru/rss', '/oz/rss',
  '/ru/namaz/toshkent', '/oz/namaz/toshkent'
]

const hosts = ['https://muslim.uz', 'https://old.muslim.uz', 'https://www.muslim.uz']
let interesting = []
for (const host of hosts) {
  for (const shape of SHAPES) {
    const url = `${host}${shape}`
    try {
      const res = await get(url)
      const text = res.status === 200 ? await res.text() : ''
      const times = /(\d{1,2}):(\d{2})/.test(text) && /(fajr|омез|фавр|зухр|зухур|asr|аср)/i.test(text)
      const notFound = /HTTP_404_NOT_FOUND|Not Found|404/i.test(text.slice(0, 400))
      const row = { url, status: res.status, bytes: text.length, hasTimes: times, is404: notFound, type: res.headers.get('content-type') }
      if (res.status !== 404 && res.status !== 301 && res.status !== 302) interesting.push(row)
      if (times) console.log(`  TIMES FOUND  ${res.status}  ${url}  ${text.length} bytes  ${row.type ?? ''}`)
      void notFound
    } catch (e) {
      interesting.push({ url, status: 'ERR', bytes: 0, error: e.message })
    }
  }
}
console.log('')
console.log(`probed ${hosts.length * SHAPES.length} shapes; ${interesting.length} returned something other than 404 or a redirect:`)
for (const r of interesting) {
  console.log(`  ${String(r.status).padEnd(5)} ${String(r.bytes).padStart(8)} bytes  hasTimes=${r.hasTimes ?? '?'}  ${r.url}${r.error ? `  ${r.error}` : ''}`)
}

console.log('')
console.log('='.repeat(96))
console.log('2. ARCHIVED CAPTURES OF THE PAGE')
console.log('='.repeat(96))
const targets = [
  'https://muslim.uz/ru',
  'https://muslim.uz/oz',
  'https://muslim.uz/',
  'https://muslim.uz/ru/',
  'https://muslim.uz/oz/'
]
for (const target of targets) {
  const url = `${CDX}?url=${encodeURIComponent(target)}&output=json&fl=timestamp,statuscode,length&collapse=timestamp:8&limit=200`
  try {
    const res = await get(url)
    if (!res.ok) {
      console.log(`  ${target}: CDX HTTP ${res.status}`)
      continue
    }
    const body = JSON.parse(await res.text())
    if (!Array.isArray(body) || body.length < 2) {
      console.log(`  ${target}: no captures`)
      continue
    }
    const rows = body.slice(1)
    const ok = rows.filter((r) => r[1] === '200')
    const days = new Set(ok.map((r) => `${String(r[0]).slice(0, 4)}-${String(r[0]).slice(4, 6)}-${String(r[0]).slice(6, 8)}`))
    console.log(`  ${target}: ${rows.length} captures, ${ok.length} with status 200, ${days.size} distinct days, ${ok[0]?.[0]} .. ${ok[ok.length - 1]?.[0]}`)
  } catch (e) {
    console.log(`  ${target}: ${e.message}`)
  }
  await new Promise((r) => setTimeout(r, 1500))
}

console.log('')
console.log('='.repeat(96))
console.log('3. WHAT WE HAVE TODAY')
console.log('='.repeat(96))
const db = new DatabaseSync('C:/susa ai/azan.su/data/research.db', { readOnly: true })
const uz = db
  .prepare(
    `select d.date, d.place_label, d.lat, d.lng, d.utc_offset, d.zone, d.source_id, d.capture_note,
            d.fajr, d.sunrise, d.dhuhr, d.asr, d.maghrib, d.isha, o.fajr as e_fajr, o.dhuhr as e_dhuhr,
            o.asr as e_asr, o.maghrib as e_maghrib, o.isha as e_isha
       from day_records d join engine_output o on o.day_record_id = d.id where d.country = 'UZ'`
  )
  .all()
console.log(`day_records for UZ: ${uz.length}`)
for (const r of uz) {
  console.log(`  ${r.date}  ${r.place_label}  lat ${r.lat} lng ${r.lng} utc ${r.utc_offset} zone ${r.zone} source ${r.source_id}`)
  console.log(`      published  fajr ${r.fajr}  sunrise ${r.sunrise}  dhuhr ${r.dhuhr}  asr ${r.asr}  maghrib ${r.maghrib}  isha ${r.isha}`)
  console.log(`      computed   fajr ${r.e_fajr?.toFixed(4)}  dhuhr ${r.e_dhuhr?.toFixed(4)}  asr ${r.e_asr?.toFixed(4)}  maghrib ${r.e_maghrib?.toFixed(4)}  isha ${r.e_isha?.toFixed(4)}`)
  console.log(`      note: ${r.capture_note ?? '(none)'}`)
}
db.close()