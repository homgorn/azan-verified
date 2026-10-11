// Lists every href/src in a capture whose target looks navigational
// (query strings, years, month words, archive paths), so month/year archive
// URL shapes can be identified without guessing.
//
// Run: node tools/nav-links.mjs <file.html> [pattern]

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const pat = new RegExp(process.argv[3] || '\\?|/20\\d\\d|month|ramadan|arhiv|archive|calendar|takvim|yil|god|year', 'i')
const h = await readFile(f, 'utf8')
const all = [...new Set([...h.matchAll(/(?:href|src|action)=["']([^"']+)["']/gi)].map((m) => m[1]))]
const nav = all.filter((x) => pat.test(x))
console.log(`total attrs ${all.length}, matching ${nav.length}`)
for (const x of nav) console.log('  ' + x)
if (process.argv[4] === 'all') {
  console.log('--- ALL ---')
  for (const x of all) console.log('  ' + x)
}
