// Loading and indexing the generated data.
//
// Everything the site renders comes from four JSON files produced by
// tools/site/build-places.mjs from the research database. Nothing here reaches into
// the database at build time: the database is the evidence, these files are the
// derived catalogue, and keeping them apart means a page render can never quietly
// re-derive a number that was decided elsewhere.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { nativeLocale } from './site.mjs'

/**
 * Where the generated catalogue lives.
 *
 * Resolved from the working directory, not from this file's own URL. During a build
 * this module is bundled into `dist/.prerender/chunks/`, so a path derived from
 * `import.meta.url` points inside the output directory and every read fails with
 * ENOENT once the routes start generating. The build always runs from the project
 * root, so the working directory is the stable answer, and the override exists for
 * running the render step from elsewhere.
 */
const dataDir = process.env.AZAN_DATA_DIR
  ? join(process.env.AZAN_DATA_DIR)
  : join(process.cwd(), 'site', 'data')

const load = (name) => JSON.parse(readFileSync(join(dataDir, name), 'utf8'))

const PLACES = load('places.json')
const REGIONS = load('regions.json')
const NEIGHBOURS = load('neighbours.json')
const ACCURACY = load('accuracy.json')
const METHODS = load('methods.json')

export const places = PLACES
export const regions = REGIONS
export const accuracy = ACCURACY
export const methodRegistry = METHODS.methods
export const calibrations = METHODS.calibrations

/** Places keyed by geonameid, for resolving a neighbour list back to names. */
const byGeonameId = new Map(PLACES.map((p) => [p.geonameId, p]))

export function placeById (id) {
  return byGeonameId.get(Number(id)) ?? null
}

/** Places of one country, largest first. */
export function placesOfCountry (countryCode) {
  return PLACES.filter((p) => p.country === countryCode)
}

/**
 * Places of one country, addressed by its URL slug rather than its code.
 *
 * Both exist because the two are different strings and conflating them is silent:
 * `placesOfCountry('kazakhstan')` returns nothing, because a place's `country` is the
 * code `KZ` while the segment in its address is the slug. A country hub built on the
 * code-keyed function found no places, took its "no sample" branch, and prerendered
 * every country address as a redirect to the root — 25 pages that looked built and
 * were not, and which nothing but an external verifier would have noticed.
 */
export function placesOfCountrySlug (countrySlug) {
  return PLACES.filter((p) => p.countrySlug === countrySlug)
}

/** The ISO code behind a country slug. */
export function countryCodeOf (countrySlug) {
  return PLACES.find((p) => p.countrySlug === countrySlug)?.country ?? null
}

/**
 * Any published place in a country, addressed by its ISO code.
 *
 * For translating a code into something linkable. A method's registry row names its
 * countries by code, and a code is not a URL: `c.toLowerCase()` turns `EG` into `/eg/`,
 * which is not a page on this site, because the site's country segment is a slug and
 * no country here is published under its code.
 */
export function placeByCountryCode (countryCode) {
  return PLACES.find((p) => p.country === countryCode) ?? null
}

/** Places of one region. */
export function placesOfRegion (countryCode, regionSlug) {
  return PLACES.filter((p) => p.country === countryCode && p.regionSlug === regionSlug)
}

/** Regions of one country, largest population first. */
export function regionsOfCountry (countryCode) {
  return REGIONS.filter((r) => r.country === countryCode)
}

/**
 * The region a place sits in, as `{ slug, name }`, or null.
 *
 * Read from the region list rather than from the place's own `admin1Name`, because a
 * place's `admin1Name` is often null while its `admin1Ascii` is not — the city page
 * would then silently omit its link upward, which is a whole level of the hierarchy
 * gone from the link graph on exactly the places where the reader most wants it.
 */
export function regionOf (place) {
  if (!place.regionSlug) return null
  const r = REGIONS.find((x) => x.country === place.country && x.slug === place.regionSlug)
  return r ? { slug: r.slug, name: r.ascii || r.name || r.code } : null
}

export function accuracyOf (countryCode) {
  return ACCURACY.find((a) => a.country === countryCode) ?? null
}

/**
 * The nearest other published places, resolved to full records.
 *
 * Distance is carried on each entry so the page can state "34 km from Almaty",
 * which is the part a reader can act on. A list of names with no distance gives
 * them nothing to choose with.
 */
export function neighboursOf (place) {
  const list = NEIGHBOURS[place.geonameId] ?? []
  return list
    .map((n) => {
      const p = placeById(n.geonameId)
      return p ? { place: p, km: n.km } : null
    })
    .filter(Boolean)
}

/**
 * A place's name in one locale, with its provenance.
 *
 * The source is returned alongside the name because the `ar` locale frequently has
 * no Arabic name available and shows the Latin one. The page must be able to say so
 * rather than presenting a transliteration as a place name.
 */
export function nameOf (place, locale) {
  return {
    name: place.names?.[locale] ?? place.latinName ?? place.nativeName,
    source: place.nameSources?.[locale] ?? 'fallback',
    isLatinFallback: locale !== nativeLocale(place.country) && place.nameSources?.[locale] === 'geonames-ascii'
  }
}

/** Every place that can be published, grouped for a country hub. */
export function countryHubs () {
  const out = []
  for (const p of PLACES) {
    if (!out.some((c) => c.countrySlug === p.countrySlug)) {
      out.push({
        countrySlug: p.countrySlug,
        country: p.country,
        count: 0,
        population: 0,
        top: null
      })
    }
    const c = out.find((x) => x.countrySlug === p.countrySlug)
    c.count++
    c.population += p.population
    if (!c.top || p.population > c.top.population) c.top = p
  }
  return out
}