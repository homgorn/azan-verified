// Counts URLs in a paginated sitemap index, following sitemap_N.xml parts to
// exhaustion, and writes the full URL list. Used to get a declared city count
// for sites that publish a sitemap index rather than a page that says "N cities".
//
// Run: node tools/count-sitemap.mjs <index-url> <out-file>

import { writeFile } from 'node:fs/promises'

const [index, out] = process.argv.slice(2)
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36' }

async function get (u) {
  const r = await fetch(u, { headers: UA })
  if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`)
  return r.text()
}

let idx = await get(index)
let parts = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])

const urls = []

// An index of indexes: descend until the children are urlset pages.
let guard = 0
while (parts.length && /<sitemapindex/i.test(idx) && guard < 4) {
  guard++
  const next = []
  for (const p of parts) {
    const t = await get(p)
    const kids = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    if (/<sitemapindex/i.test(t)) next.push(...kids)
    else for (const k of kids) urls.push(k)
  }
  parts = next
  idx = parts.length ? await get(parts[0]) : ''
}

for (const p of parts) {
  const t = await get(p)
  for (const m of t.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1])
}

const cityUrls = urls.filter((u) => /\/city\//.test(u))
const withYear = urls.filter((u) => /\/(19|20)\d{2}\b/.test(u))
const monthish = urls.filter((u) => /\/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(u))

console.log(`index parts   ${parts.length}`)
console.log(`total urls    ${urls.length}`)
console.log(`/city/ urls   ${cityUrls.length}`)
console.log(`year-shaped   ${withYear.length}  e.g. ${withYear.slice(0, 4).join(', ')}`)
console.log(`month-shaped  ${monthish.length}  e.g. ${monthish.slice(0, 6).join(', ')}`)
console.log(`sample cities ${cityUrls.slice(0, 6).join(', ')}`)
if (out) {
  await writeFile(out, urls.join('\n'), 'utf8')
  console.log(`wrote ${out}`)
}
