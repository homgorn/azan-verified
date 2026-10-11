// Single source of truth for anything that ends up in a URL, a canonical tag,
// an hreflang cluster or a sitemap entry.
//
// The reason this file exists rather than the values being scattered through the
// build: the site has to be able to move from a pages.dev subdomain to a real
// domain without a code change, and it has to be possible to read in one place
// which host the canonical URLs currently claim. Getting that wrong twice is
// how a site ends up serving two self-canonical hosts and splitting its own
// signals.

/**
 * The origin every absolute URL is built from.
 *
 * This is the one value that changes when the site moves. Nothing else in the
 * codebase may hardcode a hostname: `astro.config.mjs`, the sitemap, canonical,
 * hreflang, JSON-LD and the machine-readable exports all read it from here.
 */
export const SITE_ORIGIN = 'https://azan.pages.dev'

/**
 * Display name. Neutral on purpose: the differentiator is the verification, and
 * a name that claims accuracy the reader has not yet seen is the thing this
 * site is arguing against on every other page.
 */
export const SITE_NAME = 'Namaz Verified'

/**
 * One line, reused verbatim in meta descriptions, the accuracy page and the
 * machine-readable exports. Kept factual so it can be repeated without drift.
 */
export const SITE_TAGLINE = 'Prayer times checked against published authority timetables'

/** Default locale when a URL carries none. */
export const DEFAULT_LOCALE = 'ru'

/**
 * Locales actually generated. `native` is the language a place's own name and
 * its region's name are written in, and it decides which alternate name wins
 * for a city.
 *
 * `ar` is the honest gap: GeoNames publishes no Arabic toponyms for KZ, KG, UZ
 * or TJ, and TJ/RU have none either. Arabic pages therefore fall back to the
 * Latin name and record `nameSource: 'latin-fallback'` so the site never
 * presents a transliteration of a transliteration as an Arabic place name.
 */
export const LOCALES = [
  { code: 'ru', native: false, dir: 'ltr', lang: 'ru' },
  { code: 'en', native: false, dir: 'ltr', lang: 'en' },
  { code: 'tg', native: false, dir: 'ltr', lang: 'tg' },
  { code: 'uz', native: false, dir: 'ltr', lang: 'uz' },
  { code: 'ar', native: false, dir: 'rtl', lang: 'ar' }
]

/** The locale a country's own place and region names are written in. */
export const COUNTRY_NATIVE_LOCALE = {
  KZ: 'ru',
  KG: 'ru',
  UZ: 'uz',
  TJ: 'tg',
  RU: 'ru'
}

export const LOCALE_CODES = LOCALES.map((l) => l.code)

/**
 * Countries, in the order they appear in navigation.
 *
 * `slug` is the URL segment and is frozen: it is part of every published URL, so
 * renaming it would break links. `method` names the row in the research
 * database's method registry, and is what the engine is called with.
 *
 * `publishesWindows` is the one field here that changes how a page renders, and it
 * is not a formatting preference. Tajikistan prints each prayer as a begin-to-end
 * range, so a page that showed a single computed time there would be presenting
 * our arithmetic as the authority's statement. Where it is true the page shows the
 * published interval and labels the computed time separately.
 *
 * `verifiedSpots` is how many distinct places were compared against a published
 * timetable. It is recorded per country because it is the honest denominator of
 * any accuracy claim, and because a reader who checks one number should be able
 * to see how thin the evidence is where it is thin.
 */
export const COUNTRIES = [
  {
    code: 'KZ',
    slug: 'kazakhstan',
    name: 'Kazakhstan',
    method: 'kazakhstan',
    publishesWindows: false,
    verifiedSpots: 10,
    evidenceSpan: '2026-01-01..2026-12-31'
  },
  {
    code: 'KG',
    slug: 'kyrgyzstan',
    name: 'Kyrgyzstan',
    method: 'kyrgyzstan',
    publishesWindows: false,
    verifiedSpots: 5,
    evidenceSpan: '2026-01-01..2026-12-31'
  },
  {
    code: 'UZ',
    slug: 'uzbekistan',
    name: 'Uzbekistan',
    method: 'uzbekistan',
    publishesWindows: false,
    verifiedSpots: 1,
    evidenceSpan: '2026-09-30..2026-09-30'
  },
  {
    code: 'TJ',
    slug: 'tajikistan',
    name: 'Tajikistan',
    method: 'tajikistan',
    // Each prayer is a begin-to-end range, and Isha crosses midnight on every day
    // of the month. The Maghrib interval is exactly 40 minutes long and Isha opens
    // exactly 50 minutes after it closes, with a standard deviation of zero, so
    // these are intervals of the authority's day rather than tolerances around an
    // instant.
    publishesWindows: true,
    verifiedSpots: 1,
    evidenceSpan: '2026-09-01..2026-09-30'
  },
  {
    code: 'RU',
    slug: 'russia',
    name: 'Russia',
    method: 'rf',
    publishesWindows: false,
    verifiedSpots: 16,
    evidenceSpan: '2026-09-01..2026-09-30'
  }
]

