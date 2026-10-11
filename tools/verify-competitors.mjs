// Validates data/competitors-ca.json against the agreed schema and checks the
// encoding, so a defect in the fixture is caught here rather than by whatever
// consumes it.
//
// Run: node tools/verify-competitors.mjs

import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const P = join(ROOT, 'data', 'competitors-ca.json')
const buf = await readFile(P)

let fail = 0
const bad = (m) => { console.log('  FAIL ' + m); fail++ }
const ok = (m) => console.log('  ok   ' + m)

// Encoding: UTF-8, no BOM, and the Cyrillic/Arabic must round-trip.
ok(`bytes ${buf.length}`)
if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) { bad('file starts with a UTF-8 BOM') } else { ok('no BOM') }
if (buf.includes(Buffer.from([0xef, 0xbf, 0xbd]))) { bad('contains U+FFFD replacement chars') } else { ok('no U+FFFD') }
const txt = buf.toString('utf8')
if (Buffer.from(txt, 'utf8').compare(buf) !== 0) { bad('text does not round-trip through UTF-8') } else { ok('UTF-8 round-trips') }
// Mojibake sentinels for Cyrillic decoded as Latin-1/Cp1252.
const mojibake = /(Ð[\u0080-\u00bf]|\u00c2[\u0080-\u00bf]{2})/
if (mojibake.test(txt)) { bad('possible mojibake: ' + mojibake.exec(txt)[0]) } else { ok('no Cyrillic mojibake') }
for (const [label, re] of [['Cyrillic', /[\u0400-\u04ff]/], ['Arabic', /[\u0600-\u06ff]/]]) {
  if (re.test(txt)) { ok(`${label} script present and intact`) } else { bad(`no ${label} script survived`) }
}

let d
try { d = JSON.parse(txt); ok('parses as JSON') } catch (e) { bad('JSON parse: ' + e.message); process.exit(1) }

if (typeof d.retrievedAt === 'string' && d.retrievedAt) { ok('retrievedAt present') } else { bad('retrievedAt missing') }
if (Array.isArray(d.sites)) { ok(`sites is an array (${d.sites.length})`) } else { bad('sites is not an array') }

// The deliverable schema is fixed at the top level too: an invented key is
// something downstream code could branch on.
const topExtra = Object.keys(d).filter((k) => k !== 'retrievedAt' && k !== 'sites')
if (topExtra.length) { bad('unexpected top-level keys: ' + topExtra.join(',')) } else { ok('top level is exactly retrievedAt + sites') }

// Booleans that must be real booleans or null, never truthy strings.
const tri = new Set(['showsIqamah', 'showsHijri', 'hasMonthArchive', 'hasYearArchive', 'hasArabicScript', 'readable'])
const str = new Set(['url', 'defaultMethod', 'asrRule', 'hijriCalendar'])
const arr = new Set(['languages', 'extraTimeMarkers', 'jsonLdTypes', 'adTech'])
const num = new Set(['httpStatus', 'cityCount'])

d.sites.forEach((s, i) => {
  const at = `sites[${i}] ${s.url}`
  if (s.readable === true) ok(at + ' readable')
  str.forEach((k) => { if (!(k in s)) bad(at + ` missing ${k}`) })
  arr.forEach((k) => { if (!Array.isArray(s[k])) bad(at + ` ${k} is not an array`) })
  tri.forEach((k) => { const v = s[k]; if (typeof v !== 'boolean' && v !== null) bad(at + ` ${k} must be boolean|null, got ${JSON.stringify(v)}`) })
  num.forEach((k) => { const v = s[k]; if (v !== null && !Number.isFinite(v)) bad(at + ` ${k} must be number|null, got ${JSON.stringify(v)}`) })
  if (typeof s.notes !== 'string' || s.notes.length < 40) bad(at + ' notes missing or too short')
  if (s.readable === true) {
    if (s.httpStatus !== 200 && !/403|challenge/i.test(s.notes)) bad(at + ` readable but status ${s.httpStatus} and notes do not explain it`)
    // A readable record must not leave the headline fields blank.
    if (s.cityCount === null && !/count|not counted|left null/i.test(s.notes)) bad(at + ' cityCount null without saying why')
  }
  const unknown = Object.keys(s).filter((k) => !['url', 'httpStatus', 'readable', 'languages', 'cityCount', 'defaultMethod', 'asrRule', 'showsIqamah', 'showsHijri', 'hijriCalendar', 'hasMonthArchive', 'hasYearArchive', 'extraTimeMarkers', 'hasArabicScript', 'jsonLdTypes', 'adTech', 'notes'].includes(k))
  if (unknown.length) bad(at + ' unexpected keys: ' + unknown.join(','))
})

const targets = ['sajda.com', 'namaz.day', 'e-corlu.com', 'namazwaqyti.com', 'takvim.tj', 'namazvakti.com', 'vremya-namazov.com', 'vremya-namaza.net', 'azan.info']
for (const t of targets) {
  const hit = d.sites.find((s) => s.url.includes(t))
  if (hit) ok(`covers ${t} (${hit.httpStatus}, readable=${hit.readable})`)
  else bad(`no record for ${t}`)
}

console.log(fail === 0 ? '\nPASS' : `\n${fail} FAILURE(S)`)
process.exit(fail === 0 ? 0 : 1)
