// Show what a mojibake run actually is, byte by byte.
//
// Kept because the repair refuses to act when it cannot prove it would help, and
// a refusal with no explanation is a dead end. This answers the question the
// repair is asking: which characters were found, which bytes they stand for, and
// whether those bytes are valid UTF-8.
//
// It is also a record of three ways this went wrong. The byte map was keyed by
// Object.entries, which stringifies integer keys, so the euro sign mapped to the
// string "32" and every punctuation byte failed. The suspect set was missing
// U+201D, so runs stopped one character early and "e2 80" was left, which is not
// valid UTF-8, so the repair silently did nothing on all 24 occurrences while
// claiming to have considered them. And the counter reported 189 suspect
// characters across ten clean files, which would have trained its reader to
// ignore it.

import { readFileSync } from 'node:fs'

const s = readFileSync('wiki/README.md', 'utf8')

const CP1252 = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
  0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
  0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
  0x017E: 0x9E, 0x0178: 0x9F,
}
const rev = new Map(Object.entries(CP1252).map(([cp, b]) => [Number(cp), b]))

const suspects = new Set([0x00C2, 0x00C3, 0x00E2, 0x00E3, 0x00EF])
const isSuspect = (ch) => {
  const c = ch.codePointAt(0)
  return suspects.has(c) || rev.has(c)
}

// String.prototype.search takes a regexp or a string, not a predicate. Passing a
// function coerced it to "function isSuspect(ch) { ... }" as a literal, searched
// for the characters f,u,n,c,t,i,o,n... and found nothing. So the first run of this
// diagnostic reported an empty run and printed an empty context, which looked like
// a repair failure and was actually a bug in the diagnostic.
let first = -1
for (let i = 0; i < s.length; i++) {
  if (isSuspect(s[i])) { first = i; break }
}
if (first === -1) { console.log('no suspect characters found at all'); process.exit(0) }

let j = first
while (j < s.length && isSuspect(s[j])) j++
const run = s.slice(first, j)

console.log('the run:', JSON.stringify(run))
console.log('')
console.log('  char  codepoint  cp1252 byte  note')
for (const ch of run) {
  const cp = ch.codePointAt(0)
  const b = rev.get(cp) ?? (cp >= 0x80 && cp <= 0xFF ? cp : null)
  console.log(`  ${JSON.stringify(ch).padEnd(8)}U+${cp.toString(16).toUpperCase().padStart(4, '0')}    ${b === null ? 'NO MAPPING' : '0x' + b.toString(16).toUpperCase().padStart(2, '0')}`)
}

const bytes = []
for (const ch of run) {
  const cp = ch.codePointAt(0)
  const b = rev.get(cp) ?? (cp >= 0x80 && cp <= 0xFF ? cp : null)
  if (b === null) { console.log(''); console.log('the run contains a character with no byte mapping, so it is not a misdecode'); process.exit(0) }
  bytes.push(b)
}
const buf = Buffer.from(bytes)
console.log('')
console.log('  bytes:', buf.toString('hex'))
console.log('  as latin1:', JSON.stringify(buf.toString('latin1')))
const decoded = buf.toString('utf8')
console.log('  decoded as utf8:', JSON.stringify(decoded))
console.log('  contains U+FFFD:', decoded.includes('\uFFFD'))
console.log('')
console.log('  context around the run:')
console.log('    ' + JSON.stringify(s.slice(first - 40, j + 20)))
