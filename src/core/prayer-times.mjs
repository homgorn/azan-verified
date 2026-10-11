// Prayer time computation.
//
// Given a place, a date and a calculation method, produce the five obligatory
// prayers plus sunrise, both in decimal hours local to the place's own civil
// day. This module owns the policy that turns sun altitudes into times: how
// high latitudes are handled, how the shadow rule is applied, and how the
// result is clipped to a single civil day. The astronomy lives in solar.mjs and
// the parameters live in methods.mjs.

import { fixHour, julianDay, midDay, sunAngleTime, sunAngleOffset, asrTime, sunPosition } from './solar.mjs'
import { RISE_SET_ANGLE, getMethod, methodAtLatitude } from './methods.mjs'

/** Fraction of the day each prayer is assumed to fall in, as a first guess. */
const DEFAULT_PORTIONS = {
  fajr: 1 / 7,
  sunrise: 1 / 7,
  dhuhr: 1 / 2,
  asr: 1 / 2,
  sunset: 1 / 7,
  maghrib: 1 / 7,
  isha: 1 / 7,
}

/** How to place Fajr and Isha on days the requested sun altitude is unreachable. */
export const HIGH_LAT_RULES = ['night-middle', 'one-seventh', 'angle-based']

/**
 * @typedef {object} PrayerTimes
 * @property {number} fajr    Decimal hours, local civil time.
 * @property {number} sunrise
 * @property {number} dhuhr
 * @property {number} asr
 * @property {number} maghrib
 * @property {number} isha
 * @property {number} midnight
 */

/**
 * @param {object} input
 * @param {number} input.latitude   Degrees, north positive.
 * @param {number} input.longitude  Degrees, east positive.
 * @param {number} input.utcOffset  The place's UTC offset in hours on this date.
 * @param {{year:number, month:number, day:number}} input.date  Local civil date.
 * @param {string} input.method     Method id from the registry.
 * @param {number} [input.shadowFactor] 1 Shafi, 2 Hanafi. Overrides the method.
 * @param {string} [input.highLatsRule]
 * @param {number} [input.tuneMinutes] Per-prayer correction in minutes.
 * @param {boolean} [input.allowUnconfirmed] Permit a method whose parameters
 *   are solved but not published by the authority. Off by default, so an
 *   unconfirmed method fails loudly rather than shipping a time that
 *   disagrees with the local mosque.
 * @returns {PrayerTimes}
 */
