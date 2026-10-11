// Solar position astronomy.
//
// Pray times are derived entirely from where the sun is. Every calculation
// method is a different choice of sun altitude, so the sun is the one thing
// that must be right for every method, locale and latitude. This module holds
// the astronomy and nothing else: no locale, no method, no policy.
//
// Angles are degrees, times are decimal hours, latitude/longitude are degrees
// with north/east positive. Every function is pure.

export const DEG = Math.PI / 180

/** Clamp a value into [0, 24) hours. */
export function fixHour (h) {
  const r = h - 24 * Math.floor(h / 24)
  return r < 0 ? r + 24 : r
}

/** Clamp a value into [0, 360) degrees. */
export function fixAngle (a) {
  const r = a % 360
  return r < 0 ? r + 360 : r
}

/**
 * Julian day number for a calendar date, read in the given timezone offset.
 *
 * The offset matters. A prayer day is a local civil day, so 2026-09-27 in
 * Asia/Almaty (UTC+5) is a different Julian day than 2026-09-27 in UTC, and
 * getting this wrong shifts every time by an hour. Times are therefore carried
 * as decimal hours and converted once, at the end, by the caller.
 */
export function julianDay (year, month, day) {
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  )
}

/**
 * Sun's declination and the equation of time, for a fractional Julian day.
 *
 * `t` is the number of days since the J2000.0 epoch, so callers pass
 * `julianDay(...) + hours / 24`.
 */
export function sunPosition (jDate) {
  const d = jDate - 2451545.0
  const g = fixAngle(357.529 + 0.98560028 * d)
  const q = fixAngle(280.459 + 0.98564736 * d)
  const l = fixAngle(q + 1.915 * sin(g) + 0.02 * sin(2 * g))
  const e = 23.439 - 0.00000036 * d

  const rightAsc = arctan2(cos(e) * sin(l), cos(l)) / 15
  const equation = q / 15 - fixHour(rightAsc)
  const declination = arcsin(sin(e) * sin(l))

  return { declination, equation }
}

/** Local solar noon, in decimal hours, for the day containing `jDate`. */
export function midDay (jDate) {
  const { equation } = sunPosition(jDate)
  return fixHour(12 - equation)
}

/**
 * Hour at which the sun reaches a given altitude.
 *
 * `direction` is -1 for the descending limb (Fajr, Isha) and +1 for the
 * ascending limb (sunrise, Maghrib). The sign is the whole difference between
 * dawn and dusk, so it is required rather than defaulted.
 */
export function sunAngleTime (jDate, angle, latitude, direction) {
  // No extra `direction *` here. sunAngleOffset is already signed by direction,
  // and multiplying again squares the sign, which pins every time to solar noon:
  // Fajr lands in the afternoon and sunrise lands in the evening.
  return fixHour(midDay(jDate) + sunAngleOffset(jDate, angle, latitude, direction))
}

/**
 * Hours from solar noon to the moment the sun reaches `angle`, signed by
 * `direction`. The same quantity `sunAngleTime` computes, but NOT wrapped into
 * [0, 24).
 *
 * Wrapping is the reason this exists. A night length has to subtract one day's
 * sunset from the next day's sunrise, and those two live on different sides of
 * the wrap, so doing it on wrapped clock values silently produces nonsense: a
 * night came out as 35.5 hours, and Fajr and Isha landed on the same minute.
 * Any arithmetic that crosses midnight needs the unwrapped offset.
 *
 * NaN when the altitude is unreachable, as with `sunAngleTime`.
 */
export function sunAngleOffset (jDate, angle, latitude, direction) {
  const { declination } = sunPosition(jDate)
  const numerator = -sin(angle) - sin(declination) * sin(latitude)
  const denominator = cos(declination) * cos(latitude)
  const ratio = numerator / denominator
  if (ratio > 1 || ratio < -1) return NaN
  return direction * (arccos(ratio) / 15)
}

/**
 * Sun altitude that defines the start of the Asr prayer.
 *
 * `shadowFactor` is the traditional shadow multiplier: 1 for Shafi (Maliki and
 * Hanbali agree), 2 for Hanafi. This single number is the entire difference
 * between the two schools and the reason a Hanafi time can be over an hour
 * later, so it is named explicitly everywhere rather than hidden in a config.
 *
 * The `tan(|latitude - declination|)` term is the object's shadow at solar
 * noon, which both schools add to the multiplier. It vanishes at the equator on
 * an equinox, which is what makes that the decisive test of which school a
 * given authority follows: there the rule collapses to arccot(factor), so
 * Hanafi gives 26.57 degrees and Shafi gives exactly 45.
 *
 * Returned as the sun's altitude ABOVE the horizon, not below it. Asr always
 * falls well before sunset, so a positive value here means the sun is still up.
 * Returned as an angle rather than a time so callers can compare altitudes
 * across authorities without converting through a clock.
 */
export function asrAngle (jDate, latitude, shadowFactor) {
  const { declination } = sunPosition(jDate)
  return arctan(1 / (shadowFactor + tan(Math.abs(latitude - declination))))
}

/**
 * Hour of the Asr prayer, from the shadow-length rule.
 *
 * `asrAngle` reports altitude above the horizon while `sunAngleTime` reads a
 * positive angle as degrees BELOW it, so the sign flips here. Getting that
 * backwards puts Asr three and a half hours after sunset.
 */
export function asrTime (jDate, latitude, shadowFactor) {
  return sunAngleTime(jDate, -asrAngle(jDate, latitude, shadowFactor), latitude, 1)
}

function sin (d) { return Math.sin(d * DEG) }
function cos (d) { return Math.cos(d * DEG) }
function tan (d) { return Math.tan(d * DEG) }
function arcsin (x) { return Math.asin(x) / DEG }
function arccos (x) { return Math.acos(x) / DEG }
function arctan (x) { return Math.atan(x) / DEG }
function arctan2 (y, x) { return Math.atan2(y, x) / DEG }
