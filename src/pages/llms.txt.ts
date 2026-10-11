import type { APIRoute } from 'astro'
import { SITE_ORIGIN, SITE_NAME, SITE_TAGLINE, LOCALE_CODES } from '../../site.config.mjs'
import { places, accuracy } from '../lib/data.mjs'

/**
 * llms.txt, kept deliberately small.
 *
 * Worth being honest about the return here. Google's own documentation states that
 * llms.txt will neither help nor harm a site's visibility in Search, and independent
 * server-log analysis finds it read mostly by the tools that audit AI readiness
 * rather than by frontier crawlers. So it is not a lever.
 *
 * It is still written, and short, for two reasons. The file is consumed by coding
 * agents, which is a real use of the format, and the page it points at — the method
 * and the accuracy figures — is the only place on this site where the facts about the
 * calculation exist in prose rather than in a table. If a site ever exposes an API
 * for agents, the index already exists.
 *
 * What is NOT done: a list of every city. That would make this file a link list,
 * which is the thing the format is not for and which crawlers that do read it would
 * discard.
 */
export const GET: APIRoute = () => {
  const out: string[] = []
  out.push(`# ${SITE_NAME}`)
  out.push('')
  out.push(`> ${SITE_TAGLINE}. Prayer times for ${places.length} places across five countries,`)
  out.push('> computed by a published solar model and compared against the timetable each')
  out.push('> authority publishes. Every city page states how far its own figures have been')
  out.push('> checked, including where they have not been checked at all.')
  out.push('')
  out.push('## What is here')
  out.push('')
  out.push('- [Accuracy, per country](/en/accuracy/): record counts, distinct places compared,')
  out.push('  date ranges, and the worst single day. Read this before quoting any figure.')
  out.push('- [Calculation method](/en/method/kazakhstan/): the angles, the madhhab, and whether')
  out.push('  the authority publishes them or they were solved against its output.')
  out.push('- [Prayer times, Kazakhstan](/en/kazakhstan/): one page per place, with the full month')
  out.push('  as a table and the evidence beneath it.')
  out.push('- [Prayer times, Kyrgyzstan](/en/kyrgyzstan/), [Uzbekistan](/en/uzbekistan/),')
  out.push('  [Tajikistan](/en/tajikistan/), [Russia](/en/russia/)')
  out.push('')
  out.push('## Formats')
  out.push('')
  out.push('Each city and city-month page links to the same data as CSV and XML. Those two')
  out.push('formats rather than JSON because JSON is not among the file types search engines')
  out.push('index; the CSV and XML are what a crawler can read, and the JSON is what a program')
  out.push('should fetch.')
  out.push('')
  out.push('## Languages')
  out.push('')
  out.push(`URLs are /{locale}/{country}/{city}, locales: ${LOCALE_CODES.join(', ')}.`)
  out.push('Arabic pages carry Latin place names for the four countries where no Arabic')
  out.push('toponym is published, rather than a transliteration presented as a local name.')
  out.push('')
  out.push('## What this site will not claim')
  out.push('')
  out.push('- No published timetable is held for most places. A city page says so where that')
  out.push('  is true, and names the distance to the nearest place that was checked.')
  out.push('- Uzbekistan rests on a single published day. That is stated on the page.')
  out.push('- Tajikistan publishes intervals, not times. Our computed times are labelled as')
  out.push('  ours and are outside the published interval for four of the five prayers.')
  out.push('')
  out.push('## Figures, as measured')
  out.push('')
  for (const a of accuracy) {
    if (a.publishesWindows) {
      out.push(`- ${a.country}: authority publishes intervals; our times fall inside ${a.windowInside} of ${a.windowChecks} windows.`)
    } else {
      out.push(`- ${a.country}: ${a.verifiedRecords} published times at ${a.verifiedSpots} places, ${a.windowFrom} to ${a.windowTo}, worst field of a day ${a.meanMinutes} min (max ${a.worstMinutes}).`)
    }
  }
  out.push('')

  void SITE_ORIGIN
  return new Response(out.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  })
}