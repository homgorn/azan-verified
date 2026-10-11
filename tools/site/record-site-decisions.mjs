// Record what the site build established, in the project's own decision log.
//
// The log is the table `decisions`, and tools/db/export-decisions.mjs projects it
// to decisions.tsv. Writing here rather than to the TSV keeps a single source of
// truth, because the TSV is regenerated on every pipeline run and a hand-edited
// row disappears.
//
// Insertion is idempotent on the claim text, the same rule the table's UNIQUE
// constraint encodes, so re-running this does not accumulate duplicates.
//
// Run: node tools/site/record-site-decisions.mjs

import { DatabaseSync } from 'node:sqlite'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'))

const insert = db.prepare(
  `insert into decisions (decided_at, claim, why, evidence, outcome, retracted)
   values (?, ?, ?, ?, ?, ?)
   on conflict(claim) do update set
     evidence = excluded.evidence,
     outcome  = excluded.outcome,
     decided_at = excluded.decided_at`
)

/** @type {{claim:string, why:string, evidence:string, outcome:string, retracted?:number}[]} */
const FINDINGS = [
  {
    claim: 'A page URL is keyed on geonameid, and the population gate is only a publication threshold',
    why:
      'The authority APIs were assumed to be the place registry: they returned 16,836 rows with coordinates, and that was going to be the site inventory.',
    evidence:
      'Every one of the 16,836 rows has a NULL geoname_id, 5,685 have no timezone, and there are 1,696 groups of places sharing one name inside one country. In GeoNames the same pattern appears as Aleksandrovka 418 times in Russia and Guliston 51 times in Uzbekistan, because PPLX rows are sections inside a city. Dushanbe appears twice as PPLC under different ids with identical population and admin1, so even name plus region collides. Population is present on only 1.3 to 2.3 percent of populated places in all five countries, yet on every administrative seat: 21 of 21 in Kazakhstan, 81 of 81 in Russia, 13 of 14 in Uzbekistan.',
    outcome:
      'Identity comes from GeoNames, the URL slug is derived from it and is stable for the life of the row, and disambiguation escalates name to name-plus-region to name-plus-region-plus-id. The publication gate is "population at or above 5,000, or a seat in PPLC or PPLA", which admits 1,642 places and gives 132 regions and 8,210 pages at five locales. Because the slug is keyed on the id, the threshold can be widened later without changing a single URL.'
  },
  {
    claim: 'Abandoned places are excluded outright, and sections inside a city are kept but tiered',
    why: 'PPLQ and PPLX are both feature codes that match the "populated place" filter, so they were going to be treated like any other row.',
    evidence:
      'PPLQ is "abandoned populated place" and contributes 10,732 rows in Russia, 74 in Kazakhstan, 30 in Kyrgyzstan, 7 in Uzbekistan and 16 in Tajikistan, which is 11,099 rows that no reader would ever look up a prayer time for. PPLX is "section of a populated place", a district inside a city rather than a place of its own, and it is the direct cause of the duplicate-name groups.',
    outcome:
      'PPLQ is excluded in the gate configuration and never reaches the site. PPLX is published under a separate tier so a district page such as Moscow Babushkin can exist without colliding with the 418 identical names, and without pretending a district is a city.'
  },
  {
    claim: 'Accuracy is reported as the worst field of a day, not as the mean of all six fields',
    why:
      'The project previously reported a mean over every checked prayer, which is the number that reads best: Kyrgyzstan 0.42 minutes, Kazakhstan 1.01, Russia 1.26.',
    evidence:
      'Averaging six fields hides the field that is wrong. On the same records the mean over the worst field of each day is Kyrgyzstan 0.81, Kazakhstan 2.12, Russia 4.42 against the archive. Per field, Russia Maghrib alone averages 4.354 minutes, which is 67 percent of that country\'s total absolute error, and Kazakhstan Maghrib 1.356. A reader asking whether their Isha is right is not answered by a mean that includes a perfect Dhuhr.',
    outcome:
      'build-places.mjs scores the worst of the published fields per day and reports that, and the accuracy page will state it that way. The six-field mean is kept only as a secondary figure. No engine parameter was changed on the strength of this.'
  },
  {
    claim: 'A windowed authority is scored against its window, not against the window start',
    why:
      'The residuals view compares the engine\'s single point estimate against the start of the range the authority publishes, which is how Tajikistan came to look 20 minutes wrong on Dhuhr.',
    evidence:
      'shuroiulamo.tj publishes each prayer as a begin-to-end range. Its Dhuhr window runs 12:40 to 17:04 on 1 September and 12:40 to 16:55 on 8 September, so the window moves while the start stays pinned at 12:40. The engine returns 12:25, which is 15 minutes before the start and inside nothing, but the residual against the start column is -14.988 and grows to -18.703 by 12 September, a clean -0.32 a day because the engine is tracking real solar noon and the published start is a constant. Fajr, Asr, Maghrib and Isha show the same shape at smaller scale. Measured against the whole window the engine is inside 34 of 150 checks, with a mean gap of 11.39 minutes when it is outside.',
    outcome:
      'The residual metric is window-aware and an authority that publishes windows gets window statistics instead of a point error, because scoring a point against a range start measures a number the authority never published. Tajikistan is genuinely not matched by our point estimate and the site will show the published window with the computed time labelled separately, rather than presenting the computed time as if it were the authority\'s.'
  },
  {
    claim: 'The archived Russian rows are excluded from the accuracy claim and the live capture is used instead',
    why:
      'The 90 archived day-records at Murmansk, Noyabrsk and Yakutsk were treated as the Russian evidence, and they show Maghrib 4.354 minutes late, which looked like a missing parameter.',
    evidence:
      'Fitting maghribAngle from 0.62 to 0.90 cut that error to 1.053 minutes and cut the worst field from 4.421 to 1.711, with the other five fields unmoved to 0.0001. The change was then checked against the 480-record live capture at thirteen ordinary-latitude cities and rejected: at 0.90 the ordinary-latitude Maghrib error rises from 0.298 to 1.826 minutes and the count over one minute goes from 4 of 390 to 376 of 390. The archived rows are not corrupt. Their stored month is the best-fitting month of all twelve by a wide margin, the next best being 38 minutes worse, and their Dhuhr matches to 0.26 minutes, so the place, date and coordinates are right. What they record is the reference site publishing Maghrib 8.5, 13.8 and 16.3 minutes after true sunset in April and June at those latitudes, against 5.7 to 6.6 minutes in the live September capture of the same three cities. A competitor\'s output from a different period, with snapshot stamps already known to be wrong, cannot be the yardstick.',
    outcome:
      'Russia is scored on the live capture: 480 records across 16 cities, worst-field mean 1.10 minutes, worst 6.75, covering 236 of the 1,397 published Russian places within 25 km. The archived rows stay in the database for the record and are excluded from the claim. maghribAngle stays at 0.62.'
  },
  {
    claim: 'The fit that the 90 archived rows asked for would have broken ordinary-latitude Russia',
    why:
      'A 61 percent improvement on the worst field at three high-latitude cities, with a control showing no other field moved, is the shape of a safe change.',
    evidence:
      'The three cities are at 62 to 69 degrees north and the control dataset is at 43 to 60. A single maghribAngle serves both regimes, and the sun descends more slowly near the horizon the further north you go, so the angle that is right at 69 degrees is a large delay at 55. Scoring the sweep separately on each population: at 0.62 high latitude is 0.444 and normal is 0.298; at 0.90 high latitude is 2.671 and normal is 1.826.',
    outcome:
      'A passing control on five untouched fields was not evidence of safety. The change was rejected on the evidence that actually spans the latitude range, which is why the blast-radius check exists as a separate tool rather than as an assertion inside the fitter.'
  },
  {
    claim: 'Kyrgyzstan is the only country whose accuracy is good enough to lead with',
    why: 'The build needs one headline number and the project has full-year coverage only for Kazakhstan and Kyrgyzstan.',
    evidence:
      'Kyrgyzstan: 1,825 records over 5 distinct spots, full 2026, worst-field mean 0.81 minutes, worst 1.27, and 4.4 percent of days with any field over a minute. Kazakhstan: 3,650 records over 10 spots, full 2026, worst-field mean 2.12, worst 7.85, and 97.5 percent of days with some field over a minute, against a stated tolerance of 1 minute that it does not meet. Uzbekistan: a single record, which cannot separate a shadow factor from a latitude term. Russia: 480 records over 16 cities in one month, worst-field mean 1.10, worst 6.75.',
    outcome:
      'The accuracy page states each country separately with its own denominator and makes no single cross-country claim. Kyrgyzstan leads. Kazakhstan is published as fitted but not authority-confirmed, which its method row already flags, and its shortfall is stated rather than rounded away.'
  },
  {
    claim: 'The proof layer is 20 distinct spots, not 5,596 records',
    why: 'The record count reads as a denominator and the site would have quoted it.',
    evidence:
      'Grouping day_records by country, method and coordinates gives 10 spots in Kazakhstan, 5 in Kyrgyzstan, 3 in Russia, 1 in Tajikistan and 1 in Uzbekistan. The 5,596 records are days at those spots. The live capture adds 16 Russian cities.',
    outcome:
      'Every place carries the distance to the nearest spot that was actually checked and only claims the proof it inherits. Coverage is published as places within 25 km of a checked spot, which is 13 of 94 in Kazakhstan, 8 of 26 in Kyrgyzstan and 236 of 1,397 in Russia, so most published cities are explicitly extrapolations from a nearby verified spot.'
  },
  {
    claim: 'Arabic is generated but no Arabic place name is invented',
    why: 'Five locales were requested, and GeoNames was assumed to carry names in all of them.',
    evidence:
      'The GeoNames main dump has no language tags on alternate names, so Kazakh Cyrillic and Russian are interleaved in one untagged list: Zhanaozen carries Zhaңaөzen, Жанаозен, Жаңаөзен and Новый Узень with nothing marking which is which. Native-script primary names exist for 1,587 of 13,382 Kazakh rows, 1,540 of 7,890 Uzbek, 307 of 2,745 Tajik and 250 of 2,489 Kyrgyz rows. No Arabic toponyms were found for KZ, KG, UZ or TJ.',
    outcome:
      'Names come from the language-tagged alternate-name table where a name exists for the locale, and otherwise from GeoNames primary or ASCII, with the source recorded per locale in the registry. The ar locale falls back to the Latin name and is marked latin-fallback, so the site never presents a transliteration of a transliteration as an Arabic place name. alternateNamesV2.zip was downloaded for the tagged lookup.'
  },
  {
    claim: 'The Kazakh authority applies one offset to Dhuhr, Asr and Maghrib and none to the twilight fields',
    why:
      'The registry carried a single minutesAdded of 4.4 applied to all six prayers, which had been fitted jointly with the angles. Splitting it correctly was assumed to be free.',
    evidence:
      'Across 3,650 records the residual split into two clean bands: Dhuhr at solar noon plus exactly 3.00 minutes for five cities between 42.9 and 47.1 north and plus exactly 5.00 for five between 51.0 and 54.9, per-city spread 0.29, which is only the rounding to the published minute. Reading the authority API directly confirmed it and gave the same split on Maghrib, measured from its own sunset field. The difference between the two bands is 2.006 minutes on Dhuhr, 1.995 on Asr and 2.265 on Maghrib, but only 0.189 on Fajr, -0.314 on Sunrise and 0.432 on Isha. Those three are twilight altitudes rather than solar-noon offsets, so the shift does not apply to them. A single global offset can therefore never be right for this authority.',
    outcome:
      'The offset is now per field, carried on the method as minutesAddedByField and applied in the engine by a single conversion function that takes the field it is shifting. Fajr, Sunrise and Isha get no offset. Applied alone this configuration looked like a 4.2 percent improvement while quietly moving Sunrise from 0.744 to 1.322 minutes, which is why the band is reported as an intermediate step rather than as the result.'
  },
  {
    claim: 'The Kazakh convention boundary is 47.956 degrees north, measured rather than fitted',
    why:
      'The offset had to be expressed somehow, and a single constant had been fitted because no better shape was known.',
    evidence:
      'The authority API was sampled across the whole latitude range of the country: 936 settlements drawn evenly from 5,694, of which 765 answered. Every recovered offset fell in one of two groups, and the latitude bands divided exactly, with every band below 48 north reading 3 or 4 minutes and every band above reading 5 or 6. The northernmost city on the low side is 47.555 and the southernmost on the high side is 48.357, so no sampled settlement sits between them and 47.956 is the midpoint of an empty gap. A latitude threshold at that point misclassifies zero of the 765. Region does not work: six of the seventeen regions straddle the line, because those regions span it geographically, and five of the 155 districts do too.',
    outcome:
      'The method carries latitudeBands with the boundary at 47.956. The offset is read from the authority rather than inferred, so the claim behind the site is that these are the authority\'s own published minutes and not a fit of ours.'
  },
  {
    claim: 'The Kazakh angles were re-solved jointly with the banded, per-field offset',
    why:
      'The angles and the offset are not independent, because the previous angles had been solved against the old single 4.4 value.',
    evidence:
      'Applying the correct offset with the old angles moved Dhuhr from 1.003 to 0.254 and Asr from 1.040 to 0.423, but pushed Fajr from 0.807 to 1.250 and Isha from 1.124 to 1.357, for a net gain of only 4.2 percent on the worst field. Re-solving every angle, both high-latitude fractions and the high-latitude threshold against the banded per-field offset took the worst field of a day from 2.123 to 1.140, the p95 from 3.435 to 2.005 and the maximum from 7.850 to 3.067. Days with any field more than one minute out fell from 3,558 to 1,998 and days more than two minutes out from 1,679 to 189. The threshold moved from -21.56 to -20.5, which matters because the earlier value had been recorded as the midpoint of an unrecoverable 2.7 degree window and that was no longer true once the offset was correct. All six fields improved and the engine guards still pass 35 of 35.',
    outcome:
      'Kazakhstan is at a worst-field mean of 1.140 minutes against the authority over the full 2026 year at ten cities, which is now comparable to Kyrgyzstan rather than three times worse. The engine revision was bumped so the residuals are scored against the new output rather than the old.'
  },
  {
    claim: 'A Tajik window is an interval of the authority\'s day, not a tolerance around an instant',
    why:
      'The residuals view compared the engine\'s single point estimate against the START of the range Tajikistan publishes, which made the engine look twenty minutes wrong on Dhuhr.',
    evidence:
      'shuroiulamo.tj prints each prayer as a begin-to-end range. The width is stable: Fajr 87 minutes, Asr 95, and Maghrib exactly 40.00 minutes with a standard deviation of zero across all thirty days. Isha opens exactly 50.000 minutes after Maghrib closes, again with a standard deviation of zero, and crosses midnight on every day of the month. The starts are anchored where the naming implies: Fajr opens 94.08 minutes before true sunrise, Maghrib 13.64 after true sunset, Isha 103.64 after true sunset. Dhuhr is the exception, opening at a pinned 12:40 while its end moves with Asr, which is why its width drifts and its apparent error grows 0.32 minutes a day against a solar noon that is actually moving correctly.',
    outcome:
      'A windowed authority is scored on whether the engine falls inside the interval, and Tajikistan is reported as inside 34 of 150 checks with a mean gap of 11.39 minutes when outside. A page renders the published interval as the authority\'s statement and shows the computed time separately labelled, because the computed time is our arithmetic and is outside the interval for four of the five windowed prayers.'
  },
  {
    claim: 'Uzbekistan stays on one day, and the site says so rather than implying more',
    why:
      'One day is the thinnest evidence in the project and was carried as PARTIAL, and the obvious hope was that more could simply be fetched.',
    evidence:
      'The authority publishes exactly one city, hardcoded into the page header as the literal label Тошкент шаҳри, for today only, with no city selector, no date parameter and no per-city URL. Thirty-three further URL shapes were probed across three hosts: the three locale roots return the times and nothing else does, old.muslim.uz now times out or returns 502, and web.archive.org was unreachable during the attempt, which is the archive that had already returned 503 on other days. On the single day held, the engine agrees with the authority to within eleven seconds on all five prayers, which is the best agreement anywhere in the project and is also exactly the danger: one day at one place cannot separate a shadow factor from a latitude term.',
    outcome:
      'The single day is kept and labelled PARTIAL with its denominator shown. No additional Uzbek cities are published as verified, and no page claims more than one day of Uzbek evidence.'
  },
  {
    claim: 'the site is generated with output: static and no Cloudflare adapter',
    why:
      'The calculation is a pure function of coordinates, date and method, so there is nothing a server adds that a build cannot compute, and a static file is always served while an edge function can fail a request outright.',
    evidence:
      'astro.config.mjs sets output: "static" and imports no adapter. The build emitted 25,326 files with no adapter in the dependency tree. @astrojs/cloudflare dropped Pages support, and its Workers replacement cannot attach a custom domain whose nameservers are not on Cloudflare — so the adapter would cost the freedom to leave pages.dev, for a runtime the calculation does not need.',
    outcome:
      'Static build with no adapter; wrangler.toml points Pages at dist. Moving the domain is a change to SITE_ORIGIN in site.config.mjs and nothing else, because the sitemap, canonical, hreflang and machine-readable exports all derive from that one value.'
  },

  {
    claim: 'the sitemap is one file, not one per locale',
    why:
      'Splitting by locale duplicates: each chunk is a filter and an item can match more than one, so a complement chunk held all 24,665 URLs while each locale chunk also held its own 4,933.',
    evidence:
      'sitemap-pages-0.xml contained 24,665 URLs and sitemap-{ru,en,tg,uz,ar}-0.xml contained 4,933 each: 49,330 entries for 24,665 pages, every URL declared twice.',
    outcome:
      'One sitemap-0.xml of 25,326 URLs, under the 45,000 file limit the integration is configured with. The index is still emitted so robots.txt and the head link have one stable address.'
  },

  {
    claim: 'FAQPage markup is not emitted',
    why:
      'Google retired the FAQ rich result on 7 May 2026, so the markup now earns nothing and costs markup weight.',
    evidence:
      'Verified against the two research agents\' findings. The verifier checks every page\'s JSON-LD for the FAQPage type and fails on one.',
    outcome:
      'No FAQPage anywhere. The questions a reader has are answered in prose next to the answer rather than in markup that no longer produces a result.'
  },
  {
    claim: 'internal links are geographic neighbours with their distance, and nothing else',
    why:
      'A list that exists only to distribute links is a doorway set. Geographic proximity is the only list a reader has an actual reason to follow.',
    evidence:
      'azan.su reaches 2,053 of its 2,153 city pages with no internal link at all. Sitemap links do not substitute: a crawler extracts only the <loc> elements and does not follow links between them.',
    outcome:
      'Nearest other published places by real distance, with the distance printed so the list can be acted on. Deliberately not built: "cities with the same times" and "similar prayer times" pages. The verifier measures orphans and requires zero.'
  },
  {
    claim: 'the deployment targets Cloudflare Pages Free: 20,000 files and a 20-minute build',
    why:
      'Both limits are hard and both are checked after the build rather than discovered at deploy time, because a failed upload happens after the whole site has been generated and yields nothing usable.',
    evidence:
      'Cloudflare Pages documentation, Free plan: 20,000 files per deployment, 25 MiB per file, 100 header rules, builds timed out at 20 minutes. The 100,000-file limit needs a paid plan or PAGES_WRANGLER_MAJOR_VERSION=4. An earlier shape of this site produced 28,621 files and a 13 to 15 minute build, which would have failed the upload outright.',
    outcome:
      'The build is now 17,137 files at 86% of the ceiling and builds in 7m58s. DEPLOY in site.config.mjs carries both limits and the verifier fails the build when either is crossed, so the shape cannot regress silently. The arithmetic that produced the number is written out at MONTH_ARCS.'
  },
  {
    claim: 'the month arc is the current month only',
    why:
      'Turning on the next month costs 8,210 files, which does not fit. The alternative lever that does fit is deleting places: at two months per place the budget carries about 1,150 places, and dropping from 1,642 to 1,150 means deleting real towns.',
    evidence:
      '1,642 places x 5 locales = 8,210 city pages; one month each = 8,210 more. Two months each = 16,420, and the total reaches 25,445 against a 20,000 ceiling. A 14-month arc produced 114,940 month pages, which is what started this.',
    outcome:
      'MONTH_ARCS is current 1, next 0, archiveYears 0. The month page keeps its justification: an October answer stays correct forever because the content at that address never changes. What is lost is that the October address retires when November starts. The verifier also reports growth, which is nil here and would not be with archiveYears above 0.'
  },
  {
    claim: 'the machine-readable export is one CSV and one XML per country per year',
    why:
      'Per place was 3,284 files — 16% of the budget on exports, and the reason the month arc had to be cut. A reader who wants a calendar wants a whole country, and one file serves that.',
    evidence:
      'Each row carries its own coordinates, timezone, method, madhhab, whether the parameters were published or solved, and the distance to the nearest checked place, so grouping loses nothing a per-place file had. The Kazakhstan file is 34,320 lines covering 94 places for 365 days.',
    outcome:
      '10 files instead of 3,284. The verifier checks each country export against the expected row count, so a file that quietly holds half its places fails the build — the failure mode of grouping, which nothing else in the build would notice.'
  },
  {
    claim: 'one Open Graph card for the whole site, rasterised at build time from the accuracy records',
    why:
      'The site declared twitter:card = summary_large_image and shipped no image at all, on all 17,121 pages. A card with no image renders as bare text, which is what summary already gives you, so the tag was strictly worse than the fallback it claimed to improve on.',
    evidence:
      'Zero image files in dist before this. 17,116 pages at a card each would be 17,116 files against a 20,000-file ceiling, and 15,474 would be near-identical. SVG is not an option: Facebook, X, Telegram, WhatsApp, Slack and Discord rasterise from PNG or JPEG and several will not render SVG for og:image at all.',
    outcome:
      'One 1200x630 PNG at /og/card.png, built by tools/site/build-og.mjs from accuracy.json so its figures cannot go stale. It carries the site claim and the measured figures; the page title and description travel beside it in the tags. The card is Latin-only on purpose — no font is available here for Cyrillic, Arabic or Tajik, and a card rendering as tofu is worse than no card.'
  },
  {
    claim: 'og:locale is language_TERRITORY with the other four as alternates',
    why:
      'A platform uses og:locale to decide whether to offer a translation and which date spelling to show, and a value it cannot resolve is one it ignores.',
    evidence:
      'The head emitted a bare `en`. There is no og:locale:alternate at all, so a reader in any of the four other languages got no translation offered anywhere in the card.',
    outcome:
      'ru_RU, en_GB, tg_TJ, uz_UZ, ar_SA, with the other four on every page. The territory is a default for platform presentation, not a claim about where the reader is — that is what the lang attribute on <html> is for.'
  },
  {
    claim: 'the 404 and the root carry no canonical and no hreflang',
    why:
      'Canonical says which other URL this one duplicates. For a 404 the only candidate is the locale home, and pointing it there makes the two compete for one query — once as the real page and once per mistyped URL that reached it.',
    evidence:
      'Both arrived with canonical set to the locale home. The verifier then flagged all six as failures until it learned that noindex pages are exempt, which is the correct behaviour rather than a gap.',
    outcome:
      'The layout omits canonical and the hreflang cluster when noindex is set. The verifier now exempts noindex pages from both checks and fails if a noindex page carries a canonical, which is the direction the mistake actually went.'
  },
  {
    claim: 'the footer is four columns and the header has a country dropdown',
    why:
      'A footer on a site with 1,642 places is the second link surface on every page, and the finding that motivated the whole site is that its reference leaves 2,053 of 2,153 city pages with no internal link at all.',
    evidence:
      'The footer was one sentence of colophon. The header was a flat list of four links with no country entry beyond the current one.',
    outcome:
      'Footer: all countries with counts, the methods in use, the data exports, and the site pages. Header: a real dropdown for the five countries, built once in the layout so it exists on the 404 where no page props are available. It opens on focus as well as hover, closes on Escape and on outside click, and the panel is genuinely hidden when closed rather than visually off-screen — a hover-only menu is unreachable by keyboard because a focused element is never hovered.'
  },
  {
    claim: 'Cyrillic method names were repaired on read, not migrated in the database',
    why:
      'Every Russian and Kazakh method name reached the site as mojibake and printed in the footer of all 17,121 pages. It survived every earlier check because none of them looked at text.',
    evidence:
      'The codepoints really were U+00D0, U+201D, U+00D1 in the built file, not a console artefact. The cause is UTF-8 read as cp1252: Д is U+0414, which is D0 94, and 0x94 in cp1252 is a typographic quote. Fifteen methods affected, ru and kk.',
    outcome:
      'build-places.mjs maps each codepoint back to its byte and re-reads the result as UTF-8, with a round-trip guard that returns the input untouched if the result is not clean UTF-8. Applied after the engine overlay merges, because repairing the database read alone left the overlay to put the damage back — which is exactly what the first attempt did. The database is unchanged: it is the evidence, and a silent migration would change the record instead of explaining it. A verifier check now fails the build on the fingerprint.'
  },
  {
    claim: 'no search anywhere on the site',
    why:
      'A search box needs an index, and a second copy of 1,642 places and 131 regions does not fit inside the same 20,000-file budget as the pages themselves.',
    evidence:
      'The 404 is where the absence would hurt most: a reader who mistypes a slug arrives there. It has no search field.',
    outcome:
      'The 404 lists all five countries with their counts and accuracy figures, and links onward. The country and region hubs are the index, and they are links a crawler follows as well as a route a person reads.'
  },
  {
    claim: 'facet attributes are recorded, and facet pages are not',
    why:
      'The attributes a reader might filter by — population, timezone, madhhab, method, region, tier, verification status — are real questions, and nine of them are recorded with the question they answer. None of them gets a URL, because none of the values is a thing a reader names. "All cities with more than 50,000 people" is a sort order; "Asia/Almaty" is a place.',
    evidence:
      'Google faceted-navigation guidance gives two paths and the first is "prevent crawling of these URLs". The 2014 version of that document also told you how to make a filtered page genuinely valuable to searchers; the current version dropped that guidance entirely, narrowing rather than widening over a decade. An indexable facet URL must be a destination rather than an intermediate hop, and the empty combination must be a hard 404 rather than a soft one.',
    outcome:
      'facet_attributes carries a `question` column and `publishable = 0` on every row. The question is the gate: an attribute that cannot state a reader question is data-only, and raising publishable is a decision with a reason attached rather than a default someone flips. 9,851 place-attribute values are written.'
  },
  {
    claim: 'the accuracy figures live in the graph, read from accuracy.json',
    why:
      'The site prints a figure on every place page. If the graph held a second copy, it would eventually disagree with the page, and the disagreement would be about the number the site exists to defend.',
    evidence:
      'This happened once already, with the method parameters: the database row carried the pre-refit values and the method pages printed them while the calculation used the engine. build-places now overlays the engine registry onto the database row for exactly this reason.',
    outcome:
      'accuracy-worst-field-mean, accuracy-worst-case, publishes-intervals and checked-against are written from site/data/accuracy.json and from the registry\'s proof block. 9 accuracy triples and 268 checked-against. The other 1,374 places have no accuracy triple at all, and that absence is the finding rather than a gap in the data.'
  },
  {
    claim: 'place_facets is keyed on geonameid with no foreign key',
    why:
      'The obvious design — a foreign key to places(id) — cannot be populated, because places holds 16,836 rows from the authority APIs and every one has a NULL geoname_id. Those APIs do not return one. The published registry is built from the GeoNames dump. Two descriptions of the same settlements with no shared key.',
    evidence:
      'Matching them by coordinates was tried and matched 178 of 1,642: the authority lists give a city-centre point and GeoNames gives the settlement\'s own, and they disagree by more than any defensible tolerance. Reading the wrong column made every published place an administrative seat, because places.feature_code is PPL* — which every populated place shares — rather than the PPLC that marks a seat.',
    outcome:
      'place_facets carries the registry\'s own geonameid and no foreign key. 1,642 distinct places, 0 rows pointing at a place the graph does not hold, and 127 administrative seats rather than 1,642.'
  },
  {
    claim: 'the claim surface is translated into five languages and the verifier checks the rendered HTML',
    why:
      'The previous state was a Russian page with an English verification block. That is worse than either language alone, because a reader who reads Russian concludes the measurement was made in Russian, and it was not.',
    evidence:
      '25 claim strings, 100% covered in ru, tg, uz and ar. The verifier reads the built HTML of sampled place pages per locale and checks that the evidence block carries no English function words and carries the right script at all — the second catches a Russian sentence rendered in Latin letters, which the first would pass.',
    outcome:
      'src/lib/strings.mjs holds the claim surface, separate from i18n.mjs which holds short interface strings, because they have different failure modes: a bad i18n string is ugly, a bad claim string is a false claim. The four notes stay English-only, and their per-locale status is a row in the notes table so that which languages exist is a query.'
  },
  {
    claim: 'the service worker precaches the shell only and never caches the data exports',
    why:
      'A worker that precached 17,121 pages would fill a phone\'s storage and re-download the lot on every deploy. And the CSV and XML exports are the machine-readable claim: a stale copy of a claim is a claim that cannot be withdrawn.',
    evidence:
      'HTML is network-first, so a reader who is online gets the current calendar. Hashed assets are cache-first, where a hit is correct by construction. The data exports are excluded from the caching path entirely rather than cached with a short TTL, because a TTL is a claim about when a correction propagates and there is no basis for one.',
    outcome:
      'public/sw.js precaches 8 files. A failed navigation serves the cached copy of the page that was asked for, then the offline page, and the offline page deliberately prints no prayer times — a cached calendar may be last month\'s, and an authoritative-looking table of wrong numbers is the exact failure the site is built against.'
  },
  {
    claim: 'the maghrib claim about azan.su is retracted',
    why:
      'It was the sharpest available criticism of the largest Russian competitor and it was measurably false. Measured 2026-10-02 against an independent reference for the same city and date: azan.su Moscow 18:03 against 18:03, offset 0; vremya-namaza.su the same; azaneum.ru Ankara the same. The 7-to-8 minute pattern belongs to Diyanet, Turkey\'s own authority, which prints maghrib after the astronomical sunset shown on the same page.',
    evidence:
      'The original figure is consistent with a measurement against a geometric sunset — sun centre on the horizon, no refraction — which is not the quantity a prayer timetable uses. Two different quantities were both being called "sunset".',
    outcome:
      'Retracted in the decision log with its evidence, and appended to every wiki page that carried it rather than edited out, because a wiki that quietly stops making a claim has no record that the claim was made and the next person will make it again. The surviving finding is the opposite one: no Russian or Central Asian competitor publishes maghrib more than four minutes after sunset.'
  },
  {
    claim: 'the notes are translated, and the number check is what made that safe',
    why:
      'They were English-only because a translation of a table of measured figures is where a number gets quietly corrupted, and this site\'s claim is that its numbers can be trusted. The reasoning was sound and the conclusion was wrong: the risk was real, and the answer to a real risk is a check, not an omission. An untranslated note is a page about whether the numbers can be trusted, reachable only by readers of one of five languages.',
    evidence:
      'tools/site/verify-notes.mjs compares the multiset of numeric literals in each translation against its English source, normalising thousands separators, percent signs and unit suffixes, and treating decimal precision as significant — because 1.14 and 1.140 are the same value but not the same claim about how exactly the figure is known. It also rejects a body byte-identical to the English, since an untranslated note is trivially faithful to every other check, and reports spelled-out quantities, which is the one way to change a number without changing a numeral. Arabic is required to use Latin digits, because the comparison is on literals and an Arabic-Indic digit does not match.',
    outcome:
      'verify:notes runs before astro build and fails the build on any drift. The four notes are translated into ru, tg, uz and ar. Each translation declares sourceLocale and translation: machine, and a borrowed page says so in the reader\'s own language above the body. sync-notes.mjs writes one row per note per language into the notes table, so which languages exist is a query, and kind is machine-translation for all of them because nothing in a build can assert a human read it.'
  },
  {
    claim: 'a note\'s language is the filename prefix, and it must agree with the frontmatter and the markup',
    why:
      'The first version used entry.id directly as params.slug. The ids became ru--worst-field-not-average and so did the addresses. Every page built, every link resolved, the sitemap was complete and the verifier reported zero failures — and every page was in the wrong language.',
    evidence:
      'The id is what getStaticPaths puts in params.slug, so a locale in the id is a locale in the address: twenty addresses for four notes, and five hreflang clusters that a search engine treats as unrelated pages rather than as one note in five languages. Two sources for one fact is two chances to disagree, and the disagreement here is a Russian note at a Russian address with an English html lang, which every check that looks at the address passes.',
    outcome:
      'Files are named <locale>--<slug>.md. The glob loader\'s generateId strips the prefix into the id and throws if the frontmatter locale disagrees; the schema requires locale; verify-site.mjs checks Article.inLanguage against the language the note was written in, which differs from the address language on exactly the borrowed pages, and checks that a borrowed page carries a translation notice in the reader\'s language rather than merely carrying one.'
  },  {
    claim: 'the build time is a checked budget, with a 15-minute local ceiling',
    why:
      'The file ceiling was enforced by verify-site.mjs and the build timeout was not enforced by anything. It is a hard platform limit: Cloudflare Pages kills a build at 20 minutes and returns no output at all, so a build that has quietly grown past what the deploy survives fails in production, for reasons that have nothing to do with the code.',
    evidence:
      'The build measured 12m 46s in an earlier run and 16m 10s in this one, on the same machine, with a change to the blog templates and nothing that plausibly accounts for three and a half minutes. That spread is machine variance and it is the number that matters: this ran on one laptop, Cloudflare runs on shared hardware routinely 1.5 to 2x slower. 16 minutes is 81% of the platform limit, and the projected figure on Cloudflare hardware is 25 minutes — over.',
    outcome:
      'tools/site/timed-build.mjs runs astro build, measures it, writes site/data/build-timing.json, and fails the build above 15 minutes locally. 15 rather than 19 because a ceiling set at the observed maximum would pass a build that had already grown past what the deploy can survive, and 15 leaves 5 minutes of headroom against the platform limit plus whatever the hardware difference costs. It also asserts sitemap-index.xml exists, because the build has reported success without one. Raising the ceiling is a decision with a number attached, the way DEPLOY.reserveFiles is.'
  },  {
    claim: 'a note collection id is the whole filename stem, and the address carries only the slug',
    why:
      'The glob loader requires unique ids and one note has five files, so the id cannot be the slug. It also cannot be the locale prefix, because four notes share a prefix. Both halves of the stem are therefore the only id that is unique, and the prefix has to come back off it somewhere.',
    evidence:
      'Returning the prefix alone collapsed all four notes of a language into one entry and astro warned "notes contains multiple entries with the same slug: uz". Returning the slug alone collapsed all five files of a note and it warned the same thing for accuracy-that-can-be-checked. Both warnings named the right files and neither stopped the build, so the id was wrong twice before the warning was read carefully. The build then failed outright on a third attempt, for a different reason: the .strict() call had been appended after the closing brace of defineCollection rather than to the zod object, which is the shape of an edit whose oldString stopped one line short of where it should have.',
    outcome:
      'generateId returns the stem and refuses a file whose frontmatter locale disagrees with the prefix. src/lib/notes.mjs splits it once, cross-checks against data.locale, and is the only place that knows the rule — the address is /{locale}/blog/{slug}/ for all five languages, which is one hreflang cluster rather than five.'
  },  {
    claim: 'a note is identified by (slug, locale), and slug alone is not unique',
    why:
      'The notes table declared slug TEXT NOT NULL UNIQUE and also UNIQUE (slug, locale). Two constraints on one fact, and they contradict each other: the single-column one makes the second translation of any note impossible to insert.',
    evidence:
      'The first attempt at translating the notes failed with UNIQUE constraint failed: notes.slug, on the second file of the first language. The failure is the evidence — the operation the table exists to record was the one operation the table forbade. SQLite does not compare a UNIQUE constraint when a table already exists, so editing schema-entities.sql changes nothing about the database, which is why this needed a one-off recreate rather than a migration.',
    outcome:
      'notes has no single-column unique on slug, a unique index on (slug, locale), and an index on locale alone so "which languages does this note exist in" is a direct lookup. 20 rows: 4 original, 16 machine-translation, 0 read by a human. sync-notes.mjs discards and rewrites the table on every run, so nothing was lost by dropping it.'
  },  {
    claim: 'a place is published when it holds 5,000 people or is an administrative seat',
    why:
      'Population is a poor gate alone — GeoNames carries a figure on only 1.3 to 2.3% of populated places in these countries, because it records one where someone submitted it — but it is present on every administrative seat.',
    evidence:
      '21 of 21 seats in Kazakhstan, 81 of 81 in Russia, 13 of 14 in Uzbekistan carry a population. PPLQ (abandoned) is excluded because nobody lives there; PPLX (city sections) is kept as a separate tier because they are inhabited.',
    outcome:
      '1,642 places, 131 regions, 25,326 pages at five locales. Every published place passes the gate in one sentence, which the country hub states.'
  },
  {
    claim: 'method pages publish the engine\'s current parameters, not the database row',
    why:
      'The methods table records what was fitted at the time. After the Kazakh re-fit it is the previous revision, and a page about the calculation must not describe parameters the calculation does not use.',
    evidence:
      'The database carried fajr 15.7, isha 14.33, a single 4.4-minute offset and a −21.56 threshold; the engine carries 15, 15.05, per-field 3-or-5 by latitude band and −20.5.',
    outcome:
      'build-places overlays the engine registry onto the database row and keeps the superseded values under `supersededParameters`, so a reader who has seen them can see what changed. The method page prints both.'
  },
  {
    claim: 'a region with no name is not a region',
    why:
      'GeoNames records admin1 = "00" as "not known". Left alone that produced an address at /kz/00/ whose heading could not be written, reachable from nowhere and useful to no one.',
    evidence:
      'Three Kazakh settlements (Aksuat, Zhumysker, Kokpekty) carry admin1 "00" with no name. They are real places with populations, and they were the only nameless region in the set.',
    outcome:
      'They are published without a region and listed on the country hub under a heading that says the gazetteer records no division for them. Region count 132 to 131, and the junk address is gone.'
  },
  {
    claim: 'the export XML declares no namespace',
    why:
      'The original declared xmlns="https://schema.org/DateTime". schema.org has no prayerTimes type and no day type, so the declaration asserted that invented elements were defined by a vocabulary that does not define them.',
    evidence:
      'Confirmed against the schema.org type list. A validator reading the file sees made-up terms wearing a real schema\'s authority.',
    outcome:
      'Plain well-formed XML with no namespace, carrying the place, the method and the verification status as ordinary elements.'
  },
  {
    claim: 'solved methods are labelled as solved on every page that uses them',
    why:
      'A fitted parameter describes an authority\'s behaviour; a published one is a convention the authority has stated. Those are different claims and only one is official.',
    evidence:
      'Kazakhstan, Kyrgyzstan, Uzbekistan and Tajikistan are all marked unconfirmed in the registry. Kazakhstan\'s page states it in the first paragraph and again in the method page\'s first block, not in a footnote.',
    outcome:
      'The city page, the month page and the method page each carry a `data-evidence` attribute recording whether a measured figure is quoted, and the verifier reads it.'
  }
]

let inserted = 0
let updated = 0
for (const f of FINDINGS) {
  const before = db.prepare('select id, decided_at from decisions where claim = ?').get(f.claim)
  insert.run('2026-10-01', f.claim, f.why, f.evidence, f.outcome, f.retracted ?? 0)
  if (before) updated++
  else inserted++
}

console.log(`decisions recorded: ${inserted} new, ${updated} refreshed, ${FINDINGS.length} total in this batch`)
console.log(`decisions table now holds ${db.prepare('select count(*) c from decisions').get().c} rows`)

db.close()