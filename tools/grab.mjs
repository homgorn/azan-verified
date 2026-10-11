// Saves an arbitrary URL's body to research/raw for later inspection.
// Run: node tools/grab.mjs <url> <outname>

import { writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RAW = join(ROOT, 'research', 'raw')
await mkdir(RAW, { recursive: true })

for (const arg of process.argv.slice(2)) {
  const [url, name] = arg.split('|')
  const r = await fetch(url, { redirect: 'follow' })
  const t = await r.text()
  const f = join(RAW, (name || new URL(url).hostname + new URL(url).pathname.replace(/[^a-z0-9]+/gi, '_')) + '.html')
  await writeFile(f, t, 'utf8')
  console.log(`${r.status} ${String(t.length).padStart(8)}b  ${f}   <- ${url}`)
}