export function computePrayerTimes (input) {
  const {
    latitude,
    longitude,
    utcOffset,
    date,
    method: methodId,
    highLatsRule = 'night-middle',
    tuneMinutes = {},
    allowUnconfirmed = false
  } = input

  const method = methodAtLatitude(getMethod(methodId), input.latitude)

  if (method.fajrAngle == null || (method.ishaAngle == null && method.ishaInterval == null)) {
    throw new Error(
      `Method "${methodId}" has no Fajr/Isha parameters at all. ` +
        'It is incomplete precisely so this fails loudly instead of publishing ' +
        'a time that disagrees with the local mosque.'
    )
  }

  if (method.unconfirmed && !allowUnconfirmed) {
    throw new Error(
      `Method "${methodId}" is solved but not published by its authority. ` +
        'Pass allowUnconfirmed: true to use it, and label the result as solved ' +
        'rather than official wherever it is shown to a user.'
    )
  }

  const jDate = julianDay(date.year, date.month, date.day)
  const shadowFactor = input.shadowFactor ?? method.shadowFactor
  // Kyrgyzstan's Asr carries a constant offset the shadow rule does not produce.
  // Measured at a flat -1.83 minutes in every month of 2026, with a standard
  // deviation of 0.37, so it is a time offset and not an angle error: the Hanafi
  // Asr angle runs from about 20 to 23 degrees across the year, and a wrong angle
  // would vary. Overridable per call so the harness can score it against the
  // authority's own values rather than only asserting it in the registry.
  const asrOffset = (input.asrOffsetMinutes ?? method.asrOffsetMinutes ?? 0) / 60
  // Sunrise and Maghrib are separate altitudes in practice. Treating them as
  // one puts Maghrib a couple of minutes late, which is visible next to a
  // mosque's own board.
  const sunriseAngle = method.sunriseAngle ?? RISE_SET_ANGLE
  const maghribAngle = method.maghribAngle ?? RISE_SET_ANGLE
  // Some authorities publish Maghrib as sunset plus a fixed delay rather than as
  // a distinct sun altitude. Applying it as a delay keeps the real sunset
  // available, which folding it into an angle would destroy.
  const maghribDelay = (method.maghribDelayMinutes ?? 0) / 60

  const fajrAngle = method.fajrAngle
  const ishaInterval = method.ishaInterval ?? null
  const ishaAngle = ishaInterval == null ? method.ishaAngle : null

  // One conversion for every prayer: solar/UTC hours to local civil time, plus
  // the authority's own fixed offset. It has to be a single function because
  // minutesAdded is documented as applying to every prayer, and an earlier
  // version folded it into Dhuhr alone. That left the Kazakh authority's five
  // other fields systematically 4 to 5 minutes out while Dhuhr looked perfect,
  // which is the worst possible shape for a bug: the one field being checked
  // was the one that was right.
  //
  // The offset is still one function, but it now takes the field it is being
  // applied to. A single global offset is only correct for an authority that
  // shifts every prayer by the same amount, and measured against the Kazakh
  // authority that is not the case: the north-south difference between its two
  // conventions is 2.0 minutes on Dhuhr, 2.0 on Asr and 2.3 on Maghrib, and
  // 0.19, -0.31 and 0.43 on Fajr, Sunrise and Isha. Those three are twilight
  // altitudes, not solar-noon offsets, so moving them with the noon shift is
  // simply wrong and it silently degraded sunrise from 0.74 to 1.32 minutes when
  // the bands were first applied.
  //
  // A field absent from minutesAddedByField keeps the method-wide value, so a
  // method that genuinely shifts everything behaves exactly as before.
  const minutesFor = (field) => {
    const byField = method.minutesAddedByField
    if (byField && byField[field] != null) return byField[field]
    return method.minutesAdded ?? 0
  }
  const toLocal = (solarHours, field) =>
    solarHours - longitude / 15 + utcOffset + minutesFor(field) / 60

  // Solar noon, the anchor every other prayer is offset from.
  const noonLocal = toLocal(midDay(jDate), 'dhuhr')

  const raw = {
    fajr: sunAngleTime(jDate, fajrAngle, latitude, -1),
    sunrise: sunAngleTime(jDate, sunriseAngle, latitude, -1),
    maghrib: sunAngleTime(jDate, maghribAngle, latitude, 1),
    asr: asrTime(jDate, latitude, shadowFactor),
    isha: ishaInterval != null ? NaN : sunAngleTime(jDate, ishaAngle, latitude, 1),
  }

  // The night's own boundaries. All of the arithmetic below happens in the SOLAR
  // frame, hours from this date's solar noon, and only the final results are
  // converted to local time.
  //
  // Doing the subtraction in local time instead is wrong whenever a place's
  // timezone is far from its longitude, and that is not exotic: Kashgar runs on
  // Beijing time three hours east of its meridian, Alaska and the Canaries run
  // about an hour out. There, today's sunset and today's sunrise land on
  // different local calendar days, the night wraps, and Fajr and Isha collapse
  // onto the same minute. The solar frame has no such failure.
  const riseSolar = raw.sunrise
  const setSolar = raw.maghrib
  const riseOffset = sunAngleOffset(jDate, sunriseAngle, latitude, -1)
  const setOffset = sunAngleOffset(jDate, sunriseAngle, latitude, 1)
  const nightSolar = nightDuration(jDate, latitude, sunriseAngle)

  // Solar midnight is noon plus twelve, so the anchors below are noon-relative
  // too. They are internal only: the returned sunrise and Maghrib never use them.
  const riseAnchor = Number.isFinite(riseOffset) ? midDay(jDate) + riseOffset : midDay(jDate) - 6
  const setAnchor = Number.isFinite(setOffset) ? midDay(jDate) + setOffset : midDay(jDate) + 6

  const midnightAltitude = sunMidnightAltitude(jDate, latitude)
  // The threshold is a method parameter, and overridable per call so that the
  // calibration harness can score candidate values against real output instead
  // of only checking which side of the switch a day falls on.
  const threshold = input.highLatsThreshold ?? method.highLatsThreshold ?? -Math.max(fajrAngle ?? 0, ishaAngle ?? 0)
  const useFallback = midnightAltitude > threshold

  const fajrFraction = input.highLatsFajrFrac ?? method.highLatsFajrFrac ?? nightFractionFor(highLatsRule, fajrAngle)
  const ishaFraction = input.highLatsIshaFrac ?? method.highLatsIshaFrac ?? nightFractionFor(highLatsRule, ishaAngle)

  const fajr = useFallback || !Number.isFinite(raw.fajr)
    ? toLocal(riseAnchor - fajrFraction * nightSolar, 'fajr')
    : toLocal(raw.fajr, 'fajr')

  const isha = ishaInterval != null
    ? toLocal(raw.maghrib, 'maghrib') + ishaInterval / 60
    : useFallback || !Number.isFinite(raw.isha)
      ? toLocal(setAnchor + ishaFraction * nightSolar, 'isha')
      : toLocal(raw.isha, 'isha')

  // Sunrise is reported only when the sun actually rises. In the polar-day
  // window there is no such moment and NaN is the honest answer; a fabricated
  // noon-minus-six looked like a time and was not one.
  const sunrise = Number.isFinite(raw.sunrise) ? toLocal(raw.sunrise, 'sunrise') : NaN

  // Maghrib normally is the sun at the Maghrib altitude plus any precautionary
  // delay. Where the sun does not set, practice carries the previous sunset
  // forward, which is what the measured Murmansk data showed: a 23:00-ish
  // Maghrib on a day whose sunrise was 02:43. Where the sun neither rises nor
  // sets there is genuinely no Maghrib and the answer stays NaN.
  const maghribFromSunset = Number.isFinite(raw.maghrib) ? toLocal(raw.maghrib, 'maghrib') + maghribDelay : NaN
  const previousSunsetSolar = Number.isFinite(riseOffset) ? midDay(jDate) + riseOffset - nightSolar : NaN
  const maghribPreviousSunset = Number.isFinite(previousSunsetSolar) ? toLocal(previousSunsetSolar, 'maghrib') + maghribDelay : NaN
  const maghrib = Number.isFinite(maghribFromSunset) ? maghribFromSunset : maghribPreviousSunset

  const asr = toLocal(raw.asr, 'asr') + asrOffset
  const dhuhr = noonLocal

  const tune = (v, key) => v + (tuneMinutes[key] ?? 0) / 60

  const result = {
    fajr: fixHour(tune(fajr, 'fajr')),
    sunrise: fixHour(sunrise),
    dhuhr: fixHour(tune(dhuhr, 'dhuhr')),
    asr: fixHour(tune(asr, 'asr')),
    maghrib: fixHour(tune(maghrib, 'maghrib')),
    isha: fixHour(tune(isha, 'isha')),
  }
  // Solar midnight, from the sunset. Where the sun does not set this is NaN, and
  // noon is the only defensible stand-in, so it is labelled as such rather than
  // left to propagate.
  const midnightAnchor = Number.isFinite(raw.maghrib) ? toLocal(raw.maghrib, 'maghrib') : noonLocal
  result.midnight = fixHour(midnightAnchor + (Number.isFinite(nightSolar) ? nightSolar / 2 : 0))

  // The high-latitude path is the hardest thing in this engine to get right and
  // the hardest to debug from outside, because every intermediate it depends on
  // is private. A wrong Fajr six hours from its own sunrise is untraceable
  // without these. Requested explicitly, never on the normal path.
  if (input.debug) {
    result.debug = {
      method: method.id,
      midnightAltitude,
      threshold,
      useFallback,
      nightLength: nightSolar,
      riseSolar,
      setSolar,
      fajrFraction,
      ishaFraction,
      raw: {
        fajr: raw.fajr, sunrise: raw.sunrise, maghrib: raw.maghrib, isha: raw.isha,
        fajrReachable: Number.isFinite(raw.fajr),
        sunriseReachable: Number.isFinite(raw.sunrise),
        maghribReachable: Number.isFinite(raw.maghrib),
        ishaReachable: Number.isFinite(raw.isha),
      },
      fajrUnwrapped: fajr,
      ishaUnwrapped: isha,
      maghribFromPreviousSunset: !Number.isFinite(maghribFromSunset) && Number.isFinite(maghrib),
      nightAnchorIsSubstitute: !Number.isFinite(raw.sunrise) || !Number.isFinite(raw.maghrib),
    }
  }
  // A prayer can legitimately fall on the NEXT civil day: Isha at Murmansk in
  // late summer is placed after local midnight, and the authority prints it on
  // the row for that same nominal day. fixHour folds the two together, so the
  // caller is told how many days over each one is, rather than being left to
  // discover a 24-hour disagreement and read it as a four-minute one.
  // How many civil days past the nominal day each prayer falls.
  //
  // The offset is read off the UNWRAPPED value, which the engine already has, and
  // not by comparing the folded clock time against something. The first version
  // compared against noonLocal and looked for a difference of 23 hours, which
  // can never happen: the folded value is always within 24 of noon, and the
  // unwrapped value that actually rolls over is the one the comparison never saw.
  // The result was 0 on every prayer on every day, across all 3,799 records, while
  // 11 of the Russian ones genuinely have an Isha on the following day. Columns
  // that are always zero are worse than no columns, because the schema asserts
  // the case is handled.
  // The local variables above are still unfolded; fixHour is applied only when
  // building the result object, so these are exactly the values the offset needs.
  const offsetOf = (unwrapped) => (Number.isFinite(unwrapped) ? Math.floor(unwrapped / 24) : 0)
  result.fajrDayOffset = offsetOf(fajr)
  result.sunriseDayOffset = offsetOf(sunrise)
  result.maghribDayOffset = offsetOf(maghrib)
  result.ishaDayOffset = offsetOf(isha)

  return result
}

