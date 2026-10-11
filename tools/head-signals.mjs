// Reports head-level SEO signals: canonical, hreflang alternates, html lang
// attribute, JSON-LD types, microdata itemtypes, and the count of city-like
// hrefs matching a prefix.
//
// Run: node tools/head-signals.mjs <file.html> [linkPrefix] [linkRegex]

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const linkPrefix = process.argv[3] || 'https://'
const linkRegex = process.argv[4] ? new RegExp(process.argv[4]) : null
const h = await readFile(f, 'utf8')

const one = (re) => { const m = re.exec(h); return m ? m[0] : null }

console.log('HTML TAG     ' + one(/<html[^>]*>/i))
console.log('CANONICAL    ' + (one(/<link[^>]+rel=["']canonical["'][^>]*>/i) || '(none)'))
console.log('HREFLANG     ' + ([...h.matchAll(/<link[^>]+hreflang=["'][^"']+["'][^>]*>/gi)].map((m) => m[0]).join('\n              ') || '(none)'))
console.log('ROBOTS       ' + (one(/<meta[^>]+name=["']robots["'][^>]*>/i) || '(none)'))

const jsonLd = []
for (const m of h.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
  try {
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk)
      if (n && typeof n === 'object') {
        const t = n['@type']
        if (typeof t === 'string') jsonLd.push(t)
        else if (Array.isArray(t)) jsonLd.push(...t)
        Object.values(n).forEach(walk)
      }
    }
    walk(JSON.parse(m[1].trim()))
  } catch { jsonLd.push('UNPARSEABLE') }
}
console.log('JSONLD       ' + ([...new Set(jsonLd)].join(', ') || '(none)'))
console.log('MICRODATA    ' + ([...new Set([...h.matchAll(/itemtype=["']([^"']+)["']/gi)].map((m) => m[1]))].join(', ') || '(none)'))

const hrefs = [...new Set([...h.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]))]
const city = hrefs.filter((x) => x.startsWith(linkPrefix) && (!linkRegex || linkRegex.test(x)))
console.log(`LINKS        total ${hrefs.length}, matching ${city.length}`)
for (const c of city.slice(0, 400)) console.log('  ' + c)
