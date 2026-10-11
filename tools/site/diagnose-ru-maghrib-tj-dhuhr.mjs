// Two defects, two different causes, and both are in the method registry rather
// than in the engine.
//
// RU MAGHRIB: the residual is a flat -4.66 minutes with a spread of 1.3, so a
// single parameter explains it. The method row carries maghribAngle = 0.62,
// which is a depth in degrees below the horizon and is almost certainly a
// transcription of "0" or of a minute count. Russian practice is sunset plus a
// few minutes, so the fix is a delay, not an angle. This solves for both
// candidates and reports which reproduces the published values.
//
// TAJIKISTAN DHUHR: the published column is a constant 12:40 on every day of
// September, while the engine returns true solar noon, which moves. The residual
// therefore grows by about -0.32 minutes a day and no constant can remove it.
// That is not a numerical defect: the authority does not publish a solar Dhuhr.
// Which means the Tajik model, which already treats every prayer as a window,
// has to treat Dhuhr as a window too, and a window is what the site should show.
//
// Run: node tools/site/diagnose-ru-maghrib-tj-dhuhr.mjs

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computePrayerTimes, formatTime } from '../../src/core/prayer-times.mjs'
import { getMethod } from '../../src/core/methods.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(here, '..', '..', 'data', 'research.db'), { readOnly: true })

const rows = (sql, ...p) => db.prepare(sql).all(...p)
const one = (sql, ...p) => db.prepare(sql).get(...p)

// ---------------------------------------------------------------------------
// RU MAGHRIB
// ---------------------------------------------------------------------------

console.log('='.repeat(96))
console.log('RU MAGHRIB — is the authority publishing sunset plus a delay?')
console.log('='.repeat(96))

const ru = rows(
  `select d.date, d.lat, d.lng, d.utc_offset, d.place_label, d.maghrib as published, d.sunset as sunset
     from day_records d where d.country = 'RU' and d.method_id = 'rf' order by d.date`
)
console.log(`records: ${ru.length}, places: ${[...new Set(ru.map((r) => r.place_label))].join(', ')}`)
console.log('')
console.log('what the authority itself published, side by side:')
console.log('  date        place              published   sunset     published-sunset')
for (const r of ru.slice(0, 8)) {
  const d = r.sunset != null ? (r.published - r.sunset) * 60 : NaN
  console.log(`  ${r.date}  ${String(r.place_label).padEnd(18)} ${formatTime(r.published)}   ${formatTime(r.sunset)}   ${Number.isFinite(d) ? d.toFixed(1).padStart(6) : '     -'} min`)
}
const deltas = ru.filter((r) => r.sunset != null).map((r) => (r.published - r.sunset) * 60)
if (deltas.length) {
  const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length
  const sd = Math.sqrt(deltas.reduce((a, b) => a + (b - mean) ** 2, 0) / deltas.length)
  console.log('')
  console.log(`published minus the authority's OWN sunset column: mean ${mean.toFixed(3)} min, sd ${sd.toFixed(3)}, min ${Math.min(...deltas).toFixed(2)}, max ${Math.max(...deltas).toFixed(2)}`)
  console.log('=> if this is tight, the authority publishes "sunset + delay" and the delay is the missing parameter.')
}

console.log('')
console.log('solve: which maghrib parameter reproduces the published column best?')
const candidates = [
  { label: 'current: maghribAngle 0.62 (suspect)', opts: {} },
  { label: 'angle 0 = plain sunset', opts: { maghribAngle: 0 } },
  { label: 'angle 0 + delay 2', opts: { maghribAngle: 0, maghribDelayMinutes: 2 } },
  { label: 'angle 0 + delay 3', opts: { maghribAngle: 0, maghribDelayMinutes: 3 } },
  { label: 'angle 0 + delay 4', opts: { maghribAngle: 0, maghribDelayMinutes: 4 } },
  { label: 'angle 0 + delay 4.66 (fitted)', opts: { maghribAngle: 0, maghribDelayMinutes: 4.66 } },
  { label: 'angle 0 + delay 5', opts: { maghribAngle: 0, maghribDelayMinutes: 5 } },
  { label: 'angle 0.833 = sunset + 5min as an angle', opts: { maghribAngle: 0.833 } },
  { label: 'angle 0.5', opts: { maghribAngle: 0.5 } }
]
console.log('  candidate                                mean_abs   p95_abs   max_abs')
for (const c of candidates) {
  const errs = []
  for (const r of ru) {
    const [y, m, d] = r.date.split('-').map(Number)
    const t = computePrayerTimes({
      latitude: r.lat, longitude: r.lng, utcOffset: r.utc_offset,
      date: { year: y, month: m, day: d }, method: 'rf', allowUnconfirmed: true, ...c.opts
    })
    if (!Number.isFinite(t.maghrib) || r.published == null) continue
    errs.push(Math.abs(t.maghrib - r.published) * 60)
  }
  if (!errs.length) continue
  errs.sort((a, b) => a - b)
  const mean = errs.reduce((a, b) => a + b, 0) / errs.length
  console.log(`  ${c.label.padEnd(38)}${mean.toFixed(3).padStart(9)}${errs[Math.floor(errs.length * 0.95)].toFixed(3).padStart(9)}${errs[errs.length - 1].toFixed(3).padStart(9)}`)
}

