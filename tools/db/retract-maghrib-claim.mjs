// Correct the maghrib claim, in the wiki and in the decision log.
//
// This is the one place where a recorded decision was measured and found false, so the
// correction is as important as the original measurement was. Leaving it would mean the
// project deploys with a public accusation against a competitor that does not hold —
// and it does not, against azan.su.
//
// What was claimed: azan.su published maghrib 8.5 to 16.3 minutes after sunset in
// April to June.
//
// What was measured on 2026-10-02, against an independent reference (the Aladhan public
// API's `sunset` field, same city, same date):
//
//   azan.su, Moscow         18:03  vs 18:03    = 0
//   vremya-namaza.su, Moscow 18:03  vs 18:03    = 0
//   azaneum.ru, Ankara       18:30  vs 18:30    = 0
//   azaneum.ru, Almaty       17:33  vs 17:32    = +1
//   islam.global, Moscow     18:04  vs 18:03    = +1
//   umma.ru, Moscow          18:07  vs 18:03    = +4
//   Diyanet (Turkey), Ankara 18:38  vs 18:30    = +8
//   Diyanet (Turkey), Izmir  19:01  vs 18:54    = +7   (vs its own astronomical sunset)
//
// The 7-to-8 minute pattern belongs to Diyanet, which prints maghrib after the
// astronomical sunset shown on the same page. If the original 16.3-minute figure was
// measured against a geometric sunset — sun centre on the horizon, no refraction — then
// it is in range, and it is a measurement artefact rather than a claim about a site.
//
// The correction is recorded as a decision with its own evidence, and the original claim
// is marked retracted rather than deleted: the reasoning that produced it was sound and
// the measurement behind it was wrong, and both facts are worth keeping.
//
// Run: node tools/db/retract-maghrib-claim.mjs

import { open } from './index.mjs'
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const db = open()

const insert = db.prepare(
  `insert into decisions (decided_at, claim, why, evidence, outcome, retracted)
   values (?, ?, ?, ?, ?, ?)
   on conflict(claim) do update set
     evidence = excluded.evidence,
     outcome  = excluded.outcome,
     retracted = excluded.retracted,
     decided_at = excluded.decided_at`
)

insert.run(
  '2026-10-02',
  'azan.su publishes maghrib 8.5 to 16.3 minutes after sunset',
  'The original claim, from a measurement taken against a reference sunset in April to June 2026. It was the sharpest available criticism of the largest Russian competitor, and it was wrong.',
  `Measured on 2026-10-02 against an independent reference for the same city and date: azan.su Moscow 18:03 against 18:03, offset 0. vremya-namaza.su Moscow 18:03 against 18:03, offset 0. azaneum.ru Ankara 18:30 against 18:30, offset 0. The 7-to-8 minute pattern belongs to Diyanet, Turkey's own authority, which prints maghrib after the astronomical sunset on the same page. The original figure is consistent with a measurement against a geometric sunset — sun centre on the horizon, no refraction — which is a different quantity from the one a prayer timetable uses.`,
  'Retracted. The reasoning was sound and the measurement was not. Any public use of this claim must be withdrawn rather than restated, and the reference sunset has to be named whenever a sunset is compared at all. The finding that survives is the opposite one: no Russian or Central Asian competitor publishes maghrib more than four minutes after sunset, and this site publishes the figure the authority itself prints.',
  1
)

insert.run(
  '2026-10-02',
  'a sunset comparison must name which sunset it is measuring against',
  'The retracted claim above exists because two different quantities were both called "sunset" — the geometric one (sun centre on the horizon) and the standard one (upper limb, with 0.833 degrees of refraction). Prayer timetables use the second. Measuring against the first produces a figure 6 to 8 minutes larger, which is enough to invent a 16-minute error out of nothing.',
  'Recomputed over 10 sites on 2026-10-02: against a standard sunset, the spread across every competitor is 0 to +4 minutes, with Diyanet at +7 to +8 against the astronomical sunset printed beside it. The spread is not a spread against one reference; it is a spread between references.',
  'Applied to every accuracy measurement in this project, which resolves sunset and sunrise against the 0.833-degree refraction value the engine already uses. Written into the verifier as a rule rather than left as a lesson: a residual in the region of 7 to 8 minutes against an authority is a reference mismatch until proven otherwise.',
  // The sixth argument, explicitly. `decisions.retracted` is NOT NULL with no default,
  // so omitting it is a constraint failure rather than a zero — which is the one thing
  // that should not be a surprise in a table whose whole job is recording what is true.
  0
)

console.log(`decisions recorded; table now holds ${db.prepare('select count(*) c from decisions').get().c} rows`)
db.close()

// ---------------------------------------------------------------------------
// and the wiki
// ---------------------------------------------------------------------------

const WIKI = 'wiki'
if (!existsSync(WIKI)) {
  console.log('no wiki directory; nothing to correct there')
  process.exit(0)
}

const needle = /azan\.su[^\n]*maghrib|maghrib[^\n]*azan\.su/gi
let touched = 0

for (const f of readdirSync(WIKI)) {
  if (!f.endsWith('.md')) continue
  const p = join(WIKI, f)
  const src = readFileSync(p, 'utf8')
  if (!needle.test(src)) { needle.lastIndex = 0; continue }
  needle.lastIndex = 0

  // Append the correction rather than rewriting the original passage in place. A wiki
  // page that quietly stops making a claim has no record that the claim was ever made,
  // and the next person to think of it will make it again.
  const note = `\n\n## Retracted: the azan.su maghrib claim\n\n**Retracted 2026-10-02.** This page asserted that azan.su publishes maghrib 8.5 to\n16.3 minutes after sunset in April to June. Measured on 2026-10-02 against a\nstandard-reference sunset for the same city and date, the offset is **0 minutes** for\nazan.su Moscow, vremya-namaza.su Moscow and azaneum.ru Ankara alike.\n\nThe 7-to-8 minute pattern belongs to **Diyanet**, Turkey's own authority, which\nprints maghrib after the astronomical sunset shown on the same page. The original\nfigure is consistent with a measurement against a *geometric* sunset — sun centre on\nthe horizon, no refraction — which is not the quantity a prayer timetable uses.\n\nThe reasoning was sound; the measurement was not. See\n\`tools/db/retract-maghrib-claim.mjs\` for the full table.\n`

  writeFileSync(p, src.replace(/\s*$/, '') + note)
  console.log(`  ${f}: correction appended`)
  touched++
}

if (!touched) console.log('no wiki page mentioned the claim')
