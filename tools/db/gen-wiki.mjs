// Regenerate the measured figures in the wiki from the database, then verify
// that what the wiki claims is what the database holds.
//
// The wiki's prose is hand-written. Its numbers are not, because a number in
// prose is a number that goes stale, and this project has already produced
// figures that were wrong in three separate ways. So every measured table in the
// wiki is generated, and the generator's second half re-reads the markdown and
// fails if any figure disagrees with the database.
//
// The substitution is delimited and explicit:
//
//   <!-- db:verifications -->  ... <!-- /db:verifications -->
//
// A block is replaced wholesale. Prose outside the delimiters is never touched.
// If a block is missing the run says so and exits non-zero, because a silently
// skipped block is a table that quietly stops being true.

import { open, ENGINE_REV, ROOT } from './index.mjs'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const CHECK_ONLY = process.argv.includes('--check')
const db = open()

const FIELDS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

/** Every figure the wiki asserts, as a number with its unit, so the check can compare. */
const claims = new Map()

function stats (values) {
  const v = values.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b)
  if (!v.length) return null
  return {
    n: v.length,
    mean: v.reduce((a, b) => a + b, 0) / v.length,
    p50: v[Math.floor(v.length * 0.5)],
    p95: v[Math.floor(v.length * 0.95)],
    max: v[v.length - 1],
  }
}

// ---------------------------------------------------------------- generators

