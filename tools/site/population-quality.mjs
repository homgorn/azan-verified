// Is population a usable gate in these five countries?
//
// The profile showed UZ with 7,890 populated places and only 100 carrying a
// population figure. If population is sparse for a country, a threshold on it
// silently drops most real places, and the inventory that reaches the website
// is decided by data quality rather than by how many people live there.
//
// This answers it per country: what share of populated places have a
// population at all, how the feature codes are distributed, and how many
// administrative seats exist at each level. That decides whether the
// publication gate can be population or has to be something else.

import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const dump = join(here, '..', '..', 'data', 'geonames')
const POPULATED = /^PPL[A-Z]?$/

async function scan (code) {
  const rows = []
  const rl = createInterface({
    input: createReadStream(join(dump, `${code}.txt`), { encoding: 'utf8' }),
    crlfDelay: Infinity
  })
  for await (const line of rl) {
    if (!line) continue
    const f = line.split('\t')
    if (!POPULATED.test(f[7] ?? '')) continue
    rows.push({ feature: f[7], pop: Number(f[14] ?? 0) || 0, admin1: f[10] ?? '' })
  }
  return rows
}

const codes = ['KZ', 'KG', 'UZ', 'TJ', 'RU']
const data = {}
for (const c of codes) data[c] = await scan(c)

console.log('='.repeat(78))
console.log('POPULATION COVERAGE PER COUNTRY')
console.log('='.repeat(78))
console.log('country  populated  pop>0     share    pop>=1k  pop>=5k  pop>=10k  pop>=25k')
for (const c of codes) {
  const r = data[c]
  const n = r.length
  const withPop = r.filter((x) => x.pop > 0).length
  const at = (v) => String(r.filter((x) => x.pop >= v).length).padStart(8)
  console.log(
    `${c.padEnd(8)}${String(n).padStart(8)}${String(withPop).padStart(9)}` +
    `${(withPop / n * 100).toFixed(1).padStart(8)}%${at(1000)}${at(5000)}${at(10000)}${at(25000)}`
  )
}

console.log('')
console.log('feature-code distribution, populated places only:')
const feats = ['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLL', 'PPLW', 'PPLX', 'PPLQ', 'PPLS']
console.log('country  ' + feats.map((f) => f.padStart(7)).join(''))
for (const c of codes) {
  const r = data[c]
  console.log(c.padEnd(8) + feats.map((f) => String(r.filter((x) => x.feature === f).length).padStart(7)).join(''))
}

console.log('')
console.log('what a gate actually admits, per country:')
console.log('country  pop>=5k   pop>=5k|PPLC+PPLA  PPLC+PPLA only  all populated')
for (const c of codes) {
  const r = data[c]
  const seats = r.filter((x) => x.feature === 'PPLC' || x.feature === 'PPLA')
  console.log(
    c.padEnd(9) +
    String(r.filter((x) => x.pop >= 5000).length).padStart(8) +
    String(r.filter((x) => x.pop >= 5000 || x.feature === 'PPLC' || x.feature === 'PPLA').length).padStart(21) +
    String(seats.length).padStart(18) +
    String(r.length).padStart(16)
  )
}

console.log('')
console.log('conclusion per country:')
for (const c of codes) {
  const r = data[c]
  const withPop = r.filter((x) => x.pop > 0).length
  const share = withPop / r.length
  const verdict = share > 0.9
    ? 'population is dense enough to gate on'
    : share > 0.5
      ? 'population is usable but sparse; gate must combine it with seat rank'
      : 'population is too sparse to gate on; gate must be seat rank and feature code'
  console.log(`  ${c}  populated ${String(r.length).padStart(6)}  with population ${String(withPop).padStart(5)} (${(share * 100).toFixed(1)}%)  -> ${verdict}`)
}