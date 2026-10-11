import type { APIRoute } from 'astro'
import { places, methodRegistry } from '../../../lib/data.mjs'
import { monthTable } from '../../../lib/schedule.mjs'
import { LOCALE_CODES } from '../../../../site.config.mjs'

/**
 * One CSV per country per year, covering every published place in it.
 *
 * CSV rather than JSON because JSON is not among the file types search engines index.
 * Google's documentation lists csv, kml, gpx, html, svg, tex, txt and xml as
 * indexable and does not list JSON at all, so a JSON endpoint is an API for programs
 * and cannot be a source for a search result.
 *
 * Per country rather than per place, which is a hosting decision with a product
 * consequence rather than a compromise. One file per place per year across five
 * locales was 3,284 files against a 20,000 ceiling — 16% of the budget spent on
 * exports, and the reason the month arc had to be cut. Per country, the same data is
 * 5 files, and a reader who wants a calendar downloads one file and has every place
 * in it, which is what anyone actually wants. Each row carries its own coordinates,
 * timezone, method and verification status, so nothing is lost by grouping.
 *
 * Locale-neutral: the numbers are identical in all five languages and the file
 * contains no prose, so five copies would be five byte-identical documents competing
 * for the same query.
 */
export async function getStaticPaths () {
  const year = new Date().getUTCFullYear()
  const countries = [...new Set(places.map((p) => p.countrySlug))]
  // `year` is a route parameter as well as a prop. Leaving it out of `params` fails the
  // build with "Missing parameter: year" — Astro reads the path from `params` and the
  // body from `props`, and a value that is only in `props` does not appear in the path.
  return countries.map((country) => ({
    params: { country, year: String(year) },
    props: { country, year }
  }))
}

/**
 * Props reach an endpoint through the request, not through a module-scope `Astro`.
 *
 * `Astro.props` exists only inside an `.astro` component's frontmatter. Reading it at
 * the top level of a `.ts` endpoint compiles, bundles, and then fails at prerender with
 * "Astro is not defined" — which is the failure that happened, twice.
 */
type CountryProps = { country: string, year: number }

function escape (v) {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const HEADER = 'place_id,place_slug,latitude,longitude,timezone,utc_offset_january,method,madhhab,method_parameters_published,verified_nearby,nearest_checked_km,days_compared,date,weekday,fajr,sunrise,dhuhr,asr,maghrib,isha,isha_next_day'

export const GET: APIRoute = ({ props }) => {
  const { country, year } = props as CountryProps
  const here = places.filter((p) => p.countrySlug === country)
  const rows = []
  for (const place of here) {
    for (let month = 1; month <= 12; month++) {
      for (const r of monthTable(place, year, month)) {
        rows.push([
          place.geonameId,
          place.slug,
          place.lat,
          place.lng,
          place.timezone,
          place.utcOffsets.jan,
          place.methodId,
          place.madhhab ?? 'unknown',
          place.methodUnconfirmed ? 'no' : 'yes',
          place.proof.verifiedNearby ? 'yes' : 'no',
          place.proof.nearestVerifiedKm ?? '',
          place.proof.methodRecords ?? '',
          r.date,
          r.dow,
          r.fajr,
          r.sunrise,
          r.dhuhr,
          r.asr,
          r.maghrib,
          r.isha,
          r.ishaNextDay ? 'yes' : 'no'
        ].map(escape).join(','))
      }
    }
  }
  // Provenance as ordinary rows, because a comment block is not portable across CSV
  // parsers and this file is meant to be opened by one.
  const meta = [
    `export,country-year`,
    `country_slug,${country}`,
    `year,${year}`,
    `places,${here.length}`,
    `language_neutral,yes`,
    `locales,${LOCALE_CODES.join(' ')}`,
    `method_of_a_row,its own place's method, which differs by country`,
    `verified_nearby,means a published timetable was compared within 25 km of that place`,
    `method_parameters_published,no means the angles were solved against the authority's output`
  ]
  return new Response([...meta, HEADER, ...rows].join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${country}-${year}.csv"`,
      'Cache-Control': 'public, max-age=86400'
    }
  })
}

void methodRegistry
