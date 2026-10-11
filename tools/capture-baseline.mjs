// Captures the current azan.su output as a ground-truth fixture.
//
// The predicate for the new calculation core is: for N cities x M calculation
// methods, our generated times match what azan.su publishes. This file is the
// "old value" side of that comparison. Without it there is nothing to verify
// against, so it is captured before any implementation exists.

import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'baseline')

// A spread that exercises latitude extremes, longitude extremes and timezone
// edges. Chosen to catch the errors that actually occur: high-latitude
// twilight, longitude-driven solar offset, and non-integral timezone offsets.
const SAMPLE = [
  'moskva', 'sankt-peterburg', 'yakutsk', 'murmansk', 'nalchik',
  'mahachkala', 'groznyj', 'kazan', 'ekaterinburg', 'novosibirsk',
  'vladivostok', 'kaliningrad', 'sochi', 'astrahan', 'pereslavl-zalesskij',
  'noyabrsk', 'yakutsk2-placeholder',
].filter((s) => !s.endsWith('placeholder'))

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/140.0 Safari/537.36'

function firstMatch(html, re) {
  const m = html.match(re)
  return m ? m[1].trim() : null
}

function decode(s) {
  if (s == null) return s
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&amp;/g, '&')
    .replace(/&#8212;/g, '—')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&[a-z]+;/gi, '')
    .trim()
}

function parseTable(html) {
  const table = html.match(/<table[\s\S]*?<\/table>/i)
  if (!table) return []

  const rows = []
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let rm
  while ((rm = rowRe.exec(table[0])) !== null) {
    const cells = []
    const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi
    let cm
    while ((cm = cellRe.exec(rm[1])) !== null) {
      const raw = cm[1]
      const iso = raw.match(/datetime="([^"]+)"/)
      cells.push({ text: decode(raw.replace(/<[^>]+>/g, ' ')), datetime: iso ? iso[1] : null })
    }
    if (cells.length >= 7) rows.push(cells)
  }
  return rows
}

function parseSelectedOption(html, id) {
  const fieldset = html.match(
    new RegExp(`<select[^>]*id="${id}"[\\s\\S]*?</select>`, 'i')
  )
  if (!fieldset) return null
  const sel = fieldset[0].match(/<option[^>]*selected[^>]*>/i)
  if (!sel) return null
  return sel[0].match(/value="([^"]+)"/)?.[1] ?? null
}

async function fetchOne(slug) {
  const url = `https://azan.su/${slug}/`
  const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ru' } })
  if (!res.ok) return { slug, url, error: `HTTP ${res.status}` }
  const html = await res.text()

  const table = parseTable(html)
  const days = table
    .slice(1)
    .map((c) => {
      const date = c[0].datetime?.split(' ')[0] ?? null
      if (!date) return null
      const pick = (i) => c[i]?.text ?? null
      return {
        date,
        fajr: pick(1),
        sunrise: pick(2),
        dhuhr: pick(3),
        asr: pick(4),
        maghrib: pick(5),
        isha: pick(6),
      }
    })
    .filter(Boolean)

  return {
    slug,
    url,
    h1: decode(firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)),
    subTitle: decode(firstMatch(html, /<p class="sub-title">([\s\S]*?)<\/p>/i)),
    coords: {
      lat: firstMatch(html, /id="lat" value="([^"]+)"/i),
      lng: firstMatch(html, /id="lng" value="([^"]+)"/i),
      timezone: firstMatch(html, /id="timezone" value="([^"]+)"/i),
    },
    defaultMethod: parseSelectedOption(html, 'method'),
    defaultMadhhab: parseSelectedOption(html, 'madhhab'),
    hijri: decode(firstMatch(html, /<dt>Хиджра<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)),
    dayCount: days.length,
    firstDate: days[0]?.date ?? null,
    lastDate: days[days.length - 1]?.date ?? null,
    days,
  }
}

async function main() {
  if (!existsSync(OUT_DIR)) await mkdir(OUT_DIR, { recursive: true })

  const existingPath = join(OUT_DIR, 'azan-su-baseline.json')
  const existing = existsSync(existingPath)
    ? JSON.parse(await readFile(existingPath, 'utf8'))
    : { capturedAt: null, cities: {} }

  console.log(`baseline capture -> ${existingPath}`)
  for (const slug of SAMPLE) {
    if (existing.cities[slug]?.days?.length) {
      console.log(`  skip ${slug} (already captured, ${existing.cities[slug].days.length} days)`)
      continue
    }
    try {
      const rec = await fetchOne(slug)
      if (rec.error) {
        console.log(`  MISS ${slug} ${rec.error}`)
        continue
      }
      existing.cities[slug] = rec
      console.log(
        `  ok   ${slug} days=${rec.dayCount} ${rec.firstDate}..${rec.lastDate} ` +
          `method=${rec.defaultMethod} madhhab=${rec.defaultMadhhab} tz=${rec.coords.timezone}`
      )
    } catch (err) {
      console.log(`  ERR  ${slug} ${err.message}`)
    }
    await new Promise((r) => setTimeout(r, 400))
  }

  existing.capturedAt = new Date().toISOString()
  existing.source = 'https://azan.su'
  existing.note =
    'Ground truth for the new calculation core. azan.su publishes the current ' +
    'calendar month only, so this fixture is a snapshot; refresh it to re-baseline.'
  await writeFile(existingPath, JSON.stringify(existing, null, 2), 'utf8')

  const n = Object.keys(existing.cities).length
  const total = Object.values(existing.cities).reduce((a, c) => a + (c.days?.length ?? 0), 0)
  console.log(`\ndone: ${n} cities, ${total} day-records, ${existing.capturedAt}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
