// Prayer times for a page, computed at build time by the same core that produced
// the evidence.
//
// The calculation is a pure function of coordinates, date and method, which is why
// the site is statically generated: there is no reason to run a server to add two
// minutes to a solar altitude. It also means a page can be wrong in exactly one
// way, and that way is a wrong input rather than a failing worker.
//
// Timezone offsets are resolved per date, not read from a table, because Kazakhstan
// was UTC+6 until March 2024 and Uzbekistan abolished DST, and a site whose offset
// is fixed at build time is wrong for half of every year it does not get rebuilt in.

import { computePrayerTimes, formatTime } from '../../src/core/prayer-times.mjs'
import { utcOffsetHours } from '../../src/core/timezone.mjs'
import { getMethod } from '../../src/core/methods.mjs'
import { MONTH_ARCS } from '../../site.config.mjs'

/**
 * Methods whose parameters are solved against the authority rather than published
 * by it.
 *
 * The engine throws on these unless explicitly allowed, which is the right default:
 * a method the authority has not published should be visibly labelled rather than
 * silently presented as official. Every such method in this project has been fitted
 * against the authority's own published times, which is a stronger claim than most
 * published tables offer, but it is still a claim about behaviour rather than about
 * a published convention.
 */
export const SOLVED_METHODS = new Set(
  ['kazakhstan', 'kyrgyzstan', 'uzbekistan', 'tajikistan'].filter((id) => {
    try {
      return getMethod(id).unconfirmed === true
    } catch {
      return false
    }
  })
)

export function isSolvedMethod (id) {
  return SOLVED_METHODS.has(id)
}

const DOW_INDEX = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function daysInMonth (year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * One month of times for one place.
 *
 * @param {object} place A registry record.
 * @param {number} year
 * @param {number} month 1-12.
 * @param {string[]} [dow] Weekday abbreviations, Sunday first. Passed in rather than
 *   hardcoded so the same computation serves all five languages; the times are
 *   identical across locales and only the labels differ, so recomputing per language
 *   would be 5× the work for no difference in the numbers.
 * @param {string} [methodOverride] Compute with this method instead of the place's own.
 *   Only for a method page's demonstration, where the point is to show what this
 *   method produces. Falling back to the place's own method there — which is what
 *   happened, and produced a Muslim World League page displaying Almaty's times
 *   computed by the Kazakh method — would illustrate one method with another's output.
 * @returns {{date:string, dow:string, fajr:string, sunrise:string, dhuhr:string, asr:string, maghrib:string, isha:string, ishaNextDay:boolean}[]}
 */
export function monthTable (place, year, month, dow = DOW_INDEX, methodOverride) {
  const rows = []
  const n = daysInMonth(year, month)
  for (let day = 1; day <= n; day++) {
    const date = { year, month, day }
    const offset = utcOffsetHours(place.timezone, date)
    const t = computePrayerTimes({
      latitude: place.lat,
      longitude: place.lng,
      utcOffset: offset,
      date,
      method: methodOverride ?? place.methodId,
      // Solved methods are allowed here and labelled in the interface instead. The
      // alternative is a site that refuses to publish Kazakhstan and Kyrgyzstan,
      // which are two of the five countries this site exists to cover.
      allowUnconfirmed: true
    })
    rows.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      dow: dow[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
      fajr: formatTime(t.fajr),
      sunrise: formatTime(t.sunrise),
      dhuhr: formatTime(t.dhuhr),
      asr: formatTime(t.asr),
      maghrib: formatTime(t.maghrib),
      isha: formatTime(t.isha),
      // Isha past local midnight is normal at high latitude and the engine reports
      // the civil day it lands on. Rendering it without that note produces a table
      // that looks broken rather than correct.
      ishaNextDay: (t.ishaDayOffset ?? 0) > 0
    })
  }
  return rows
}

/**
 * Which months a city publishes, read from one configuration value.
 *
 * Current and next month only, with the archive arc left at zero. See
 * MONTH_ARCS in site.config.mjs for why the arc is deliberately short: every month
 * added multiplies the URL space across five locales, and a set of addresses that
 * differ only in a date is the shape Google treats as scaled content abuse.
 */
export function monthArc (now = new Date()) {
  const out = []
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth() + 1
  for (let k = 0; k < MONTH_ARCS.current; k++) {
    let ay = y
    let am = m - k
    while (am < 1) { am += 12; ay -= 1 }
    out.push({ year: ay, month: am, isCurrent: k === 0 })
  }
  for (let k = 1; k <= MONTH_ARCS.next; k++) {
    let ay = y
    let am = m + k
    while (am > 12) { am -= 12; ay += 1 }
    out.push({ year: ay, month: am, isCurrent: false })
  }
  for (let k = 1; k <= MONTH_ARCS.archiveYears; k++) {
    let ay = y
    let am = m - k
    while (am < 1) { am += 12; ay -= 1 }
    out.push({ year: ay, month: am, isCurrent: false })
  }
  return out
}

/** Every place-month combination the site publishes. Used by the sitemap and the build. */
export function allMonthArcs () {
  return monthArc().map((a) => ({ year: a.year, month: a.month }))
}