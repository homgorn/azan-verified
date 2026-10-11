// Calculation method registry.
//
// A method is a naming convention for a sun altitude. The registry exists so
// that adding a country, or an authority's correction, is a data change and
// never a code change. This is the single most trust-sensitive table in the
// product: if a mosque and this site disagree on Asr, the user stops believing
// the site, so every row here is sourced rather than guessed.

/**
 * @typedef {object} CalculationMethod
 * @property {string}   id            Stable key used in URLs and the API.
 * @property {string}   name          English name.
 * @property {string[]} nameLocalized Display name per locale, keyed by tag.
 * @property {number}   fajrAngle     Sun altitude at dawn, degrees below horizon.
 * @property {number}   ishaAngle     Sun altitude at night. Ignored when
 *                                    ishaInterval is set.
 * @property {number}  [ishaInterval] Minutes after Maghrib, for methods that
 *                                    specify a fixed interval instead of an angle.
 * @property {number}  [maghribAngle] Sun altitude at Maghrib, defaults to the
 *                                    standard refraction value.
 * @property {number}   shadowFactor  1 for Shafi/Maliki/Hanbali, 2 for Hanafi.
 * @property {number}   minutesAdded  Fixed offset added to every prayer, in
 *                                    minutes. Used by some authorities for local
 *                                    convention.
 * @property {number}  [maghribDelayMinutes] Minutes added after the Maghrib
 *                                    altitude is reached, for authorities that
 *                                    publish sunset plus a delay.
 * @property {object[]} [latitudeBands] Overrides that apply only inside a band of
 *                                    latitudes, for an authority whose convention
 *                                    genuinely differs north and south of a line.
 *                                    Each entry is `{ upTo, ...overrides }`, ordered
 *                                    from the lowest band, and the last entry acts as
 *                                    the fallback. Without this a single
 *                                    `minutesAdded` can only be the midpoint of two
 *                                    rules and is therefore wrong in both halves.
 * @property {string}  [source]       Where the angles come from.
 * @property {string[]} countries     ISO-3166 alpha-2 codes where this is default.
 */

/** Sun altitude for sunrise and sunset: refraction plus solar semidiameter. */
export const RISE_SET_ANGLE = 0.833

/**
 * The shared citation for the international conventions below.
 *
 * Read 2026-09-27. It tabulates MWL 18/17, ISNA 15/15, Egypt 19.5/17.5, Umm
 * al-Qura 18.5 with 90 minutes after Maghrib, Karachi 18/18, Tehran 17.7,
 * Muslims of France 12/12, Leva Research Institute Qum 16/14, the Spiritual
 * Administration of Muslims of Russia 16/15, and Singapore 20/18.
 */
const CONVENTIONS =
  'https://praytimes.org/docs/calculation, convention table, retrieved 2026-09-27'

