// One module owns every URL the site emits.
//
// The research behind this is not stylistic. A page reachable under two URL shapes
// splits its own signals, and the reference site reached 2,053 of its 2,153 city
// pages with no internal link at all. Both problems are cheap to prevent and
// expensive to fix afterwards, and both are prevented here by having exactly one
// place that can build a URL.

import { SITE_ORIGIN, SITE_NAME, SITE_TAGLINE, DEFAULT_LOCALE, LOCALE_CODES, COUNTRIES, COUNTRY_NATIVE_LOCALE } from '../../site.config.mjs'

export { SITE_ORIGIN, SITE_NAME, SITE_TAGLINE, DEFAULT_LOCALE, LOCALE_CODES, COUNTRIES, COUNTRY_NATIVE_LOCALE }

/** Locale that carries a place's own name and its region's name. */
export function nativeLocale (countryCode) {
  return COUNTRY_NATIVE_LOCALE[countryCode] ?? DEFAULT_LOCALE
}

/**
 * The locale whose metadata a page falls back to when a translation is missing.
 *
 * `ar` is the deliberate case: GeoNames publishes no Arabic toponyms for KZ, KG,
 * UZ or TJ, so those pages carry the Latin name and are marked `latin-fallback`.
 * Falling back to English rather than inventing an Arabic transliteration keeps
 * the page honest at the cost of not being localised.
 */
export function resolveLocale (locale) {
  return LOCALE_CODES.includes(locale) ? locale : DEFAULT_LOCALE
}

export const localePath = (locale) => `/${resolveLocale(locale)}/`

export const countryPath = (locale, countrySlug) =>
  `${localePath(locale)}${countrySlug}/`

export const regionPath = (locale, countrySlug, regionSlug) =>
  `${localePath(locale)}${countrySlug}/${regionSlug}/`

export const cityPath = (locale, countrySlug, citySlug) =>
  `${localePath(locale)}${countrySlug}/${citySlug}/`

/**
 * The immutable per-month URL.
 *
 * Per-month rather than per-date on purpose. Per-date across every city and every
 * day is 2,190,000 URLs, which is scaled content abuse by the letter of Google's
 * own definition: many pages where the content makes little sense to a reader.
 * A month page also happens to be the unit an AI answer engine caches badly, so an
 * address whose content never changes is worth having.
 */
export const monthPath = (locale, countrySlug, citySlug, year, month) =>
  `${cityPath(locale, countrySlug, citySlug)}${year}/${String(month).padStart(2, '0')}/`

export const methodPath = (locale, methodId) => `${localePath(locale)}method/${methodId}/`
export const accuracyPath = (locale) => `${localePath(locale)}accuracy/`
export const blogPath = (locale) => `${localePath(locale)}blog/`
export const blogPostPath = (locale, slug) => `${blogPath(locale)}${slug}/`

/**
 * The machine-readable export for a country and year.
 *
 * Locale-neutral, so a page in any of the five languages points at the same file: the
 * numbers are identical across languages and the file contains no prose, so five
 * copies would be five identical documents competing for the same query.
 *
 * Per country rather than per place. Per place was 3,284 files against a 20,000-file
 * deployment ceiling — 16% of the budget on exports, and the reason the month arc had
 * to be cut to one month. Each row carries its own coordinates, timezone, method and
 * verification status, so grouping by country loses nothing a per-place file had.
 */
export const dataCsvPath = (countrySlug, year) => `/data/${countrySlug}/${year}.csv`
export const dataXmlPath = (countrySlug, year) => `/data/${countrySlug}/${year}.xml`

export const absolute = (path) => new URL(path, SITE_ORIGIN).href

/** The hreflang cluster for anything below a locale. Shared by <head> and the sitemap. */
export function alternates (rest) {
  const links = LOCALE_CODES.map((l) => ({ hreflang: l, href: absolute(`/${l}/${rest}/`) }))
  links.push({ hreflang: 'x-default', href: absolute(`/en/${rest}/`) })
  return links
}