// ---------------------------------------------------------------------------
// TAJIKISTAN DHUHR
// ---------------------------------------------------------------------------

console.log('')
console.log('='.repeat(96))
console.log('TAJIKISTAN DHUHR — is the authority publishing a constant?')
console.log('='.repeat(96))

const tj = rows(
  `select d.date, d.lat, d.lng, d.utc_offset, d.place_label,
          d.fajr, d.dhuhr, d.asr, d.maghrib, d.isha,
          d.fajr_end, d.dhuhr_end, d.asr_end, d.maghrib_end, d.isha_end,
          o.fajr as e_fajr, o.dhuhr as e_dhuhr, o.asr as e_asr, o.maghrib as e_maghrib, o.isha as e_isha,
          o.fajr_end as ee_fajr, o.dhuhr_end as ee_dhuhr, o.asr_end as ee_asr, o.maghrib_end as ee_maghrib, o.isha_end as ee_isha
     from day_records d join engine_output o on o.day_record_id = d.id
    where d.country = 'TJ' and d.method_id = 'tajikistan' order by d.date`
)
console.log(`records: ${tj.length}, place: ${[...new Set(tj.map((r) => r.place_label))].join(', ')}`)
console.log('')
console.log('  date        fajr   fajr_end   dhuhr  dhuhr_end   asr  asr_end  maghrib  maghrib_end   isha  isha_end')
for (const r of tj.slice(0, 10)) {
  console.log(
    `  ${r.date}  ${formatTime(r.fajr)}  ${formatTime(r.fajr_end)}  ${formatTime(r.dhuhr)}  ${formatTime(r.dhuhr_end)}  ` +
    `${formatTime(r.asr)}  ${formatTime(r.asr_end)}  ${formatTime(r.maghrib)}  ${formatTime(r.maghrib_end)}  ${formatTime(r.isha)}  ${formatTime(r.isha_end)}`
  )
}

const constCols = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
console.log('')
console.log('which published columns are constant across the whole month?')
for (const c of constCols) {
  const vals = [...new Set(tj.map((r) => r[c]).filter((v) => v != null))]
  const endVals = [...new Set(tj.map((r) => r[`${c}_end`]).filter((v) => v != null))]
  console.log(
    `  ${c.padEnd(8)} start: ${vals.length === 1 ? `CONSTANT ${formatTime(vals[0])}` : `${vals.length} distinct values`}` +
    `   end: ${endVals.length === 1 ? `CONSTANT ${formatTime(endVals[0])}` : `${endVals.length} distinct values`}`
  )
}

console.log('')
console.log('engine against the window: does the engine point estimate fall inside the published window?')
for (const c of constCols) {
  const inWin = tj.filter((r) => r[`${c}_end`] != null && Number.isFinite(r[`e_${c}`]) && r[`e_${c}`] >= r[c] - 1e-9 && r[`e_${c}`] <= r[`${c}_end`] + 1e-9).length
  console.log(`  ${c.padEnd(8)} engine start inside the published window: ${inWin}/${tj.length}`)
}

console.log('')
console.log('engine against the window END, per day (the first ten):')
console.log('  date        asr    asr_end   engine   in window   |  maghrib  maghrib_end  engine  in window')
for (const r of tj.slice(0, 10)) {
  const asrIn = Number.isFinite(r.e_asr) && r.asr_end != null ? r.e_asr >= r.asr - 1e-9 && r.e_asr <= r.asr_end + 1e-9 : null
  const magIn = Number.isFinite(r.e_maghrib) && r.maghrib_end != null ? r.e_maghrib >= r.maghrib - 1e-9 && r.e_maghrib <= r.maghrib_end + 1e-9 : null
  console.log(
    `  ${r.date}  ${formatTime(r.asr)}  ${formatTime(r.asr_end)}  ${formatTime(r.e_asr)}   ${asrIn ? 'yes' : 'no '}` +
    `      |  ${formatTime(r.maghrib)}  ${formatTime(r.maghrib_end)}  ${formatTime(r.e_maghrib)}   ${magIn ? 'yes' : 'no '}`
  )
}

console.log('')
console.log('conclusion inputs:')
const dhuhrVals = [...new Set(tj.map((r) => r.dhuhr).filter((v) => v != null))]
console.log(`  Dhuhr published values: ${dhuhrVals.map((v) => formatTime(v)).join(', ')}  (${dhuhrVals.length} distinct over ${tj.length} days)`)
console.log('  If one value, the authority publishes a fixed Dhuhr and the site must show that value,')
console.log('  labelled as published, rather than computing a solar noon that will not match any mosque.')

db.close()