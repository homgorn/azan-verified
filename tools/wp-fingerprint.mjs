// Compares WordPress fingerprints across captures: theme directory names, theme
// CSS version, generator meta, and Yandex Metrica counter id. Two sites sharing
// a theme directory name and a counter id is evidence of a shared codebase or a
// single operator, not a coincidence of design.
//
// Run: node tools/wp-fingerprint.mjs <name=file.html> [...]

import { readFile } from 'node:fs/promises'

for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf('=')
  const name = arg.slice(0, i)
  const f = arg.slice(i + 1)
  const h = await readFile(f, 'utf8')
  const uniq = (re, g = 1) => [...new Set([...h.matchAll(re)].map((m) => m[g]))]
  const themes = uniq(/wp-content\/themes\/([a-z0-9_-]+)\//gi)
  const cssVer = uniq(/style\.css\?ver=(\d+)/gi)
  const generator = uniq(/<meta name=["']generator["'] content=["']([^"']+)/gi)
  const metrika = uniq(/mc\.yandex\.ru\/watch\/(\d+)/gi)
  const gtag = uniq(/googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/gi)
  const adsense = uniq(/adsbygoogle\.js\?client=(ca-pub-\d+)/gi)
  const schema = uniq(/itemtype=["']([^"']+)["']/gi)
  console.log(name)
  console.log('  themes      ' + (themes.join(', ') || '-'))
  console.log('  css ver     ' + (cssVer.join(', ') || '-'))
  console.log('  generator   ' + (generator.join(', ') || '-'))
  console.log('  metrika id  ' + (metrika.join(', ') || '-'))
  console.log('  gtag id     ' + (gtag.join(', ') || '-'))
  console.log('  adsense pub ' + (adsense.join(', ') || '-'))
  console.log('  microdata   ' + (schema.length + ' types: ' + schema.slice(0, 8).map((s) => s.split('/').pop()).join(', ')))
}
