// Timezone handling for prayer calculations.
//
// A prayer day is a local civil day, so the UTC offset in force on that date at
// that place is part of the input, not a detail of formatting. It is also the
// one thing that silently breaks a correct solar engine: a city that changes
// offset, or a country that abolished or introduced one, needs the offset
// resolved per date rather than read once from a fixed table.
//
// `Intl` is the source of truth here. It ships the IANA database with Node and
// the browser, so there is no bundled table to go stale.

/**
 * UTC offset in hours for an IANA zone on a given local calendar date.
 *
 * Resolution is a minute, not an hour. Fractional zones such as
 * Asia/Kolkata (+5:30) and Asia/Kathmandu (+5:45) are real, and treating them
 * as whole hours shifts every prayer by up to 45 minutes.
 *
 * @param {string} timeZone IANA identifier, e.g. "Asia/Almaty".
 * @param {{year:number, month:number, day:number}} date Local calendar date.
 * @returns {number} Offset in hours, e.g. 5 or 5.5 or 5.75.
 */
export function utcOffsetHours (timeZone, date) {
  const probe = new Date(Date.UTC(date.year, date.month - 1, date.day, 12, 0, 0))
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts = Object.fromEntries(fmt.formatToParts(probe).map((p) => [p.type, p.value]))
  const asUTC = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second)
  )
  return (asUTC - probe.getTime()) / 3600000
}

/** The IANA zone a coordinate falls in, from the tz-lookup shape of data. */
export function offsetForLocation (timeZone, date) {
  return utcOffsetHours(timeZone, date)
}
