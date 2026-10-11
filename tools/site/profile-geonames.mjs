// What the GeoNames dumps actually contain, per country.
//
// The purpose is to decide the publishable inventory, not to build it. The
// authority APIs gave us 16,836 place rows and not one geonameid, with 1,696
// duplicate-name groups inside a single country, so nothing there can key a
// URL. GeoNames carries the identity columns that are missing, so it is the
// only candidate for the layer a page URL can be built on.
//
// The question this answers is narrow: after filtering to places people
// actually live in, how many rows survive, and what does the population
// distribution look like. A number we cannot cite is not an inventory.

import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const dump = join(here, '..', '..', 'data', 'geonames')

// GeoNames feature codes that are inhabited places a person could look up a
// prayer time for. PPLA and below include villages and hamlets; everything
// else in the dump is terrain, water, a road or an administrative label, none
// of which is a place anyone searches for.
const POPULATED = /^PPL[A-Z]?$/

/** @typedef {{code:string, total:number, populated:number, withPop:number, rows:object[]}} Country */

/**
 * @param {string} code
 * @returns {Promise<Country>}
 */
async function scan (code) {
  const out = { code, total: 0, populated: 0, withPop: 0, rows: [] }
  const rl = createInterface({
    input: createReadStream(join(dump, `${code}.txt`), { encoding: 'utf8' }),
    crlfDelay: Infinity
  })
  for await (const line of rl) {
    if (!line) continue
    const f = line.split('\t')
    out.total++
    const feature = f[7] ?? ''
    if (!POPULATED.test(feature)) continue
    out.populated++
    const population = Number(f[14] ?? 0) || 0
    if (population > 0) out.withPop++
    // Keep only the rows that could actually carry a URL: an id, coordinates,
    // and a timezone. A row missing the timezone cannot be rendered correctly,
    // and a row missing the id cannot be keyed.
    const id = Number(f[0])
    const lat = Number(f[4])
    const lng = Number(f[5])
    const tz = f[17] ?? ''
    if (!Number.isFinite(id) || !Number.isFinite(lat) || !Number.isFinite(lng) || !tz) continue
    out.rows.push({
      id,
      name: f[1],
      ascii: f[2],
      alternates: (f[3] ?? '').split(',').filter(Boolean),
      lat,
      lng,
      feature,
      admin1: f[10] ?? '',
      admin2: f[11] ?? '',
      population,
      elevation: Number(f[15] ?? 0) || 0,
      timezone: tz,
      dem: Number(f[16] ?? 0) || 0
    })
  }
  return out
}

const countries = []
for (const code of ['KZ', 'KG', 'UZ', 'TJ', 'RU']) countries.push(await scan(code))

console.log('='.repeat(78))
console.log('GEONAMES INVENTORY')
console.log('='.repeat(78))

let grand = 0
for (const c of countries) {
  const usable = c.rows.length
  grand += usable
  console.log(
    `${c.code}  rows ${String(c.total).padStart(7)}  ` +
    `populated ${String(c.populated).padStart(6)}  ` +
    `pop>0 ${String(c.withPop).padStart(6)}  ` +
    `usable ${String(usable).padStart(6)}`
  )
}
console.log('-'.repeat(78))
console.log(`usable total ${grand}`)

console.log('')
console.log('population thresholds, populated places with an id and a timezone:')
console.log('country     >=1k   >=5k   >=10k  >=25k  >=50k  >=100k   >=250k')
for (const c of countries) {
  const at = (n) => String(c.rows.filter((r) => r.population >= n).length).padStart(6)
  console.log(`${c.code.padEnd(8)}${at(1000)} ${at(5000)} ${at(10000)} ${at(25000)} ${at(50000)} ${at(100000)} ${at(250000)}`)
}

console.log('')
console.log('duplicate-name groups among usable rows, per country:')
for (const c of countries) {
  const byName = new Map()
  for (const r of c.rows) {
    const k = r.name
    byName.set(k, (byName.get(k) ?? 0) + 1)
  }
  const dupes = [...byName.entries()].filter(([, n]) => n > 1)
  const worst = dupes.sort((a, b) => b[1] - a[1]).slice(0, 5)
  console.log(`${c.code}  groups ${String(dupes.length).padStart(5)}  worst: ${worst.map(([n, k]) => `${n}x${k}`).join(', ') || '-'}`)
}

console.log('')
console.log('native-script names available per country (a non-ASCII primary name):')
for (const c of countries) {
  const native = c.rows.filter((r) => /[^\x00-\x7F]/.test(r.name)).length
  console.log(`${c.code}  ${String(native).padStart(6)} of ${c.rows.length}`)
}

console.log('')
console.log('timezone coverage:')
const tzs = new Map()
for (const c of countries) for (const r of c.rows) tzs.set(`${c.code}/${r.timezone}`, (tzs.get(`${c.code}/${r.timezone}`) ?? 0) + 1)
console.log(`${tzs.size} distinct country/timezone pairs; top 12:`)
for (const [k, n] of [...tzs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${k.padEnd(28)} ${n}`)