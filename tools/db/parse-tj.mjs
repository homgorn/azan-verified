// Parse the Tajik prayer-time table as the site actually serves it.
//
// shuroiulamo.tj publishes a month at a time with no date parameter, in a table
// whose columns are: weekday, Gregorian date, Hijri date, Fajr, Zuhr, Asr, the
// time the sun sets at which praying is makruh, Maghrib, Isha. Each prayer is a
// begin-to-end window rather than an instant, which is the whole reason this
// country needs a different data model.
//
// The structure is read from the markup, not inferred from the count of time
// tokens. A month of windows and a month of instants contain the same characters,
// and telling them apart by arithmetic is exactly the inference that has been
// wrong repeatedly in this project.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

const c = new AbortController()
const t = setTimeout(() => c.abort(), 30000)
const r = await fetch('https://shuroiulamo.tj/ru/namaz', { headers: { 'user-agent': UA }, signal: c.signal })
clearTimeout(t)
const html = await r.text()

const WINDOWS_RU = { fajr: 'Фаджр', zuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша' }

console.log('=== header cells, in order')
const headerCells = [...(html.match(/<thead[\s\S]*?<\/thead>/i)?.[0] ?? '').matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)]
  .map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
  .filter((s) => s)
console.log('  ' + JSON.stringify(headerCells))

console.log('')
console.log('=== data rows')
const body = html.replace(/<thead[\s\S]*?<\/thead>/i, '')
const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
  .map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
    .map((c) => c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))
  .filter((cells) => cells.length)

console.log(`  ${rows.length} rows`)
for (const cells of rows.slice(0, 4)) {
  console.log('  ---')
  cells.forEach((v, i) => console.log(`    [${i}] ${JSON.stringify(v)}`))
}

console.log('')
console.log('=== how many time tokens per data row, over the whole month')
const counts = new Map()
for (const cells of rows) {
  const n = cells.filter((c) => /\b\d{1,2}:\d{2}\b/.test(c)).length
  counts.set(n, (counts.get(n) ?? 0) + 1)
}
for (const [n, k] of [...counts].sort((a, b) => a[0] - b[0])) {
  console.log(`  ${k} row(s) with ${n} time-bearing cells`)
}

console.log('')
console.log('=== a date column, to see the range covered')
const dates = rows.map((cells) => cells.find((c) => /\d{1,2}[.\s-]\d{1,2}[.\s-]\d{2,4}/.test(c))).filter(Boolean)
console.log(`  ${dates.length} date-looking cells`)
console.log(`  first: ${JSON.stringify(dates.slice(0, 5))}`)
console.log(`  last:  ${JSON.stringify(dates.slice(-5))}`)

console.log('')
console.log('=== is the window encoded as one cell with a separator, or as two cells?')
const sample = rows.find((cells) => cells.filter((c) => /\d{1,2}:\d{2}/.test(c)).length > 3)
if (sample) {
  console.log('  a row with several time-bearing cells, cell by cell:')
  sample.forEach((v, i) => {
    if (/\d{1,2}:\d{2}/.test(v)) console.log(`    [${i}] ${JSON.stringify(v)}`)
  })
  console.log('')
  console.log('  total cells in that row:', sample.length)
}