/**
 * Night length in hours, from sunset to the following sunrise, in the solar
 * frame so that it never depends on the timezone.
 *
 * Three cases, because at high latitude in summer the sun can set on one day and
 * fail to rise the next, which used to fall through to a hardcoded 12 hours and
 * silently move Fajr by six. Murmansk on 21 May is the example: sunset 23:59,
 * next sunrise unreachable, true night 37 minutes, engine reported 12 hours and
 * put Fajr at 18:34, six hours before its own sunrise.
 *
 *   1. sunset and next sunrise both reachable: night is their difference, which
 *      spans the solar day boundary, so it is 24 + t' - t.
 *   2. sunset reachable, next sunrise not: the sun stays up. The afternoon half
 *      is noon to sunset, so the night is 24 - twice that.
 *   3. neither reachable: there is no night, and the answer is NaN. The caller
 *      must not invent one.
 */
function nightDuration (jDate, latitude, sunriseAngle) {
  const setOffset = sunAngleOffset(jDate, sunriseAngle, latitude, 1)
  const nextRiseOffset = sunAngleOffset(jDate + 1, sunriseAngle, latitude, -1)

  if (Number.isFinite(setOffset) && Number.isFinite(nextRiseOffset)) {
    const night = 24 - setOffset + nextRiseOffset
    return night > 0 && night <= 24 ? night : NaN
  }

  if (Number.isFinite(setOffset)) {
    const afternoon = setOffset
    if (!(afternoon > 0) || !(afternoon < 12)) return NaN
    return 24 - 2 * afternoon
  }

  return NaN
}