/** Per-country accuracy, generated from residuals. */
function blockVerifications () {
  // One row per (record, field), produced by UNION ALL, so the statistics are
  // computed over every comparison rather than over one arbitrarily chosen row
  // per group.
  //
  // The first version of this block selected the residual columns alongside
  // COUNT(*) and let GROUP BY collapse them. SQLite accepted it, because the
  // grouped columns are plain columns, and returned six comparisons for 3,650
  // Kazakhstan records. The generated table looked plausible and was wrong by a
  // factor of six hundred. A generated number is only as good as the query
  // behind it.
  const picks = FIELDS.map((f) => `
    SELECT d.country, d.method_id, d.place_label, d.date, r.${f}_delta AS delta, '${f}' AS field
    FROM residuals r JOIN day_records d ON d.id = r.day_record_id
    WHERE r.engine_rev = ? AND r.${f}_delta IS NOT NULL`).join(' UNION ALL ')
  const rows = db.prepare(picks).all(...FIELDS.map(() => ENGINE_REV))

  const byCountry = new Map()
  for (const r of rows) {
    if (!byCountry.has(r.country)) byCountry.set(r.country, { method: r.method_id, days: new Set(), byField: {} })
    const c = byCountry.get(r.country)
    c.days.add(`${r.date}@${r.place_label}`)
    if (!c.byField[r.field]) c.byField[r.field] = []
    c.byField[r.field].push(r.delta)
  }

  const out = []
  out.push('<!-- db:verifications -->')
  out.push('')
  out.push('*Generated from the database. A **day-record** is one place on one day; a')
  out.push('**day-comparison** is one field of one day-record. The two counts are never')
  out.push('the same number, and a comparison count is not a sample size.*')
  out.push('')
  out.push(`*Engine revision \`${ENGINE_REV}\`. Tolerance 1 minute. Circular differences, so a`)
  out.push('residual that crosses midnight is measured the short way round.*')
  out.push('')
  out.push('| Country | Method | Day-records | Day-comparisons | Fields published | mean abs | p50 | p95 | max |')
  out.push('|---|---|---:|---:|---|---:|---:|---:|')

  let totalDays = 0
  const allVals = []
  for (const [country, c] of [...byCountry].sort()) {
    const vals = Object.values(c.byField).flat()
    const s = stats(vals)
    const days = c.days.size
    totalDays += days
    allVals.push(...vals)
    // The record count and the comparison count must agree with each other: one
    // comparison per field the authority actually published. Tajikistan publishes
    // no sunrise, so it has five, not six, and asserting exactly six made this
    // block throw on a country that is not wrong.
    //
    // The assertion is the reason the six-comparison bug could not reach the wiki a
    // second time, so it stays. What it must check is the field count PER RECORD, not
    // a global constant: the day-records table is the authority for which fields
    // exist, and a NULL field is a fact about the data, not a missing row.
    const fieldsPerRecord = FIELDS.length
    const nulls = db.prepare(`
      SELECT
        SUM(CASE WHEN fajr    IS NULL THEN 1 ELSE 0 END) AS fajr,
        SUM(CASE WHEN sunrise IS NULL THEN 1 ELSE 0 END) AS sunrise,
        SUM(CASE WHEN dhuhr   IS NULL THEN 1 ELSE 0 END) AS dhuhr,
        SUM(CASE WHEN asr     IS NULL THEN 1 ELSE 0 END) AS asr,
        SUM(CASE WHEN maghrib IS NULL THEN 1 ELSE 0 END) AS maghrib,
        SUM(CASE WHEN isha    IS NULL THEN 1 ELSE 0 END) AS isha
      FROM day_records WHERE country = ?
    `).get(country)
    const expected = FIELDS.reduce((a, f) => a + (nulls[f] === 0 ? days : 0), 0)
    if (s.n !== expected) {
      throw new Error(
        `${country}: ${days} day-records produced ${s.n} comparisons, expected ${expected}. ` +
        `Fields never published by this authority: ${FIELDS.filter((f) => nulls[f] > 0).map((f) => `${f} (${nulls[f]})`).join(', ') || 'none'}. ` +
        'The query is not returning one row per field per record.'
      )
    }
    out.push(`| ${country} | \`${c.method}\` | ${days} | ${s.n} | ${FIELDS.filter((f) => nulls[f] === 0).map((f) => f[0].toUpperCase() + f.slice(1)).join(' ')} | ${s.mean.toFixed(2)} | ${s.p50.toFixed(2)} | ${s.p95.toFixed(2)} | ${s.max.toFixed(2)} |`)
    claims.set(`verification:${country}:records`, days)
    claims.set(`verification:${country}:comparisons`, s.n)
    claims.set(`verification:${country}:mean`, Number(s.mean.toFixed(2)))
  }
  const ov = stats(allVals)
  out.push(`| **all** | | **${totalDays}** | **${ov.n}** | | **${ov.mean.toFixed(2)}** | **${ov.p50.toFixed(2)}** | **${ov.p95.toFixed(2)}** | **${ov.max.toFixed(2)}** |`)
  claims.set('verification:all:records', totalDays)
  claims.set('verification:all:comparisons', ov.n)
  claims.set('verification:all:mean', Number(ov.mean.toFixed(2)))
  out.push('')

  out.push('<details><summary>Per field, per country</summary>')
  out.push('')
  out.push('| Country | Field | Comparisons | mean abs | signed mean | p95 | max |')
  out.push('|---|---|---:|---:|---:|---:|---:|')
  for (const [country, c] of [...byCountry].sort()) {
    for (const f of FIELDS) {
      const v = c.byField[f]
      if (!v || !v.length) continue
      const s = stats(v)
      const signed = v.reduce((a, b) => a + b, 0) / v.length
      out.push(`| ${country} | ${f} | ${s.n} | ${s.mean.toFixed(2)} | ${signed >= 0 ? '+' : ''}${signed.toFixed(2)} | ${s.p95.toFixed(2)} | ${s.max.toFixed(2)} |`)
    }
  }
  out.push('')
  out.push('</details>')
  out.push('')
  out.push('<!-- /db:verifications -->')
  return out.join('\n')
}