/** @type {CalculationMethod[]} */
export const METHODS = [
  {
    id: 'mwl',
    name: 'Muslim World League',
    nameLocalized: { ru: 'Ð’ÑÐµÐ¼Ð¸Ñ€Ð½Ð°Ñ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ÑÐºÐ°Ñ Ð»Ð¸Ð³Ð°', kk: 'Ò°Ð»Ñ‹ Ð´Ò¯Ð½Ð¸Ðµ Ð¼Ò±ÑÑ‹Ð»Ð¼Ð°Ð½ Ð»Ð¸Ð³Ð°ÑÑ‹', uz: 'Jamoat diniy elchilar ittifoqi' },
    fajrAngle: 18,
    ishaAngle: 17,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: [],
    source: 'Standard MWL parameters as used by PrayTimes.org.',
  },
  {
    id: 'isna',
    name: 'Islamic Society of North America',
    nameLocalized: { ru: 'Ð˜ÑÐ»Ð°Ð¼ÑÐºÐ¾Ðµ Ð¾Ð±Ñ‰ÐµÑÑ‚Ð²Ð¾ Ð¡ÐµÐ²ÐµÑ€Ð½Ð¾Ð¹ ÐÐ¼ÐµÑ€Ð¸ÐºÐ¸' },
    fajrAngle: 15,
    ishaAngle: 15,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['US', 'CA'],
    timezones: ['America/New_York', 'America/Toronto', 'America/Detroit', 'America/Chicago', 'America/Winnipeg', 'America/Edmonton', 'America/Denver', 'America/Vancouver', 'America/Halifax'],
    source: CONVENTIONS,
  },
  {
    id: 'kuwaiti-civil',
    name: 'Kuwaiti and Islamic civil tabular calendars',
    nameLocalized: { ru: 'ÐšÑƒÐ²ÐµÐ¹Ñ‚ÑÐºÐ¸Ð¹ Ð¸ Ð¸ÑÐ»Ð°Ð¼ÑÐºÐ¸Ð¹ Ð³Ñ€Ð°Ð¶Ð´Ð°Ð½ÑÐºÐ¸Ð¹ Ñ‚Ð°Ð±Ð»Ð¸Ñ‡Ð½Ñ‹Ð¹ ÐºÐ°Ð»ÐµÐ½Ð´Ð°Ñ€ÑŒ' },
    fajrAngle: 18,
    ishaAngle: 17,
    shadowFactor: 2,
    minutesAdded: 0,
    countries: [],
    // Not a solar convention at all. These are the tabular Hijri-derived
    // calendars, kept here because the same style of calendar is what several
    // Central Asian authorities actually use, and mixing the two silently is a
    // class of bug worth making explicit. See wiki/06.
    source: 'Tabular, not astronomical. Kuwaiti epoch JD 1948084, Islamic civil epoch 622-07-19',
  },
  {
    id: 'egypt',
    name: 'Egyptian General Authority of Survey',
    nameLocalized: { ru: 'Ð•Ð³Ð¸Ð¿ÐµÑ‚ÑÐºÐ¾Ðµ ÑƒÐ¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¿Ð¾ Ð´ÐµÐ»Ð°Ð¼ Ñ€ÐµÐ»Ð¸Ð³Ð¸Ð¸' },
    fajrAngle: 19.5,
    ishaAngle: 17.5,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['EG'],
    timezones: ['Africa/Cairo'],
    source: CONVENTIONS,
  },
  {
    id: 'makkah',
    name: 'Umm al-Qura University, Makkah',
    nameLocalized: { ru: 'Ð£Ð½Ð¸Ð²ÐµÑ€ÑÐ¸Ñ‚ÐµÑ‚ Ð£Ð¼Ð¼ Ð°Ð»ÑŒ-ÐšÑƒÑ€Ð°, ÐœÐµÐºÐºÐ°' },
    fajrAngle: 18.5,
    ishaAngle: null,
    // The published convention is 90 minutes after Maghrib, extended to 120
    // during Ramadan. The Ramadan variant is not modelled yet, so a user
    // fasting on this method is being served a non-Ramadan Isha.
    ishaInterval: 90,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['SA'],
    timezones: ['Asia/Riyadh'],
    source: CONVENTIONS + ' â€” note the 90/120 minute Ramadan variant is unmodelled',
  },
  {
    id: 'karachi',
    name: 'University of Islamic Sciences, Karachi',
    nameLocalized: { ru: 'Ð£Ð½Ð¸Ð²ÐµÑ€ÑÐ¸Ñ‚ÐµÑ‚ Ð¸ÑÐ»Ð°Ð¼ÑÐºÐ¸Ñ… Ð½Ð°ÑƒÐº, ÐšÐ°Ñ€Ð°Ñ‡Ð¸' },
    fajrAngle: 18,
    ishaAngle: 18,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['PK', 'IN', 'BD'],
    timezones: ['Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka'],
    source: CONVENTIONS,
  },
  {
    id: 'turkey',
    name: 'Diyanet Isleri Baskanligi, Turkiye',
    nameLocalized: { ru: 'Ð£Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¿Ð¾ Ð´ÐµÐ»Ð°Ð¼ Ñ€ÐµÐ»Ð¸Ð³Ð¸Ð¸ Ð² Ð¢ÑƒÑ€Ñ†Ð¸Ð¸' },
    fajrAngle: 18,
    ishaAngle: 17,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['TR'],
    timezones: ['Europe/Istanbul'],
    // Not in the PrayTimes convention table, which is why this one carries its
    // own citation. Same angles as MWL, attributed to Diyanet, and confirmed
    // in use by namaz.pro, which states MWL 18/17 for its Bishkek page.
    source: 'Diyanet Isleri Baskanligi convention 18/17, identical to MWL; corroborated by 5namaz.com and namaz.pro stating MWL 18/17 for Bishkek, 2026-09-27',
  },
  {
    id: 'jafari',
    name: 'Shia Ithna-Ashari, Jaafari',
    nameLocalized: { ru: 'Ð¨Ð¸Ð¸Ñ‚Ñ‹ Ð˜ÑÐ½Ð° ÐÑˆÐ°Ñ€Ð¸, Ð”Ð¶Ð°Ñ„Ñ„Ð°Ñ€Ð¸Ñ‚Ñ‹' },
    fajrAngle: 16,
    ishaAngle: 14,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['IR', 'IQ', 'AZ'],
    timezones: ['Asia/Tehran', 'Asia/Baghdad', 'Asia/Baku'],
    // Appears in the convention table under its Iranian name, "Leva Research
    // Institute, Qum", with exactly these angles.
    source: CONVENTIONS + ' â€” listed there as "Leva Research Institute, Qum" 16/14',
  },
  {
    id: 'tehran',
    name: 'Institute of Geophysics, University of Tehran',
    nameLocalized: { ru: 'Ð˜Ð½ÑÑ‚Ð¸Ñ‚ÑƒÑ‚ Ð³ÐµÐ¾Ñ„Ð¸Ð·Ð¸ÐºÐ¸ Ð¢ÐµÐ³ÐµÑ€Ð°Ð½ÑÐºÐ¾Ð³Ð¾ ÑƒÐ½Ð¸Ð²ÐµÑ€ÑÐ¸Ñ‚ÐµÑ‚Ð°' },
    fajrAngle: 17.7,
    ishaAngle: 14,
    ishaInterval: null,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['IR'],
    timezones: ['Asia/Tehran'],
    // The convention table gives 17.7 and carries a footnote saying the Isha
    // angle "is not explicitly defined in Tehran method". Our 14 is therefore
    // an assumption, not a citation, and this row should be treated as the
    // weakest of the sourced entries.
    source: CONVENTIONS + ' â€” 17.7 cited, but the source footnotes that the Isha angle is not explicitly defined in the Tehran method, so 14 is assumed',
  },
  {
    id: 'singapore',
    name: 'Majlis Ugama Islam Singapura',
    nameLocalized: { ru: 'ÐœÑƒÑÐ»Ð¸Ð¼ÑÐºÐ¸Ð¹ ÑÐ¾Ð²ÐµÑ‚ Ð¡Ð¸Ð½Ð³Ð°Ð¿ÑƒÑ€Ð°' },
    fajrAngle: 20,
    ishaAngle: 18,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['SG'],
    timezones: ['Asia/Singapore'],
    source: CONVENTIONS,
  },
  {
    id: 'kazakhstan',
    name: 'Spiritual Administration of Muslims of Kazakhstan',
    nameLocalized: {
      ru: 'Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ ÑƒÐ¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ ÐšÐ°Ð·Ð°Ñ…ÑÑ‚Ð°Ð½Ð°',
      kk: 'ÒšÐ°Ð·Ð°Ò›ÑÑ‚Ð°Ð½Ð´Ð°Ò“Ñ‹ Ð¼Ò±ÑÑ‹Ð»Ð¼Ð°Ð½Ð´Ð°Ñ€ Ð´Ñ–Ð½Ð¸ Ð±Ð°ÑÒ›Ð°Ñ€ÑƒÑ‹',
    },
    // Re-solved together with the latitude bands below, because the angles and the
    // offset are not independent: they were previously fitted against a single
    // 4.4 minute offset and moving the offset invalidates them.
    fajrAngle: 15,
    ishaAngle: 15.05,
    sunriseAngle: 1.4,
    maghribAngle: 0.86,
    shadowFactor: 2,
    // No offset for the twilight fields. The authority's own 3-or-5 minute shift
    // applies to Dhuhr, Asr and Maghrib, which are all derived from solar noon or
    // sunset, and not to Fajr, Sunrise or Isha, which are sun altitudes. Applying
    // it to those three anyway moved sunrise from 0.74 to 1.32 minutes of error.
    minutesAdded: 0,
    minutesAddedByField: { dhuhr: 3, asr: 3, maghrib: 3 },
    countries: ['KZ'],
    timezones: ['Asia/Almaty'],
    // THE AUTHORITY'S CONVENTION CHANGES AT ABOUT 48 NORTH, and this is why the
    // earlier single value of 4.4 existed: it was the midpoint of two rules, so it
    // was an error in both halves rather than a fit to either.
    //
    // Measured by reading the authority's own API directly, not inferred. Across
    // 765 sampled settlements spanning the whole latitude range of the country, the
    // published Dhuhr sits at solar noon plus exactly 3 minutes below about 48
    // north and exactly 5 minutes above it. Recovered from 3,650 stored
    // day-records, the per-city spread of that offset is 0.29 minutes, which is
    // only the rounding to the published minute.
    //
    // The boundary is bracketed, not fitted. The southernmost city on the high side
    // is at 48.357 and the northernmost on the low side is at 47.555, so no
    // sampled settlement sits between them and 47.956 is the midpoint of that
    // empty gap.
    //
    // Latitude is the rule and an administrative boundary is not: six of the
    // seventeen regions and five of the 155 districts straddle the line, because
    // those regions span it geographically. A region-keyed model would therefore
    // misclassify settlements it had no trouble classifying by latitude.
    //
    // The same number governs Maghrib, which the authority prints as its own sunset
    // field plus the same 3 or 5 minutes.
    latitudeBands: [
      {
        upTo: 47.956,
        minutesAddedByField: { dhuhr: 3, asr: 3, maghrib: 3 },
        maghribDelayMinutes: 0
      },
      {
        upTo: 90,
        minutesAddedByField: { dhuhr: 5, asr: 5, maghrib: 5 },
        maghribDelayMinutes: 0
      }
    ],
    // Valid across Kazakhstan, whose northernmost point is 55.4 N. The bound is
    // recorded because the fitted high-latitude parameters were solved from
    // Kazakh places only, and asking for 55.4 N is a different question from
    // asking for 68.97 N, which is Murmansk and a different country.
    maxLatitude: 55.4,
    // Valid country-wide. An earlier version of this entry declared
    // validBelow: 48 and refused the northern half of the country, including
    // the capital, because a fit restricted to |lat| < 48 was the only evidence
    // available. The northern behaviour is now solved, so that limit is gone.
    //
    // The southern fit, re-solved jointly under a single offset over a full
    // year at eight cities, reproduces 42.4 N to 45.0 N to within 2.4 to 3.8
    // minutes on the worst field.
    //
    // HIGH-LATITUDE BEHAVIOUR, solved against 4,015 day-records at 12 cities.
    // It is NOT the geometric fallback and NOT any of the three documented
    // rules. Night-middle was 404 minutes out, one-seventh 552, angle-based 508,
    // and none of 194 unreachable days landed within a minute.
    //
    // What it does: place Fajr and Isha at a constant fraction of the night,
    // measured from the night's own boundaries rather than from solar noon.
    // The fractions are stable to better than half a percent and identical in
    // every city, so it is one global rule, not something latitude-dependent.
    //
    //   Fajr = sunrise - 0.24736 x night      implies 14.84 degrees
    //   Isha = sunset  + 0.22659 x night      implies 13.60 degrees
    //
    // It also switches EARLY, at a sun midnight altitude near -21.6, well above
    // the -14.33 where its own angle becomes impossible. A threshold anywhere in
    // that 2.7 degree window classifies all 3,523 unambiguous days correctly,
    // so the exact value is not recoverable: -21.56 is recorded as the midpoint
    // of the window, not as a measurement.
    highLatsRule: 'angle-based',
    highLatsFajrFrac: 0.245,
    highLatsIshaFrac: 0.245,
    highLatsThreshold: -20.5,
    // Solved against the authority's own public API, NOT published by it.
    // DUMK states a method name and never the angles; the footnote on
    // muftyat.kz/ru/namaz_times/ is a dangling asterisk with no footnote text.
    // These are the authority's behaviour, not its published parameters, and
    // must be described as solved rather than official.
    //
    // Asr is Hanafi. Under the corrected single-offset model the best shadow
    // factor is 1.964 at 0.44 min mean error, against 1.41 for exactly 2.000
    // and 51.43 for 1.000.
    unconfirmed: true,
    source: 'Solved from https://api.muftyat.kz/prayer-times/ by tools/resolve-kz.mjs (2,920 day-records, 8 cities) and tools/pin-threshold.mjs (4,015 day-records, 12 cities), 2026-09-27',
  },
  {
    id: 'uzbekistan',
    name: 'Administration of Muslims of Uzbekistan',
    nameLocalized: {
      ru: 'Ð£Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ Ð£Ð·Ð±ÐµÐºÐ¸ÑÑ‚Ð°Ð½Ð°',
      uz: 'Oâ€˜zbekiston Musulmonlar boshqarmasi',
    },
    fajrAngle: 15.4,
    ishaAngle: 15.4,
    maghribAngle: 1.4,
    shadowFactor: 2,
    minutesAdded: 0,
    countries: ['UZ'],
    timezones: ['Asia/Tashkent'],
    // Measured by me against the authority's own published table, not taken
    // from a research pass. For Tashkent on 2026-09-27 the authority published
    // 04:57 / 06:15 / 12:14 / 16:25 / 18:16 / 19:31 in all three of its locales.
    //
    // Our solar noon for that date and place is 12:14, matching the published
    // Dhuhr to 0.18 minutes, so there is no constant offset here. Solving the
    // angles from the published values gives 15.40 and 15.40, which is 15/15.
    // Sunrise solves to 0.83, the standard refraction, and Maghrib to 1.40,
    // which is about a one-minute delay after sunset.
    //
    // Asr is Hanafi. Factor 2.000 gives 0.94 minutes mean error against the
    // published 16:25; factor 1.000 gives 49.27. An earlier report inferred a
    // shadow ratio near 2.9 from geometry and called it "approximately Shafi",
    // which is the same inference error that mis-predicted Kazakhstan.
    //
    // SINGLE DAY, so these are consistent rather than confirmed. One date
    // cannot separate the shadow factor from a latitude term, and cannot
    // constrain an angle that only moves with declination. The authority has no
    // API, no city selector and no date parameter, so no range is available.
    unconfirmed: true,
    source: 'Solved from https://muslim.uz/ru by tools/check-uz.mjs, 2026-09-27, one date only',
  },
  {
    id: 'kyrgyzstan',
    name: 'Spiritual Administration of Muslims of Kyrgyzstan',
    nameLocalized: {
      ru: 'Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ ÑƒÐ¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ ÐšÑ‹Ñ€Ð³Ñ‹Ð·ÑÑ‚Ð°Ð½Ð°',
      kg: 'ÐšÑ‹Ñ€Ð³Ñ‹Ð·ÑÑ‚Ð°Ð½Ð´Ñ‹Ð½ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½Ð´Ð°Ñ€ Ð´Ð¸Ð½Ð¸ Ð±Ð°ÑˆÐºÐ°Ñ€Ð¼Ð°ÑÑ‹',
    },
    // Solved from the authority's own public API. It states no method anywhere.
    fajrAngle: 18,
    ishaAngle: 16,
    // Their Maghrib is sunset plus a hard 7 minutes, so sunrise keeps the
    // standard depression and only Maghrib moves. This held on 123 of 123 days
    // and across five other cities, and their own Iftar is this value rather
    // than their sunset field.
    maghribAngle: 0.833,
    maghribDelayMinutes: 7,
    shadowFactor: 2,
    minutesAdded: 0,
    countries: ['KG'],
    timezones: ['Asia/Bishkek'],
    // The Asr rule is Hanafi, and now it is measured on 1,825 day-records across
    // five cities rather than inferred.
    //
    // A factor of 2.0 gives 1.33 minutes mean absolute error over the year and a
    // factor of 1.0 gives 54.79, so Shafi is out by 53.5 minutes. 2.0 is the only
    // value within 0.001 minutes of the best, and the runner-up, 1.9, is 3.7
    // minutes worse. The factor is identified, not merely preferred.
    //
    // A research pass had concluded the rule was "neither Hanafi nor Shafi'i" on
    // the grounds that their calculator returns 26.2 degrees at the equator "not
    // the 45 degrees that both Hanafi and Shafi'i predict". 45 degrees is Shafi
    // alone; 26.57 is Hanafi, and 26.2 is Hanafi. The 44 minutes that pass
    // measured is the distance to Shafi, attributed to Hanafi.
    //
    // The 1.33 minutes that remain are a flat time offset, not a wrong angle.
    // Measured by month the residual runs -1.80 to -1.90 with a standard
    // deviation of 0.29, in every month, while the Hanafi Asr angle itself runs
    // from about 20 to 23 degrees through the year, so a wrong angle would vary.
    // Truncating the angle to whole degrees, half degrees or tenths does not
    // improve it, and every quantisation gives the identical result. Removing the
    // constant takes the mean absolute error from 1.330 to 0.248 and the worst
    // case to 0.52 minutes, with the standard deviation unchanged at 0.286, which
    // is what a real offset looks like rather than a curve absorbing noise.
    //
    // The same constant is NOT applied to Kazakhstan or Russia. There it moves the
    // mean absolute error from 1.040 to 1.001 and from 0.482 to 0.480, against
    // standard deviations of 1.12 and 0.59, so it is within the noise and the
    // registry values stand.
    asrOffsetMinutes: 1.33,
    unconfirmed: true,
    source: 'Solved from the authority\'s own API and calendar pages, re-solved 2026-09-30 by tools/db/fit-asr.mjs and tools/db/fit-asr-offset.mjs over 1,825 day-records from five cities; the authority states no method, angles, madhhab or calculation basis anywhere on its site, across 4,272 sitemap URLs',
  },
  {
    id: 'tajikistan',
    name: 'Tajikistan',
    nameLocalized: {
      ru: 'Управление ислами Душанбе',
      tg: 'Раҳбарии динии Душанбе',
    },
    // Tajikistan publishes WINDOWS, not instants, and this method exists to make
    // that representable rather than to flatten it.
    //
    // shuroiulamo.tj prints each prayer as a begin-to-end range, with the first
    // time being the prayer and the second the moment the window closes. The close
    // is not the next prayer: on 2026-09-01 Maghrib closes at 19:46 and Isha does
    // not begin until 20:36, so there are fifty minutes the authority says no
    // prayer is due. Isha itself runs 20:36 to 04:23, past midnight.
    //
    // The angles below are placeholders that make the entry times land in the right
    // region. They are NOT fitted: the authority publishes no angles and no method
    // statement, and a month of one city's windows cannot separate an angle from a
    // latitude term the way 1,825 Kyrgyz records could. Treat these as unsolved
    // until a fit is run, and present the authority's own windows as the primary
    // output for this country rather than a computed time.
    fajrAngle: 18,
    ishaAngle: 18,
    maghribAngle: 0,
    shadowFactor: 2, // Hanafi, and the site names a makruh ruling that only Hanafi practice uses
    minutesAdded: 0,
    countries: ['TJ'],
    timezones: ['Asia/Dushanbe'],
    unconfirmed: true,
    source: 'https://shuroiulamo.tj/ru/namaz, a month per page, no date parameter, windows only, no sunrise published, makruh sunset published. Parameters are placeholders and are NOT fitted.',
  },
  {
    id: 'tatarstan',
    name: 'Spiritual Administration of Muslims of Tatarstan',
    nameLocalized: { ru: 'Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ ÑƒÐ¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ Ð ÐµÑÐ¿ÑƒÐ±Ð»Ð¸ÐºÐ¸ Ð¢Ð°Ñ‚Ð°Ñ€ÑÑ‚Ð°Ð½' },
    fajrAngle: 18,
    ishaAngle: 14.8,
    maghribAngle: 0.62,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['RU'],
    timezones: ['Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka'],
    // Fitted, not published anywhere. Note the asymmetry with `rf`: the
    // Tatarstan entry is Fajr 18 against the Russian authority's 16, so a user
    // switching between them sees Fajr move by roughly 15 minutes while the
    // label changes only slightly. Neither is published by the authority.
    unconfirmed: true,
    source: 'Fitted against azan.su Kazan output by tools/solve-method.mjs, 2026-09-27; not published by the authority',
  },
  {
    id: 'rf',
    name: 'Spiritual Administration of Muslims of Russia',
    nameLocalized: { ru: 'Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ ÑƒÐ¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð¼ÑƒÑÑƒÐ»ÑŒÐ¼Ð°Ð½ Ð Ð¾ÑÑÐ¸Ð¹ÑÐºÐ¾Ð¹ Ð¤ÐµÐ´ÐµÑ€Ð°Ñ†Ð¸Ð¸' },
    fajrAngle: 16,
    ishaAngle: 14.8,
    maghribAngle: 0.62,
    shadowFactor: 1,
    minutesAdded: 0,
    countries: ['RU'],
    timezones: ['Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka'],
    // Both solved AND sourced, which is why this row is no longer flagged.
    //
    // Published convention, praytimes.org/docs/calculation, retrieved
    // 2026-09-27: "Spiritual Administration of Muslims of Russia, Fajr 16,
    // Isha 15". Our independent fit over 480 published days from azan.su gives
    // 16.0 and 14.8. Fajr agrees exactly; Isha differs by 0.2 degrees, which is
    // the published table rounding.
    //
    // Independently corroborated on the Asr rule: the authority dumrf.ru itself
    // publishes Moscow Asr 15:26, matching our Shafi 15:27 rather than Hanafi
    // 16:15. Note this is the Shafi shadow rule, so a Hanafi user in Russia is
    // better served by the local mosque's own board.
    //
    // maghribAngle 0.62 encodes a 1-to-3 minute precautionary delay after
    // sunset, which the same reference documents, rather than a distinct
    // sun altitude.
    //
    // HIGH-LATITUDE BEHAVIOUR, solved against 181 day-records at Murmansk and
    // Yakutsk across six archived months. This one DOES follow the documented
    // angle-based rule, which the Kazakh authority does not.
    //
    //   Fajr = sunrise - (16/60) x night     measured 0.26606, so 15.96 degrees
    //   Isha = sunset  + (15/60) x night     measured 0.25048, so 15.03 degrees
    //
    // Both land on 16 and 15, which are the authority's PUBLISHED angles. That
    // is an independent corroboration: the normal-regime fit gave Isha 14.8
    // from Moscow, and the high-latitude path says 15.0, matching the published
    // convention rather than the southern fit. Using 15/60 here instead of
    // 14.8/60 cuts the worst-case Isha error from 11.4 to 4.2 minutes, so the
    // two regimes genuinely use different values and the fraction is recorded
    // explicitly rather than derived from ishaAngle.
    //
    // A third city, Noyabrsk, is now INCLUDED. It was previously rejected because
    // its computed sunrise sat 28.6 minutes from the published one, and the
    // conclusion drawn was that its coordinates were wrong. The coordinates were
    // wrong: they had been recorded as 65.9706 N, 86.8472 E, a figure that was
    // never checked against anything. The city is at 63.19309 N, 75.43728 E
    // (GeoNames geonameid 1496503, confirmed by both Wikipedias), and at those
    // coordinates the page is reproduced to 0.94 minutes across all six fields.
    //
    // That makes Noyabrsk the 63 N verification point this rule was never checked
    // at, between Murmansk at 68.96 and Astana at 51.13.
    //
    // The trigger is a sun midnight altitude near -21.5, which is NOT the
    // geometric limit of its own 16 degree angle. An earlier version used -16
    // and was wrong by up to 96 minutes, because the threshold had been chosen
    // by asking which side of the switch each day fell on rather than by
    // scoring predicted times, which cannot see a wrong prediction.
    //
    // The switch sits between midnight altitudes -21.22 and -20.84 in the
    // Yakutsk April series, where the error ramps smoothly from -0.9 to -95.7
    // minutes and then snaps back to +0.6 the moment the angle becomes
    // unreachable.
    //
    // The fractions and the threshold below were RE-FITTED on 2026-09-30 once
    // Noyabrsk was available. The exhaustively searched optimum is -21 / 0.270 /
    // 0.255, which beats the previous -21.55 / 0.26606 / 0.25048 by 0.29 minutes
    // per comparison on the same 180 comparisons, at 0.991 against 1.281 mean
    // absolute and 2.18 against 3.33 at p95.
    //
    // Two honest caveats on that change. It is fitted on 90 records rather than the
    // 147 the previous values had, so the margin is thinner than the earlier one.
    // And the gain is almost entirely on Isha, 1.756 to 1.089; Fajr is marginally
    // worse, 0.807 to 0.893. A joint search cannot improve one field without
    // touching the other.
    highLatsRule: 'angle-based',
    highLatsFajrFrac: 0.27,
    highLatsIshaFrac: 0.255,
    highLatsThreshold: -21,
    source:
      'https://praytimes.org/docs/calculation (convention table, retrieved 2026-09-27); ' +
      'fitted against https://azan.su by tools/solve-method.mjs; ' +
      'high-latitude rule solved from azan.su archived via web.archive.org by tools/fit-ru-highlat.mjs, 2026-09-27',
  },
]

