// Ad-hoc structural read of a capture. Prints the pieces we compare on:
// <select> blocks and their options, id'd element text, data attributes,
// JSON-LD types, and hreflang links.
//
// Run: node tools/dissect.mjs <file.html> [what]
//   what: all (default) | selects | ids | jsonld | links | tables

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const what = process.argv[3] || 'all'
const h = await readFile(f, 'utf8')

const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

if (what === 'all' || what === 'selects') {
  const sels = [...h.matchAll(/<select[\s\S]*?<\/select>/gi)].map((m) => m[0])
  console.log(`SELECTS: ${sels.length}`)
  sels.slice(0, 4).forEach((s, i) => console.log(`  [${i}] ${strip(s).slice(0, 900)}`))
  const opts = [...h.matchAll(/<option[^>]*>([\s\S]*?)<\/option>/gi)].map((m) => strip(m[1]))
  console.log(`OPTIONS: ${opts.length} -> ${opts.slice(0, 80).join(' | ')}`)
}

if (what === 'all' || what === 'ids') {
  const ids = [...h.matchAll(/<(td|th|div|span|p|h[1-6]|li|option)[^>]*id=["']([A-Za-z0-9_\-]+)["'][^>]*>([\s\S]{0,200}?)<\/\1>/gi)]
  console.log(`IDDED TEXT NODES: ${ids.length}`)
  for (const m of ids.slice(0, 90)) console.log(`  ${m[2]} = ${strip(m[3]).slice(0, 90)}`)
}

if (what === 'all' || what === 'jsonld') {
  const types = new Set()
  let bad = 0
  for (const m of h.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const p = JSON.parse(m[1].trim())
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk)
        if (n && typeof n === 'object') {
          if (typeof n['@type'] === 'string') types.add(n['@type'])
          else if (Array.isArray(n['@type'])) n['@type'].forEach((t) => types.add(t))
          Object.values(n).forEach(walk)
        }
      }
      walk(p)
    } catch { bad++ }
  }
  console.log(`JSONLD types: ${[...types].join(', ') || '(none)'}  unparseable=${bad}`)
  const micro = [...h.matchAll(/itemscope[^>]*itemtype=["']([^"']+)["']/gi)].map((m) => m[1])
  console.log(`MICRODATA itemtypes: ${[...new Set(micro)].join(', ') || '(none)'}`)
}

if (what === 'all' || what === 'links') {
  const ls = [...new Set([...h.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)].map((m) => m[1]))]
  console.log(`LINKS: ${ls.length}`)
  for (const l of ls.slice(0, 120)) console.log(`  ${l}`)
}

if (what === 'all' || what === 'tables') {
  const tables = [...h.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => m[0])
  console.log(`TABLES: ${tables.length}`)
  tables.slice(0, 2).forEach((t, i) => console.log(`  [${i}] rows=${(t.match(/<tr/gi) || []).length} :: ${strip(t).slice(0, 700)}`))
}
