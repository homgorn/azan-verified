// What does the database actually hold for the residuals view?
//
// The formula in schema.sql maps any difference into (-720, 720], so a
// -2875 minute residual is arithmetically impossible unless the stored view is
// not the one on disk. This reads sqlite_master rather than assuming, because
// CREATE VIEW IF NOT EXISTS silently keeps a stale definition and that is
// exactly the kind of thing that makes a database lie.

import { open, DB_PATH } from './index.mjs'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const db = open()
const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='view' AND name='residuals'").get()
db.close()

const here = dirname(fileURLToPath(import.meta.url))
const onDisk = readFileSync(join(here, 'schema.sql'), 'utf8')
// The whole file, not a slice. Slicing from a fixed CREATE line missed the
// view entirely once the spelling became DROP-then-CREATE, and the tool then
// reported "on disk: no" for a file that did contain the new formula. A checker
// that looks in the wrong place is worse than no checker.
const diskSnippet = onDisk

const inDb = (row?.sql ?? '(view absent)').replace(/\s+/g, ' ')

const normalise = (s) => s.replace(/\s+/g, ' ').trim()
const strip = (s) => normalise(s).replace(/^create view residuals as /i, '').replace(/^create view if not exists residuals as /i, '')

console.log(`db: ${DB_PATH}\n`)
console.log('does the stored view use the -1440*ROUND form?')
console.log('  in db    :', /1440\.0 \* ROUND/.test(row?.sql ?? '') ? 'yes' : 'NO, it is the older CASE form')
console.log('  on disk  :', /1440\.0 \* ROUND/.test(diskSnippet) ? 'yes' : 'no')
console.log('')
console.log('are they the same after whitespace normalisation?')
const a = strip(inDb)
const b = strip(diskSnippet)
if (a === b) {
  console.log('  identical')
} else {
  console.log('  DIFFERENT, which is why a re-run kept the old behaviour')
  // Show the first divergence, which is more useful than dumping both.
  let i = 0
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++
  console.log(`  first divergence at character ${i}`)
  console.log('    in db   :', a.slice(Math.max(0, i - 40), i + 90))
  console.log('    on disk :', b.slice(Math.max(0, i - 40), i + 90))
}

console.log('')
console.log('sanity check of the arithmetic itself, independent of SQLite:')
const circ = (d) => d - 1440 * Math.round(d / 1440)
for (const d of [-1435.7534, 1435.75, -1374, 60, -2814]) {
  console.log(`  ${String(d).padStart(11)} -> ${circ(d).toFixed(3)}`)
}