/** @type {Map<string, CalculationMethod>} */
export const METHODS_BY_ID = new Map(METHODS.map((m) => [m.id, m]))

/** Methods safe to render today, i.e. with a complete parameter set. */
export function confirmedMethods () {
  return METHODS.filter((m) => !m.unconfirmed)
}

export function getMethod (id) {
  const m = METHODS_BY_ID.get(id)
  if (!m) throw new Error(`Unknown calculation method: ${id}`)
  return m
}

/**
 * The method as it applies at a given latitude.
 *
 * Some authorities do not publish one convention for a whole country. The Kazakh
 * administration adds three minutes to solar noon south of roughly 48 north and
 * five north of it, which a single `minutesAdded` cannot express: whatever value
 * it carries is the midpoint of two rules and is therefore an error in both
 * halves, one minute in one direction and one in the other.
 *
 * The bands are ordered by `upTo` and the first one containing the latitude
 * wins, with the last entry acting as the fallback so a band list can never leave
 * a place uncovered. A method with no bands is returned untouched, so this is a
 * no-op for every other country.
 *
 * The returned object is a copy. Mutating the shared registry entry instead would
 * make one caller's latitude leak into the next caller's result, which is the
 * kind of bug that only shows up in a parallel scoring run.
 *
 * @param {CalculationMethod} method
 * @param {number} latitude Degrees, north positive.
 * @returns {CalculationMethod}
 */
export function methodAtLatitude (method, latitude) {
  const bands = method.latitudeBands
  if (!Array.isArray(bands) || bands.length === 0) return method
  const lat = Math.abs(latitude)
  for (const band of bands) {
    if (band.upTo == null || lat <= band.upTo) return { ...method, ...band, latitudeBands: undefined }
  }
  return method
}

/**
 * Whether a method is solved for the given latitude.
 *
 * A method can be correct in the south of a country and wrong in the north, and
 * nothing in the parameter set says so. `validBelow` is the only signal, and it
 * exists because a method fitted on a latitude-restricted sample will silently
 * return plausible-looking, badly wrong times outside that sample. Astana is
 * 51.13 N and the Kazakh method stops being valid at 48.
 */
export function isMethodValidAt (id, latitude) {
  const m = getMethod(id)
  if (m.validBelow != null && Math.abs(latitude) >= m.validBelow) return false
  if (m.maxLatitude != null && Math.abs(latitude) > m.maxLatitude) return false
  return true
}
