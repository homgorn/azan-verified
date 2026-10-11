// What does the Tajik authority publish, and can it be fetched for a range?
//
// Tajikistan is not a country with a missing number, it is a country with a
// different data model. shuroiulamo.tj publishes each prayer as a begin-to-end
// window rather than an instant, plus the time the sun sets, at which praying is
// makruh. That is a Hanafi ruling surfaced in the data itself.
//
// This probes the site for the window structure, a date parameter, and a machine
// readable endpoint, and it records the exact HTML shape of a row so the importer
// is written against what the site actually serves rather than against a guess
// about it.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'

async function get (url, timeout = 30000) {
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), timeout)
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, signal: c.signal })
    clearTimeout(t)
    return { status: r.status, body: await r.text(), url: r.url }
  } catch (e) {
    clearTimeout(t)
    return { status: 0, body: '', error: e.cause?.code ?? e.message }
  }
}

const BASES = [
  'https://shuroiulamo.tj/ru/namaz',
  'https://shuroiulamo.tj/ru/namaz?date=2026-09-27',
  'https://shuroiulamo.tj/tj/namaz',
]

for (const url of BASES) {
  const r = await get(url)
  console.log('')
  console.log('='.repeat(76))
  console.log(`${r.status} ${url}${r.error ? '  ' + r.error : ''}`)
  console.log('='.repeat(76))
  if (r.status !== 200) { console.log(`  ${r.body.slice(0, 200).replace(/\s+/g, ' ')}`); continue }
  console.log(`  ${r.body.length} bytes`)

  // Every HH:MM on the page, in document order. This shows the window structure
  // without assuming how the markup encodes it.
  const times = [...r.body.matchAll(/\b([0-2]\d):([0-5]\d)\b/g)].map((m) => m[0])
  const uniq = [...new Set(times)]
  console.log(`  ${times.length} time tokens, ${uniq.length} distinct`)
  console.log(`  first 40: ${uniq.slice(0, 40).join(' ')}`)

  // Look for a date parameter that would give a range, and for a JSON endpoint.
  // Every pattern needs the global flag, because matchAll refuses a non-global
  // regexp and throws rather than matching once, which is how this file died on its
  // first probe.
  for (const pat of [/action="([^"]+)"/g, /fetch\(['"]([^'"]+)['"]/g, /\/api\/[^'"\s]+/g, /data-(?:date|day)="([^"]+)"/g]) {
    const hits = [...new Set([...r.body.matchAll(pat)].map((m) => m[1] ?? m[0]))]
    if (hits.length) console.log(`  ${pat.source} -> ${hits.slice(0, 6).join(', ')}`)
  }

  // The structure of one row, taken from the markup rather than guessed. The
  // window model is the whole point of this country, so how the site encodes
  // "from" and "to" has to be read, not inferred from the numbers.
  const tableRow = r.body.match(/<tr[^>]*>[\s\S]{0,1200}?<\/tr>/i)
  if (tableRow) {
    console.log('')
    console.log('  the first table row, with tags stripped:')
    const text = tableRow[0].replace(/<[^>]+>/g, ' | ').replace(/\s+/g, ' ').replace(/(\s\|\s)+/g, ' | ').trim()
    console.log('    ' + text.slice(0, 400))
  }
  const thead = r.body.match(/<thead[\s\S]*?<\/thead>/i) ?? r.body.match(/<tr[^>]*>[\s\S]{0,600}?<\/tr>/i)
  if (thead) {
    console.log('')
    console.log('  the header, which names the columns:')
    console.log('    ' + thead[0].replace(/<[^>]+>/g, ' | ').replace(/\s+/g, ' ').replace(/(\s\|\s)+/g, ' | ').trim().slice(0, 400))
  }
}