/**
 * The publication gate.
 *
 * Population is absent from 97-99% of populated places in these five countries,
 * so it cannot be the gate alone. It is absent because GeoNames only carries a
 * figure for places someone submitted one for, which in practice means the
 * administrative seats and the larger cities: all 21 Kazakh, all 81 Russian and
 * 13 of 14 Uzbek seats have one. So the gate is population with a seat fallback.
 *
 * `PPLQ` is "abandoned populated place" and is excluded outright: at 10,732 rows
 * in Russia alone it is the single largest block of rows nobody would ever look
 * up a prayer time for. `PPLX` is a section inside a city, not a place of its
 * own, and is kept but tiered separately because its name repeats across every
 * city it belongs to.
 */
export const GATE = {
  minPopulation: 5000,
  seatFeatures: ['PPLC', 'PPLA'],
  excludedFeatures: ['PPLQ'],
  sectionFeatures: ['PPLX'],
  // How far two rows may be apart and still be the same place, in kilometres.
  // Dushanbe appears twice in the Kazakh-style dumps with identical attributes
  // under different geonameids, so identity cannot be a name comparison.
  dedupeKm: 3
}

/** How many neighbouring cities a city page links to, by real distance. */
export const NEIGHBOURS = {
  count: 12,
  maxKm: 400,
  requireDistinctRegion: true
}

/**
 * Which months get their own published URL.
 *
 * The current month only, and that is a budget decision rather than an editorial one.
 *
 * Cloudflare Pages accepts 20,000 files per deployment on the Free plan and 100,000
 * on paid, and times a build out at 20 minutes. The arithmetic with 1,642 places at
 * five locales is:
 *
 *     places        1,642 x 5 locales                        =  8,210 files
 *     months        1,642 x 5 locales x MONTH_ARCS.next      =  8,210 files
 *     regions         131 x 5 locales                        =    655 files
 *     exports        one per country per year, locale-neutral =     10 files
 *     static        homes, hubs, method, notes, feeds       =    ~150 files
 *                                                          --------------
 *                                                          = 17,235 files
 *
 * Turning `next` back on costs 8,210 files and does not fit: 25,445 against a 20,000
 * ceiling. The lever that does not fit is places, not months — at two months per place
 * the budget only carries about 1,150 places, and dropping from 1,642 to 1,150 means
 * deleting real towns. A month page is a variant of a page that already answers the
 * question; a place page is the answer.
 *
 * The month page's own justification survives this. It exists because an answer
 * engine that has cached a page for a month must keep serving the right number after
 * the calendar moves, and a month URL whose content never changes does that. Publishing
 * only the current month preserves the property exactly — October's numbers stay correct
 * forever; what is lost is that the October *address* is retired when November starts.
 *
 * `next` and `archiveYears` stay here so that raising them is a decision with a number
 * attached rather than an edit. The verifier fails the build when the file count
 * crosses `DEPLOY.maxFiles`, so this cannot regress quietly.
 */
export const MONTH_ARCS = {
  current: 1,
  next: 0,
  archiveYears: 0
}

/**
 * The host's limits, as the build enforces them.
 *
 * Cloudflare Pages, Free plan. Both numbers are checked after the build rather than
 * discovered at deploy time, because a deploy that fails on a file count fails after
 * the whole site has been generated and gives you no partial result.
 */
export const DEPLOY = {
  /** Hard ceiling on files per deployment. Exceeding it fails the upload outright. */
  maxFiles: 20000,
  /** Build timeout. Exceeding it cancels the build with whatever was written so far. */
  buildTimeoutMinutes: 20,
  /** Headroom kept below the ceiling, so a normal month's growth does not trip it. */
  reserveFiles: 2000
}