/**
 * The sun's lowest altitude of the night, in degrees, reached at solar midnight.
 *
 * This is the quantity that decides whether a twilight angle is reachable at
 * all, and it is the trigger the two solved authorities use. It is negative
 * below the horizon.
 */
function sunMidnightAltitude (jDate, latitude) {
  const { declination } = sunPosition(jDate)
  return Math.abs(latitude + declination) - 90
}

/**
 * Which fraction of the night an unreachable prayer should be placed at.
 *
 * The documented angle-based rule divides the night into angle/60 parts. That
 * is a fraction of the night, not an offset from solar noon, and the earlier
 * version applied it as the latter, which put both solved authorities tens of
 * minutes out.
 */
function nightFractionFor (rule, angle) {
  switch (rule) {
    case 'one-seventh':
      return 1 / 7
    case 'night-middle':
      return 0.5
    case 'angle-based':
    default:
      return (angle ?? 0) / 60
  }
}

/** Format decimal hours as HH:MM, rounding to the nearest minute. */
export function formatTime (decimalHours) {
  if (!Number.isFinite(decimalHours)) return '--:--'
  let total = Math.round(decimalHours * 60)
  total = ((total % 1440) + 1440) % 1440
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Minutes from one decimal hour to another, wrapping across midnight. */
export function minutesBetween (from, to) {
  return Math.round((fixHour(to - from)) * 60)
}
