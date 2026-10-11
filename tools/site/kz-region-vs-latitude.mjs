// Is the Kazakh split a latitude rule or a region rule?
//
// The offsets separate cleanly on latitude across 765 sampled cities, with the
// boundary falling in an empty gap between 47.555 and 48.357 north. A clean split
// is not the same as the right model: the authority's own city list carries a
// region and a district for every settlement, and if the offset tracks those then
// a latitude threshold is only a proxy that will break on any city near the line
// whose region behaves otherwise.
//
// So the two hypotheses are compared head to head, per region and per district,
// with the boundary latitude stated as the midpoint of the observed gap.
//
// Run: node tools/site/kz-region-vs-latitude.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = join(here, '..', '..')

const raw = await readFile('C:/Users/Hiall/AppData/Local/Temp/opencode/kzrule.utf8.txt', 'utf8')
const places = JSON.parse(await readFile(join(ROOT, 'data', 'kz-places.json'), 'utf8'))
const list = Array.isArray(places) ? places : (places.places ?? places.results ?? [])

// The sampler printed coordinates rounded to three decimals while the city list
// stores six, so an exact string join matched nothing and the region hypothesis
// silently went untested. Matching on the rounded pair is what the sampler used
// as its key, so the two agree to within the rounding.
const byCoord = new Map()
for (const p of list) {
  byCoord.set(`${Number(p.lat).toFixed(3)},${Number(p.lng).toFixed(3)}`, p)
}

const cities = []
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(.+?)\s{2,}(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(yes|NO)\s/)
  if (!m) continue
  const lat = Number(m[1])
  const lng = Number(m[2])
  const meta = byCoord.get(`${lat.toFixed(3)},${lng.toFixed(3)}`)
  cities.push({
    lat,
    lng,
    name: m[3].trim(),
    dhuhr: Number(m[4]),
    maghrib: Number(m[5]),
    region: meta?.region ?? null,
    district: meta?.district ?? null
  })
}

const lowLat = Math.max(...cities.filter((c) => c.dhuhr < 4.5).map((c) => c.lat))
const highLat = Math.min(...cities.filter((c) => c.dhuhr >= 4.5).map((c) => c.lat))
const boundary = (lowLat + highLat) / 2

console.log(`cities joined to the authority's own region list: ${cities.filter((c) => c.region).length} of ${cities.length}`)
console.log(`observed gap: ${lowLat.toFixed(3)} .. ${highLat.toFixed(3)}, midpoint ${boundary.toFixed(3)}`)
console.log('')

console.log('='.repeat(92))
console.log('HYPOTHESIS A: A LATITUDE THRESHOLD AT ' + boundary.toFixed(2))
console.log('='.repeat(92))
const wrongLat = cities.filter((c) => (c.lat < boundary) !== (c.dhuhr < 4.5))
console.log(`misclassified: ${wrongLat.length} of ${cities.length}  (${((wrongLat.length / cities.length) * 100).toFixed(2)}%)`)

console.log('')
console.log('='.repeat(92))
console.log('HYPOTHESIS B: THE REGION, NOT THE LATITUDE')
console.log('='.repeat(92))
const byRegion = new Map()
for (const c of cities) {
  if (!c.region) continue
  if (!byRegion.has(c.region)) byRegion.set(c.region, [])
  byRegion.get(c.region).push(c.dhuhr < 4.5 ? 'low' : 'high')
}
console.log('')
console.log('region                          cities  offset side(s)                 latitude span')
let pureRegions = 0
let mixedRegions = 0
for (const [region, sides] of [...byRegion.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const list2 = cities.filter((c) => c.region === region)
  const unique = [...new Set(sides)]
  if (unique.length === 1) pureRegions++
  else mixedRegions++
  const lats = list2.map((c) => c.lat)
  console.log(
    `${region.padEnd(32)}${String(list2.length).padStart(6)}  ${unique.join('+').padEnd(28)}` +
    `${Math.min(...lats).toFixed(2)} .. ${Math.max(...lats).toFixed(2)}`
  )
}
console.log('')
console.log(`regions entirely on one side: ${pureRegions}; regions straddling the boundary: ${mixedRegions}`)

console.log('')
console.log('='.repeat(92))
console.log('HYPOTHESIS C: THE DISTRICT')
console.log('='.repeat(92))
const byDistrict = new Map()
for (const c of cities) {
  if (!c.district) continue
  if (!byDistrict.has(c.district)) byDistrict.set(c.district, [])
  byDistrict.get(c.district).push(c.dhuhr < 4.5 ? 'low' : 'high')
}
const mixedDistricts = [...byDistrict.entries()].filter(([, s]) => new Set(s).size > 1)
console.log(`districts sampled: ${byDistrict.size}, of which straddling: ${mixedDistricts.length}`)
for (const [d, sides] of mixedDistricts.slice(0, 10)) {
  const lats = cities.filter((c) => c.district === d).map((c) => c.lat)
  console.log(`  ${d.padEnd(30)} ${[...new Set(sides)].join('+')}  latitude ${Math.min(...lats).toFixed(2)} .. ${Math.max(...lats).toFixed(2)}`)
}

console.log('')
console.log('='.repeat(92))
console.log('VERDICT')
console.log('='.repeat(92))
console.log('')
if (wrongLat.length === 0) {
  console.log(`A single latitude threshold at ${boundary.toFixed(2)} classifies all ${cities.length} sampled cities correctly.`)
} else {
  console.log(`The threshold misclassifies ${wrongLat.length} cities:`)
  for (const c of wrongLat.slice(0, 15)) {
    console.log(`  ${c.lat.toFixed(3)}  ${String(c.region ?? '-').padEnd(28)} expected ${c.dhuhr < 4.5 ? 'low' : 'high'} but latitude says the other`)
  }
  const stillFine = wrongLat.filter((c) => {
    const regionSides = byRegion.get(c.region)
    return regionSides && new Set(regionSides).size === 1 && regionSides[0] === (c.dhuhr < 4.5 ? 'low' : 'high')
  })
  console.log(`  of those, ${stillFine.length} are explained correctly by the region.`)
  if (stillFine.length === wrongLat.length) {
    console.log('=> The region is the rule and latitude is only a proxy.')
  } else {
    console.log('=> Neither latitude nor region explains every city.')
  }
}
if (mixedRegions === 0 && mixedDistricts.length === 0) {
  console.log('No region or district straddles the boundary, so the two are consistent.')
} else {
  console.log(`${mixedRegions} region(s) and ${mixedDistricts.length} district(s) straddle it, which a region-keyed model would misread.`)
}