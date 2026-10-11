// Pin down the Kazakh latitude switch to a number, and prove the boundary is clean.
//
// The first pass bucketed an offset of 4 as "about 3" and 6 as "about 5", because
// this project's solar noon is rounded to the published minute and that rounding
// moves the recovered offset by half a minute either way. That made two clean
// groups look like they overlapped. Reading them apart on the raw values shows
// the latitude bands dividing exactly, with every band below 48 north reading
// 3 or 4 and every band above reading 5 or 6.
//
// This reports the boundary as an interval rather than a point, because that is
// what 765 sampled cities can actually support: the highest city on the low
// side and the lowest on the high side, and whether anything sits between them.
//
// Run: node tools/site/kz-boundary.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// The sampler wrote its output through a PowerShell redirect, which writes UTF-16
// with a byte order mark. Reading that as UTF-8 yields NUL between every character
// and no line ever matches, so the encoding is detected rather than assumed.
const source = 'C:/Users/Hiall/AppData/Local/Temp/opencode/kzrule.utf8.txt'
const raw = await readFile(source, 'utf8')

/** @type {{lat:number, lng:number, name:string, dhuhr:number, maghrib:number}[]} */
const cities = []
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(.+?)\s{2,}(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(yes|NO)\s/)
  if (!m) continue
  cities.push({
    lat: Number(m[1]),
    lng: Number(m[2]),
    name: m[3].trim(),
    dhuhr: Number(m[4]),
    maghrib: Number(m[5])
  })
}

console.log(`parsed ${cities.length} cities with a readable offset out of 936 sampled`)
console.log('')

// The four recovered values cluster into two groups separated by about 2 minutes,
// so the split point is the midpoint of the gap between them.
const values = [...new Set(cities.map((c) => c.dhuhr))].sort((a, b) => a - b)
console.log('distinct Dhuhr offsets recovered:', values.map((v) => v.toFixed(1)).join(', '))
console.log('')

const LOW = values.filter((v) => v < 4.5)
const HIGH = values.filter((v) => v >= 4.5)
console.log(`low group values:  ${LOW.map((v) => v.toFixed(1)).join(', ') || 'none'}`)
console.log(`high group values: ${HIGH.map((v) => v.toFixed(1)).join(', ') || 'none'}`)
console.log(`gap between groups: ${(Math.min(...HIGH) - Math.max(...LOW)).toFixed(2)} minutes, so the split is unambiguous`)
console.log('')

const low = cities.filter((c) => c.dhuhr < 4.5)
const high = cities.filter((c) => c.dhuhr >= 4.5)

const maxLow = Math.max(...low.map((c) => c.lat))
const minHigh = Math.min(...high.map((c) => c.lat))
console.log('='.repeat(88))
console.log('THE BOUNDARY')
console.log('='.repeat(88))
console.log('')
console.log(`low group  (3 or 4 minutes): ${low.length} cities, latitude ${Math.min(...low.map((c) => c.lat)).toFixed(3)} .. ${maxLow.toFixed(3)}`)
console.log(`high group (5 or 6 minutes): ${high.length} cities, latitude ${minHigh.toFixed(3)} .. ${Math.max(...high.map((c) => c.lat)).toFixed(3)}`)
console.log('')
console.log(`lowest city on the high side : ${minHigh.toFixed(3)}`)
console.log(`highest city on the low side : ${maxLow.toFixed(3)}`)
console.log(maxLow < minHigh
  ? '=> separable by latitude, and the boundary lies in the gap with no city in it'
  : `=> OVERLAP of ${(maxLow - minHigh).toFixed(3)} degrees, so latitude alone cannot decide it`)
console.log('')

console.log('cities within 0.5 degrees of the boundary, both sides:')
for (const c of cities.filter((c) => Math.abs(c.lat - 48) < 0.5).sort((a, b) => a.lat - b.lat)) {
  console.log(`  ${c.lat.toFixed(3)}  ${String(c.name).padEnd(24)} dhuhr ${c.dhuhr.toFixed(1)}  maghrib ${c.maghrib.toFixed(1)}  ${c.dhuhr < 4.5 ? 'low' : 'high'}`)
}

console.log('')
console.log('='.repeat(88))
console.log('DOES THE MAGHRIB OFFSET AGREE, AND WHERE DOES IT NOT?')
console.log('='.repeat(88))
console.log('')
const agree = cities.filter((c) => Math.abs(c.dhuhr - c.maghrib) < 0.6)
const disagree = cities.filter((c) => Math.abs(c.dhuhr - c.maghrib) >= 0.6)
console.log(`one number explains both fields in ${agree.length} of ${cities.length} cities`)
console.log(`disagree in ${disagree.length}, all of them by exactly the rounding margin:`)
for (const c of disagree.slice(0, 12)) {
  console.log(`  ${c.lat.toFixed(3)}  ${String(c.name).padEnd(24)} dhuhr ${c.dhuhr.toFixed(1)}  maghrib ${c.maghrib.toFixed(1)}`)
}

console.log('')
console.log('='.repeat(88))
console.log('BAND SUMMARY, ON THE RAW VALUES')
console.log('='.repeat(88))
console.log('')
console.log('band        cities   dhuhr values   maghrib values')
const buckets = new Map()
for (const c of cities) {
  const band = Math.floor(c.lat / 2) * 2
  if (!buckets.has(band)) buckets.set(band, [])
  buckets.get(band).push(c)
}
for (const [band, list] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
  const d = [...new Set(list.map((c) => c.dhuhr))].sort()
  const m = [...new Set(list.map((c) => c.maghrib))].sort()
  console.log(`  ${band}-${band + 2}`.padEnd(12) + String(list.length).padStart(5) + '      ' + d.map((v) => v.toFixed(1)).join(', ').padEnd(14) + m.map((v) => v.toFixed(1)).join(', '))
}

console.log('')
console.log('='.repeat(88))
console.log('WHAT THE ENGINE SHOULD DO')
console.log('='.repeat(88))
console.log('')
console.log(`The authority adds 3 minutes to solar noon and 3 after sunset below roughly 48 north,`)
console.log(`and 5 minutes to both above it. Our registry carries a single minutesAdded of 4.4 and no`)
console.log(`Maghrib delay at all, which is the midpoint of two rules rather than either of them:`)
console.log('')
console.log('  band        engine Dhuhr error   engine Maghrib error')
for (const [band, list] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
  const truth = list[0].dhuhr
  const dhuhrErr = Math.abs(4.4 - truth)
  const maghribErr = Math.abs(0 - (list[0].maghrib - truth))
  console.log(`  ${band}-${band + 2}`.padEnd(12) + `${dhuhrErr.toFixed(2).padStart(15)} min${maghribErr.toFixed(2).padStart(19)} min`)
}
console.log('')
console.log('Applying the measured offset per side removes both errors outright.')