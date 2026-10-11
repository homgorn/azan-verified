import type { APIRoute } from 'astro'
import { places, methodRegistry } from '../../../lib/data.mjs'
import { monthTable } from '../../../lib/schedule.mjs'
import { SITE_NAME } from '../../../../site.config.mjs'

/**
 * The same data as the CSV, as XML.
 *
 * XML is in Google's indexable list and JSON is not, so the two exports serve
 * different consumers: the CSV is what a person opens in a spreadsheet, the XML is what
 * a crawler can parse without executing anything. Neither substitutes for the other.
 *
 * One file per country per year, for the same budget reason as the CSV, and
 * locale-neutral for the same reason.
 */
export async function getStaticPaths () {
  const year = new Date().getUTCFullYear()
  const countries = [...new Set(places.map((p) => p.countrySlug))]
  // `year` is a route parameter as well as a prop; see the note in the CSV endpoint.
  return countries.map((country) => ({
    params: { country, year: String(year) },
    props: { country, year }
  }))
}

type CountryProps = { country: string, year: number }

const xmlEscape = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

export const GET: APIRoute = ({ props }) => {
  const { country, year } = props as CountryProps
  const here = places.filter((p) => p.countrySlug === country)
  const chunks: string[] = []
  for (const place of here) {
    const days: string[] = []
    for (let month = 1; month <= 12; month++) {
      for (const r of monthTable(place, year, month)) {
        days.push(
          `      <day date="${r.date}" weekday="${r.dow}" isha-next-day="${r.ishaNextDay ? 'true' : 'false'}">` +
            `<fajr>${r.fajr}</fajr><sunrise>${r.sunrise}</sunrise><dhuhr>${r.dhuhr}</dhuhr>` +
            `<asr>${r.asr}</asr><maghrib>${r.maghrib}</maghrib><isha>${r.isha}</isha></day>`
        )
      }
    }
    const method = methodRegistry.find((m) => m.id === place.methodId)
    chunks.push(
      `    <place id="${place.geonameId}">
      <slug>${xmlEscape(place.slug)}</slug>
      <latitude>${place.lat}</latitude>
      <longitude>${place.lng}</longitude>
      <timezone>${xmlEscape(place.timezone)}</timezone>
      <utcOffsetJanuary>${place.utcOffsets.jan}</utcOffsetJanuary>
      <utcOffsetJuly>${place.utcOffsets.jul}</utcOffsetJuly>
      <method id="${xmlEscape(place.methodId)}" name="${xmlEscape(method?.name ?? place.methodId)}" madhhab="${xmlEscape(place.madhhab ?? 'unknown')}" parametersPublished="${place.methodUnconfirmed ? 'false' : 'true'}"/>
      <verification verifiedNearby="${place.proof.verifiedNearby}" nearestCheckedKm="${place.proof.nearestVerifiedKm ?? ''}" daysCompared="${place.proof.methodRecords ?? 0}">
        <note>${xmlEscape(place.proof.verifiedNearby
          ? `Computed for this place's own coordinates and timezone. ${place.proof.methodRecords} days were compared at ${place.proof.nearestVerifiedLabel}, ${place.proof.nearestVerifiedKm} km away.`
          : 'No published timetable was held within 25 km of this place. The times are computed for its own coordinates and timezone and are not individually verified.')}</note>
      </verification>
${days.join('\n')}
    </place>`
    )
  }

  // No XML namespace. An earlier version declared `xmlns="https://schema.org/DateTime"`,
  // which is not a thing: schema.org has no prayerTimes type and no day type, so the
  // declaration asserted that invented elements were defined by a vocabulary that does
  // not define them. A validator reads that as made-up terms wearing a real schema's
  // authority, which is worse than a plain document with no claim attached.
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<prayerTimes year="${year}" generator="${xmlEscape(SITE_NAME)}" country="${xmlEscape(country)}" places="${here.length}" utcOffsetBasis="per-day">
  <note>Times are local civil time. Each place carries the timezone it was computed in and the offset in January and July; the offset actually applied to a given day is resolved for that day, which matters in the countries that have changed their rules inside the year.</note>
${chunks.join('\n')}
</prayerTimes>
`
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
      'X-Robots-Tag': 'index, follow'
    }
  })
}
