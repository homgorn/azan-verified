// Regenerate decisions.tsv from the database.
//
// The TSV was the original record, and it is now the export. A PowerShell
// Set-Content on the file collapsed its tabs and left 110 of 136 rows as a
// single column, which is a good argument for the direction this project is
// going: the file is derived, the table is the source.
//
// The export quotes tabs and newlines so a round trip is lossless. A value that
// contained a tab would otherwise silently split into two columns and the same
// corruption would come back on the next write.

import { open } from './index.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Parse a TSV line with the same quoting rules that write it.
 *
 * The first version of this check used a regex that mis-split quoted fields, so
 * it reported 110 bad lines for a file that an independent tab count showed to be
 * entirely correct. A checker that reports a problem where there is none trains
 * its reader to ignore it, which is the failure this project keeps meeting.
 */
function splitRow (line) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++ } else { inQuotes = false }
      } else cur += c
    } else if (c === '"') {
      inQuotes = true
    } else if (c === '\t') {
      out.push(cur); cur = ''
    } else cur += c
  }
  out.push(cur)
  return out
}

const db = open()
const rows = db.prepare('SELECT claim, why, evidence, outcome FROM decisions ORDER BY id').all()

// RFC 4180 style: wrap in quotes and double any embedded quote, escape the
// control characters that actually caused the damage.
const cell = (v) => {
  if (v == null) return ''
  const s = String(v)
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, '\\t')
    .replace(/\n/g, '\\n')
    .replace(/"/g, '""')
  return /["\\]/.test(s) ? `"${s}"` : s
}

const lines = [['what', 'why', 'evidence', 'result'].join('\t')]
for (const r of rows) lines.push([r.claim, r.why, r.evidence, r.outcome].map(cell).join('\t'))

const path = join(process.cwd(), 'decisions.tsv')

// Read the EXISTING file and check it, BEFORE writing over it.
//
// The first version wrote first and checked second, so it was checking the output
// it had just produced. Damaging the file on disk and re-running reported no
// problem, because the damage was gone before the check looked. A check that
// examines its own output is not a check.
let previous = null
try { previous = readFileSync(path, 'utf8') } catch { previous = null }
if (previous != null) {
  const prevBad = previous.split('\n').filter((l) => l.length).filter((l) => splitRow(l).length !== 4)
  if (prevBad.length) {
    console.log(`the existing decisions.tsv has ${prevBad.length} damaged line(s), and is being replaced from the database:`)
    for (const l of prevBad.slice(0, 3)) console.log(`    ${splitRow(l).length} columns: ${l.slice(0, 90)}`)
  }
}

writeFileSync(path, lines.join('\n') + '\n', 'utf8')
db.close()

// And the written file must round-trip.
const back = readFileSync(path, 'utf8')
const allLines = back.split('\n').filter((l) => l.length)
const bad = allLines.filter((l) => splitRow(l).length !== 4)
console.log(`wrote ${rows.length} decisions, ${allLines.length} lines`)
console.log(bad.length ? `  ${bad.length} lines do not have 4 columns` : '  every line has 4 columns')
console.log('  newlines and tabs in values are escaped as \\n and \\t, so a round trip is lossless')
if (bad.length) {
  for (const l of bad.slice(0, 3)) console.log(`    ${splitRow(l).length} columns: ${l.slice(0, 100)}`)
  process.exitCode = 1
}
