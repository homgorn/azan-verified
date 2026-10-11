// Build and verify the whole research database from nothing, in order.
//
// The point of this file is that every step is a real command that can be re-run
// by someone else, in this order, and the result is a database whose contents
// can be checked. It exists because a database that only its author can
// reproduce is a private notebook with a schema.
//
// One deliberate ordering constraint: the offline build runs first and the
// network collection second, so a failed fetch never leaves a half-populated
// registry. And the day-records are only fetched if they are not already there,
// so a re-run does not re-hit the Kazakh API or the Wayback archive.
//
// Do not run this in the background while editing anything it reads. A pipeline
// that shares files with the process changing them will recreate the database
// from a schema that is mid-edit, which reads exactly like a fix that does not
// work, and cost three separate correct fixes an afternoon.
//
// A control runs at the end. The verification is only meaningful if it can fail,
// so the last step re-scores the records with a deliberately wrong method and
// asserts that the residuals get worse. A verification harness that cannot fail
// is a comment.

import { spawnSync } from 'node:child_process'
import { open, ENGINE_REV } from './index.mjs'
import { computePrayerTimes } from '../../src/core/prayer-times.mjs'

const STEPS = [
  ['bring the schema up to date with schema.sql', 'tools/db/migrate.mjs', []],
  ['build the registry, sources, decisions and places from disk', 'tools/db/build.mjs', []],
  ['import competitors, calibrations and the wiki', 'tools/db/import-docs.mjs', []],
  ['record this session\'s decisions, idempotent on the claim text', 'tools/db/record-decisions.mjs', []],
  ['export decisions.tsv from the table', 'tools/db/export-decisions.mjs', []],
  ['identify which month each cached Russian capture actually serves', 'tools/db/date-ru-captures.mjs', []],
  ['collect the authorities\' published times', 'tools/db/import-days.mjs', []],
  ['re-score the engine against every stored record', 'tools/db/verify.mjs', []],
  ['confirm the day-boundary offsets are right', 'tools/db/check-dayoffset.mjs', []],
  ['confirm the Asr override reaches the engine', 'tools/db/check-asr-offset.mjs', []],
  ['confirm the Tajik window model round-trips', 'tools/db/check-tj-windows.mjs', []],
  ['confirm the engine fingerprint detects a change to the engine', 'tools/db/control-fingerprint.mjs', []],
  ['fit the Asr rule for each authority', 'tools/db/fit-asr.mjs', []],
  ['fit the high-latitude rule against the stored records', 'tools/db/fit-highlat.mjs', []],
  ['regenerate the wiki from the database', 'tools/db/gen-wiki.mjs', []],
  ['confirm the wiki agrees with the database', 'tools/db/gen-wiki.mjs', ['--check']],
  ['confirm every wiki link resolves and every page is reachable', 'tools/db/check-links.mjs', []],
  ['confirm no wiki file is encoding-damaged', 'tools/db/fix-mojibake.mjs', []],
  ['print what the database holds, including what is missing', 'tools/db/summary.mjs', []],
]

let failed = 0
for (const [label, script, args] of STEPS) {
  console.log('')
  console.log('#'.repeat(78))
  console.log(`# ${label}`)
  console.log('#'.repeat(78))
  const r = spawnSync(process.execPath, ['--no-warnings=ExperimentalWarning', script, ...args], {
    stdio: 'inherit',
    cwd: process.cwd(),
  })
  if (r.status !== 0) {
    console.log('')
    console.log(`FAILED: ${script} exited ${r.status}`)
    failed++
    break
  }
}

if (failed) process.exit(1)

// ------------------------------------------------------------------- control
console.log('')
console.log('#'.repeat(78))
console.log('# CONTROL: the verification has to be able to fail')
console.log('#'.repeat(78))

const db = open()
const records = db.prepare(`
  SELECT * FROM day_records
  WHERE method_id = 'kazakhstan' AND fajr IS NOT NULL AND isha IS NOT NULL
  ORDER BY date LIMIT 400
`).all()

const circ = (d) => d * 60 - 1440 * Math.round(d * 60 / 1440)
const score = (methodId) => {
  const v = []
  for (const r of records) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: methodId, allowUnconfirmed: true,
    })
    if (Number.isFinite(t.fajr) && r.fajr != null) v.push(Math.abs(circ(t.fajr - r.fajr)))
    if (Number.isFinite(t.isha) && r.isha != null) v.push(Math.abs(circ(t.isha - r.isha)))
  }
  if (!v.length) return null
  return v.reduce((a, b) => a + b, 0) / v.length
}

const good = score('kazakhstan')
// `mwl` is not an arbitrary wrong answer. It is the global default that most
// prayer-time sites ship, and the one this wiki argues is wrong for Kazakhstan,
// so if the metric cannot tell the two apart, the metric is not measuring what
// the whole project turns on.
const bad = score('mwl')
console.log(`  the fitted method, kazakhstan: mean abs ${good.toFixed(2)} min`)
console.log(`  the global default, mwl (18/17): mean abs ${bad.toFixed(2)} min`)
if (good == null || bad == null) {
  console.log('  FAILED: one of the two produced no answer, so the comparison is void')
  process.exit(1)
}
if (bad <= good) {
  console.log('  FAILED: the wrong method scored no worse, so this metric measures nothing')
  process.exit(1)
}
console.log(`  the wrong method is ${(bad - good).toFixed(2)} min worse per comparison, so the metric discriminates`)
console.log('')
console.log('The verification is not merely passing; it is capable of failing.')

// The control also has to survive the same code path as the real check, so the
// residuals view is re-queried rather than only the ad-hoc loop above.
const fromView = db.prepare(`
  SELECT AVG(ABS(fajr_delta)) AS mean_fajr FROM residuals r
  JOIN day_records d ON d.id = r.day_record_id
  WHERE r.engine_rev = ? AND d.method_id = 'kazakhstan' AND r.fajr_delta IS NOT NULL
`).get(ENGINE_REV)
console.log('')
console.log(`  and through the residuals view, the same data gives mean abs Fajr ${fromView.mean_fajr.toFixed(2)} min`)
console.log('')
console.log('='.repeat(78))
console.log('DATABASE BUILT AND VERIFIED')
console.log('='.repeat(78))
db.close()
