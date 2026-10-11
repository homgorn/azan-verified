// Builds the Kazakhstan place dataset from the Spiritual Administration of
// Muslims of Kazakhstan public API.
//
// This replaces the gazetteer route for Kazakhstan. A GeoNames or Overpass
// import would give names, coordinates and an admin hierarchy, but this gives
// the same fields from the authority that also owns the prayer times, so the
// coordinates and the method belong to the same institution. It also reaches
// railway halts and single-hutment settlements that a city-level gazetteer
// misses, which is where the long-tail search demand in this market lives.
//
// Output: data/kz-places.json  (5,694 records)
//         data/kz-places.csv   same, flat, for spreadsheet use
//
// Run: node tools/fetch-kz-dataset.mjs

import { mkdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const API = 'https://api.muftyat.kz'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'data')

async function getJson (url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}

// The listing endpoint does not honour limit or page the way a normal DRF
// paginator would, so the cursor in `next` is followed until it is null.
// An earlier attempt that trusted limit=1000&page=N returned 729 of 5,694.
async function fetchAllCities () {
  const seen = new Map()
  let url = `${API}/cities/?limit=100`
  let pages = 0
  let guard = 0

  while (url && guard < 200) {
    guard++
    const body = await getJson(url)
    const results = body.results ?? []
    for (const c of results) {
      const id = String(c.id)
      if (!seen.has(id)) seen.set(id, c)
    }
    pages++
    if (results.length === 0) break
    if (body.next && body.next !== url) {
      url = body.next
    } else {
      // Fall back to an explicit offset walk if the cursor is absent or loops.
      const cur = Number(new URL(url).searchParams.get('offset') ?? 0)
      url = `${API}/cities/?limit=100&offset=${cur + 100}`
    }
    if (pages % 10 === 0) process.stdout.write(`  ...${seen.size} after ${pages} pages\n`)
  }
  return { places: [...seen.values()], pages }
}

/** Stable ASCII-ish slug from a Kazakh or Russian name. */
function slugify (s) {
  const map = {
    а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'y', к: 'k', қ: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h',
    ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    і: 'i', ә: 'a', ү: 'u', ұ: 'u', һ: 'h', қ: 'k', ң: 'n', ғ: 'g', ө: 'o',
  }
  return String(s)
    .toLowerCase()
    .split('')
    .map((ch) => (map[ch] ?? ch))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalise (c) {
  const title = String(c.title ?? '').trim()
  return {
    id: c.id,
    name: title,
    slug: slugify(title),
    lat: Number(c.lat),
    lng: Number(c.lng),
    // The API carries a numeric offset string. Kazakhstan has been UTC+5 as a
    // single zone since March 2024, so this is recorded for cross-checking
    // rather than trusted blindly.
    utcOffsetApi: c.timezone != null ? Number(c.timezone) : null,
    region: c.region ?? null,
    district: c.district ?? null,
  }
}

async function main () {
  await mkdir(OUT, { recursive: true })
  console.log(`fetching ${API}/cities/ ...`)
  const { places: raw, pages } = await fetchAllCities()
  console.log(`  ${pages} pages, ${raw.length} records`)

  const places = raw.map(normalise).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))

  // Collisions matter: two districts can normalise to the same slug, and a
  // duplicate URL would silently collapse two places into one page.
  const byslug = new Map()
  const collisions = []
  for (const p of places) {
    if (byslug.has(p.slug)) {
      collisions.push({ slug: p.slug, a: byslug.get(p.slug).name, b: p.name })
      p.slug = `${p.slug}-${p.id}`
    } else byslug.set(p.slug, p)
  }

  places.sort((a, b) => a.name.localeCompare(b.name, 'kk'))

  const regions = [...new Set(places.map((p) => p.region).filter(Boolean))].sort()
  const districts = [...new Set(places.map((p) => p.district).filter(Boolean))].sort()
  const offsets = [...new Set(places.map((p) => p.utcOffsetApi))].sort((a, b) => a - b)
  const lats = places.map((p) => p.lat)
  const lngs = places.map((p) => p.lng)

  const payload = {
    source: `${API}/cities/`,
    sourceKind: 'official-islamic-authority',
    retrievedAt: new Date().toISOString(),
    declaredCount: 5694,
    fetched: places.length,
    collisions: collisions.length,
    regions: regions.length,
    districts: districts.length,
    utcOffsetsSeen: offsets,
    bbox: {
      minLat: Math.min(...lats), maxLat: Math.max(...lats),
      minLng: Math.min(...lngs), maxLng: Math.max(...lngs),
    },
    places,
  }

  const jsonPath = join(OUT, 'kz-places.json')
  await writeFile(jsonPath, JSON.stringify(payload, null, 1), 'utf8')

  const cols = ['id', 'slug', 'name', 'lat', 'lng', 'utcOffsetApi', 'region', 'district']
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [cols.join(','), ...places.map((p) => cols.map((c) => esc(p[c])).join(','))].join('\n')
  await writeFile(join(OUT, 'kz-places.csv'), csv, 'utf8')

  console.log(`  regions   ${regions.length}`)
  console.log(`  districts ${districts.length}`)
  console.log(`  slug collisions resolved: ${collisions.length}`)
  console.log(`  utc offsets seen: ${offsets.join(', ')}`)
  console.log(`  bbox lat ${payload.bbox.minLat}..${payload.bbox.maxLat}  lng ${payload.bbox.minLng}..${payload.bbox.maxLng}`)
  console.log(`\nwrote ${jsonPath}`)
  console.log(`wrote ${join(OUT, 'kz-places.csv')}`)

  if (collisions.length) {
    console.log('\ncollisions (first 10):')
    for (const c of collisions.slice(0, 10)) console.log(`  ${c.slug}: ${c.a} / ${c.b}`)
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
