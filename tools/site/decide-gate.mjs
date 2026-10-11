// Decide the publication gate on evidence rather than on a number someone picked.
//
// Population turns out to be present on 1.3-2.3% of populated places in all five
// countries, so it cannot be the gate on its own. Before concluding that, the
// obvious alternative has to be ruled out: maybe the large cities carry a
// population and only the villages do not, in which case a threshold plus a
// fallback for the missing figure is still workable.
//
// Two things decide it. What the actual capitals look like in the dump, and how
// many rows each feature code contributes once abandoned places are removed.

import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const dump = join(here, '..', '..', 'data', 'geonames')

const POPULATED = /^PPL[A-Z]?$/
// PPLQ is "abandoned populated place". Nobody looks up prayer times for it, and
// at 10,732 rows in RU alone it is the single largest block of noise.
const ABANDONED = 'PPLQ'
// PPLX is "section of a populated place": a district inside a city rather than a
// place of its own. Worth keeping, but only as an explicitly separate tier,
// because its name repeats across every city it belongs to.
const SECTION = 'PPLX'

async function scan (code) {
  const rows = []
  const rl = createInterface({
    input: createReadStream(join(dump, `${code}.txt`), { encoding: 'utf8' }),
    crlfDelay: Infinity
  })
  for await (const line of rl) {
    if (!line) continue
    const f = line.split('\t')
    const feature = f[7] ?? ''
    if (!POPULATED.test(feature)) continue
    rows.push({
      id: Number(f[0]),
      name: f[1],
      ascii: f[2],
      feature,
      pop: Number(f[14] ?? 0) || 0,
      admin1: f[10] ?? '',
      lat: Number(f[4]),
      lng: Number(f[5])
    })
  }
  return rows
}

const data = {}
for (const c of ['KZ', 'KG', 'UZ', 'TJ', 'RU']) data[c] = await scan(c)

console.log('='.repeat(78))
console.log('DOES THE DUMP KNOW THE BIG CITIES?')
console.log('='.repeat(78))
const probes = {
  KZ: ['Almaty', 'Almatı', 'Astana', 'Astan', 'Shymkent', 'Qaraghandy', 'Qaraghand', 'Shymkent'],
  KG: ['Bishkek', 'Biškek', 'Osh', 'Oš', 'Jalal-Abad'],
  UZ: ['Tashkent', 'Toshkent', 'Samarkand', 'Samarqand', 'Namangan', 'Bukhara', 'Xiva'],
  TJ: ['Dushanbe', 'Dushanbe', 'Khujand', 'Xo‘jand', 'Xujand'],
  RU: ['Moscow', 'Moskva', 'Moskva', 'Saint Petersburg', 'Sankt-Peterburg', 'Novosibirsk', 'Yakutsk', 'Murmansk']
}
for (const [c, names] of Object.entries(probes)) {
  console.log(`--- ${c}`)
  for (const n of names) {
    const hits = data[c].filter((r) => r.name === n || r.ascii === n)
    for (const h of hits) console.log(`    ${h.name.padEnd(22)} ${h.ascii.padEnd(22)} ${h.feature}  pop=${h.pop}  adm1=${h.admin1}`)
  }
}

console.log('')
console.log('='.repeat(78))
console.log('INVENTORY UNDER EACH CANDIDATE GATE')
console.log('='.repeat(78))

/** @param {object[]} rows @param {(r:object)=>boolean} keep */
const gates = {
  'all populated': () => true,
  'minus abandoned (PPLQ)': (r) => r.feature !== ABANDONED,
  'minus abandoned and sections': (r) => r.feature !== ABANDONED && r.feature !== SECTION,
  'localities that carry a population': (r) => r.feature !== ABANDONED && r.pop > 0,
  'pop>=5k, else a seat (PPLC/PPLA)': (r) => r.feature !== ABANDONED && (r.pop >= 5000 || r.feature === 'PPLC' || r.feature === 'PPLA'),
  'pop>=1k, else a seat (PPLC/PPLA)': (r) => r.feature !== ABANDONED && (r.pop >= 1000 || r.feature === 'PPLC' || r.feature === 'PPLA'),
  'pop>=5k, else PPLA, else PPLA2+': (r) => r.feature !== ABANDONED && (r.pop >= 5000 || r.feature === 'PPLC' || r.feature === 'PPLA' || r.feature === 'PPLA2')
}

const names = Object.keys(gates)
console.log('gate'.padEnd(36) + ['KZ', 'KG', 'UZ', 'TJ', 'RU'].map((c) => c.padStart(8)).join('') + '    total    x5 locales')
for (const g of names) {
  const counts = ['KZ', 'KG', 'UZ', 'TJ', 'RU'].map((c) => data[c].filter(gates[g]).length)
  const total = counts.reduce((a, b) => a + b, 0)
  console.log(g.padEnd(36) + counts.map((n) => String(n).padStart(8)).join('') + String(total).padStart(9) + String(total * 5).padStart(14))
}

console.log('')
console.log('what removing PPLX costs, per country (sections inside cities):')
for (const c of ['KZ', 'KG', 'UZ', 'TJ', 'RU']) {
  const all = data[c].filter((r) => r.feature !== ABANDONED)
  const woSection = all.filter((r) => r.feature !== SECTION)
  console.log(`  ${c}  ${String(all.length).padStart(6)} -> ${String(woSection.length).padStart(6)}  (sections removed: ${all.length - woSection.length})`)
}

console.log('')
console.log('are the big cities reachable without a population figure?')
for (const c of ['KZ', 'UZ', 'RU']) {
  const seats = data[c].filter((r) => r.feature === 'PPLC' || r.feature === 'PPLA')
  const withPop = seats.filter((r) => r.pop > 0)
  console.log(`  ${c}  seats ${seats.length}, of which with population ${withPop.length}: ${seats.map((r) => `${r.name}=${r.pop}`).join(', ')}`)
}