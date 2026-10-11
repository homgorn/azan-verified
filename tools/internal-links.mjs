// Lists deduplicated internal links from a capture, so a site's permalink
// shape can be read off rather than guessed.
//
// Run: node tools/internal-links.mjs <file.html> [prefix] [limit]

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const prefix = process.argv[3] || '/'
const limit = Number(process.argv[4] || 200)
const h = await readFile(f, 'utf8')
const all = [...new Set([...h.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]))]
const paths = all.filter((x) => x.startsWith(prefix))
console.log(`hrefs total ${all.length}, starting with ${prefix}: ${paths.length}`)
for (const p of paths.slice(0, limit)) console.log('  ' + p)
if (process.argv[5] === 'all') {
  console.log('--- ALL ---')
  for (const p of all) console.log('  ' + p)
}