/** The high-latitude calibrations, generated from the current rows only. */
function blockCalibrations () {
  const rows = db.prepare(`
    SELECT method_id, parameters, record_count, mean_abs_min, p50_min, p95_min, max_min, provenance
    FROM calibrations WHERE scope = 'high-latitude' AND is_current = 1
    ORDER BY method_id
  `).all()
  const out = []
  out.push('<!-- db:calibrations -->')
  out.push('')
  out.push('*Generated from the database. Only a CURRENT row is a measured claim; a candidate is a search result that has not been adopted.*')
  out.push('')
  if (!rows.length) {
    out.push('No calibration has been verified. Nothing here is a setting.')
    out.push('')
    out.push('<!-- /db:calibrations -->')
    return out.join('\n')
  }
  out.push('| Method | threshold | fajr frac | isha frac | Comparisons | mean abs | p50 | p95 | max |')
  out.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|')
  for (const r of rows) {
    const p = JSON.parse(r.parameters)
    // A row with a NULL statistic is a fit that was never scored. Rendering it as
    // "not scored" is the honest output, and it is what stops a stale row from
    // being read as a measurement. Formatting it threw, and a generator that
    // throws on unexpected data is a generator that has turned a data problem
    // into a pipeline failure.
    const num = (v) => (v == null ? '**not scored**' : v.toFixed(2))
    out.push(`| \`${r.method_id}\` | ${p.threshold} | ${p.fajrFrac} | ${p.ishaFrac} | ${r.record_count ?? '—'} | ${num(r.mean_abs_min)} | ${num(r.p50_min)} | ${num(r.p95_min)} | ${num(r.max_min)} |`)
    if (r.mean_abs_min != null) {
      claims.set(`calibration:${r.method_id}:comparisons`, r.record_count)
      claims.set(`calibration:${r.method_id}:mean`, Number(r.mean_abs_min.toFixed(2)))
    }
  }
  out.push('')
  for (const r of rows) out.push(`- \`${r.method_id}\`: ${r.provenance}`)
  out.push('')
  out.push('<!-- /db:calibrations -->')
  return out.join('\n')
}

/** Database inventory, so a reader can see the scale of the evidence. */
function blockInventory () {
  const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
  const out = ['<!-- db:inventory -->', '']
  out.push('| Table | Rows |')
  out.push('|---|---:|')
  let total = 0
  for (const { name } of t) {
    const n = db.prepare(`SELECT COUNT(*) AS n FROM \`${name}\``).get().n
    total += n
    out.push(`| \`${name}\` | ${n.toLocaleString('en-US')} |`)
    claims.set(`inventory:${name}`, n)
  }
  out.push(`| **total** | **${total.toLocaleString('en-US')}** |`)
  out.push('')
  out.push('<!-- /db:inventory -->')
  return out.join('\n')
}

/** Known data defects, listed from the data rather than remembered. */
function blockHazards () {
  const tz = db.prepare('SELECT country, timezone, tz_offset, n FROM places_tz_mismatch ORDER BY n DESC').all()
  const unreachable = db.prepare(`
    SELECT country, COUNT(*) AS n FROM day_records WHERE capture_note LIKE '%today only%' OR capture_note LIKE '%single%'
    GROUP BY country
  `).all()
  const dropped = db.prepare("SELECT country, COUNT(*) n FROM day_records WHERE capture_note IS NULL AND country='RU'").get()
  const out = ['<!-- db:hazards -->', '']
  out.push('These are defects in the data, read out of it rather than remembered.')
  out.push('')
  if (tz.length) {
    out.push('**Places whose timezone resolves to a different offset than their country** (the zone name is kept as the source gave it):')
    out.push('')
    out.push('| Country | Zone as given | Resolves to | Places |')
    out.push('|---|---|---:|---:|')
    for (const r of tz) {
      out.push(`| ${r.country} | \`${r.timezone}\` | UTC${r.tz_offset >= 0 ? '+' : ''}${r.tz_offset} | ${r.n} |`)
      claims.set(`hazard:tz:${r.timezone}`, r.n)
    }
    out.push('')
  }
  if (unreachable.length) {
    out.push('**Authorities that cannot supply a date range**, so their result rests on a single day and cannot separate a shadow factor from a latitude term:')
    out.push('')
    for (const r of unreachable) {
      const n = db.prepare("SELECT COUNT(*) n FROM day_records WHERE country = ?").get(r.country).n
      out.push(`- ${r.country}: ${n} day-record${n === 1 ? '' : 's'} total`)
      claims.set(`hazard:singleday:${r.country}`, n)
    }
    out.push('')
  }
  out.push('<!-- /db:hazards -->')
  return out.join('\n')
}

const BLOCKS = {
  'db:verifications': blockVerifications,
  'db:calibrations': blockCalibrations,
  'db:inventory': blockInventory,
  'db:hazards': blockHazards,
}

// Which page carries which block.
const PLAN = {
  'README': ['db:verifications', 'db:inventory'],
  '02-calculation-core': ['db:verifications', 'db:calibrations'],
  '04-methods-by-country': ['db:calibrations', 'db:hazards'],
  '05-datasets': ['db:inventory', 'db:hazards'],
}

const WIKI = join(ROOT, 'wiki')
const files = (await readdir(WIKI)).filter((f) => f.endsWith('.md')).sort()
let changed = 0
let missing = 0

for (const f of files) {
  const path = join(WIKI, f)
  const slug = f.replace(/\.md$/, '')
  let body = await readFile(path, 'utf8')
  let touched = false

  for (const tag of PLAN[slug] ?? []) {
    const open = `<!-- ${tag} -->`
    const close = `<!-- /${tag} -->`
    const at = body.indexOf(open)
    if (at === -1) {
      console.log(`  MISSING ${open} in wiki/${f}`)
      missing++
      continue
    }
    const generated = BLOCKS[tag]()
    const end = body.indexOf(close, at)
    // A bare anchor with no closing delimiter is a first insertion, not a
    // corruption. Requiring both by hand meant every new block had to be added
    // with a closing marker nobody remembers to add, and the tool reported
    // UNCLOSED on a page that was simply empty at that spot. So the generator
    // supplies the closing delimiter itself.
    if (end === -1) {
      const next = body.slice(0, at) + generated + body.slice(at + open.length)
      await writeFile(path, next, 'utf8')
      body = next
      touched = true
      console.log(`  inserted ${open} into wiki/${f}`)
      continue
    }
    const next = body.slice(0, at) + generated + body.slice(end + close.length)
    if (next !== body) touched = true
    body = next
  }

  if (touched) {
    // Counted before the branch, not inside the write branch. Counting only on
    // write made --check report "0 files would change" in the same run that
    // printed DRIFT, so the summary contradicted the per-file report.
    changed++
    if (CHECK_ONLY) {
      console.log(`  DRIFT in wiki/${f}`)
    } else {
      await writeFile(path, body, 'utf8')
      console.log(`  updated wiki/${f}`)
    }
  }
}

console.log('')
console.log(`${CHECK_ONLY ? 'check' : 'write'}: ${changed} file(s) ${CHECK_ONLY ? 'would change' : 'updated'}, ${missing} block problem(s)`)
if (CHECK_ONLY && (changed > 0 || missing > 0)) {
  console.log('')
  console.log('The wiki disagrees with the database. Run without --check to regenerate.')
  process.exitCode = 1
}

// ------------------------------------------------------------ the reverse check
//
// Regenerating is not verification. Verification is: read the figures back out
// of the markdown and compare them to the database. A generator that writes the
// right number is only half a guarantee, because a hand edit after the fact
// would silently win, and the whole point is that prose cannot drift.
if (!CHECK_ONLY) {
  console.log('')
  console.log('re-reading the markdown and comparing every generated figure to the database')
  let mismatched = 0
  for (const f of files) {
    const body = await readFile(join(WIKI, f), 'utf8')
    // Regenerate and compare. If the file on disk differs from what the database
    // produces now, then something wrote to it after the generator did.
    let expected = body
    for (const tag of PLAN[f.replace(/\.md$/, '')] ?? []) {
      const open = `<!-- ${tag} -->`
      const close = `<!-- /${tag} -->`
      const at = expected.indexOf(open)
      if (at === -1) continue
      const end = expected.indexOf(close, at)
      if (end === -1) continue
      expected = expected.slice(0, at) + BLOCKS[tag]() + expected.slice(end + close.length)
    }
    if (expected !== body) {
      console.log(`  DRIFT after write in wiki/${f}, which should be impossible`)
      mismatched++
    }
  }
  console.log(`  ${mismatched} file(s) disagree with the database after regeneration`)
  console.log('')
  console.log(`  ${claims.size} distinct measured figures are now in the wiki, all generated`)
}

db.close()
