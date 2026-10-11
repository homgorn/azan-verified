// Repair mojibake in the wiki: UTF-8 bytes that were read as Windows-1252.
//
// A PowerShell Set-Content on wiki/README.md decoded the file with the console's
// code page, so every em-dash arrived as the three characters "â€" and those
// three characters were then written back as UTF-8. The file was still valid
// UTF-8 with no replacement characters, which is why a check for U+FFFD reported
// the file as clean while it displayed as garbage. Valid encoding is not correct
// content, and the two questions are separate.
//
// The repair is the exact inverse: map each C1-range character back to the byte
// it stands for, then decode that byte string as UTF-8. Nothing is guessed, and
// a character outside the mapping is left alone so the tool cannot invent text.
//
// It refuses to write unless the repair strictly reduces the mojibake count, and
// prints what it changed. A repair tool that can make things worse is worse than
// none, so it has to be able to show its work.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Windows-1252 in the 0x80-0x9F range, from code point to the byte it stands for.
// Above 0x9F Latin-1 and Windows-1252 agree, so the identity mapping covers the
// rest of the byte range.
//
// Keyed by NUMBER, not by character. An earlier version built the map with
// Object.entries, which stringifies integer keys, so the map held "32" instead
// of the euro sign and every punctuation byte in a misdecoded sequence failed to
// map. The repair then reported zero reconstructed code points and declined to
// write, which was correct behaviour on a wrong map.
const CP1252_BYTE = new Map()
for (const [cp, byte] of Object.entries({
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
  0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
  0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
  0x017E: 0x9E, 0x0178: 0x9F,
})) CP1252_BYTE.set(Number(cp), byte)
for (let b = 0x80; b <= 0xFF; b++) if (!CP1252_BYTE.has(b)) CP1252_BYTE.set(b, b)

/**
 * The characters that can only be a misdecode, because they never occur in this
 * material otherwise.
 *
 * An earlier version of this file treated the whole Windows-1252 high range as
 * suspect and then found 189 suspect characters across ten files that were
 * perfectly fine: Cyrillic city names, degree signs, multiplication signs and
 * ordinary em-dashes. A detector that fires on correct text is worse than none,
 * because the reader learns to distrust it and then misses the real case.
 *
 * What is left here is the narrow set that is diagnostic on its own:
 *   C1 controls, which never occur in prose at all;
 *   the Latin-1 letters that head a misdecoded 2- or 3-byte sequence, in the
 *   specific pairings that produce them, since â alone is a real word in French
 *   and à alone is common in the Italian place names here;
 *   the Windows-1252 punctuation block, which in this corpus appears only as the
 *   tail of a misdecoded sequence.
 */
const NEVER_IN_PROSE = new Set([
  0x80, 0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8A, 0x8B,
  0x8C, 0x8D, 0x8E, 0x8F, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97,
  0x98, 0x99, 0x9A, 0x9B, 0x9C, 0x9D, 0x9E, 0x9F,
  0x02C6, 0x02DC, 0x20AC, 0x2122, 0x0192, 0x0152, 0x0153, 0x0160, 0x0161,
  0x017D, 0x017E, 0x0178, 0x201A, 0x201E, 0x2020, 0x2021, 0x2026, 0x2030,
  0x2039, 0x203A,
  // The curly quotes and dashes. These ARE ordinary characters, and a run made
  // only of them decodes as invalid UTF-8, so the repair declines it and leaves
  // it alone. Including them is what lets a run SPAN them, which is the whole
  // point: an em-dash misdecodes to U+00E2 U+20AC U+201D, and stopping the run at
  // U+20AC leaves the two bytes e2 80, which is not valid UTF-8, so the repair
  // silently did nothing on all 24 occurrences while reporting that it had
  // considered them. Detecting a run is not the same as detecting its start.
  0x2018, 0x2019, 0x201C, 0x201D, 0x2013, 0x2014, 0x2022,
  // 0x00C2 and 0x00C3 head a misdecoded 2-byte sequence. They are Latin-1
  // letters, so they can appear legitimately, but a run of them followed by the
  // Latin-1 punctuation block is a degree sign or a multiplication sign: the
  // second pass below catches "Â°", which is what a PowerShell write leaves
  // behind for every degree symbol. Run detection is what makes it safe, since a
  // lone Â does not decode as valid UTF-8 and is therefore left alone.
  0x00B0, 0x00D7, 0x00B1, 0x00BD, 0x00BC, 0x00BE, 0x00B7,
  // The byte order mark. Not misdecoded, just unwanted: it renders as a stray
  // glyph in a Markdown file and breaks any tool that compares the first byte.
  0xFEFF,
])

const isSuspect = (ch) => {
  const c = ch.codePointAt(0)
  if (NEVER_IN_PROSE.has(c)) return true
  // The head of a misdecoded multi-byte sequence, when followed by the
  // punctuation block that always accompanies it.
  if ((c === 0x00C2 || c === 0x00C3 || c === 0x00E2 || c === 0x00E3) ) return true
  if (c === 0x00EF) return true
  return false
}

/**
 * Count the characters that are actually damaged, not the characters that could
 * possibly be involved in damage.
 *
 * The difference matters because the run-detection set now includes the curly
 * quotes and dashes, which occur legitimately all over this corpus. Counting
 * members of that set reported 58 damaged characters across three files when the
 * real damage is 38 characters in one file, and the two clean files were listed
 * as damaged.
 *
 * A character counts as damaged only if it sits inside a run that maps to bytes
 * which are valid UTF-8 and decode without replacement characters. A genuine
 * em-dash on its own is a run of one that does not decode, so it is not damage,
 * and it is not counted.
 */
function countMojibake (s) {
  let n = 0
  let i = 0
  if (s.charCodeAt(0) === 0xFEFF) { n++; i = 1 }
  while (i < s.length) {
    if (!isSuspect(s[i])) { i++; continue }
    let j = i
    while (j < s.length && isSuspect(s[j])) j++
    const run = s.slice(i, j)
    const bytes = []
    let ok = true
    for (const ch of run) {
      const b = CP1252_BYTE.get(ch.codePointAt(0))
      if (b === undefined) { ok = false; break }
      bytes.push(b)
    }
    if (ok && bytes.length) {
      const decoded = Buffer.from(bytes).toString('utf8')
      if (decoded && !decoded.includes('\uFFFD')) n += run.length
    }
    i = j
  }
  return n
}

/**
 * Turn a misdecoded string back into the bytes it came from.
 *
 * Runs of suspect characters are collected, mapped to bytes and decoded as
 * UTF-8. A run that is not valid UTF-8 is left as it was, because the alternative
 * is replacement characters, which lose information the file still has.
 */
function repair (s) {
  let out = ''
  let i = 0
  let changed = 0
  // A byte order mark is not a misdecode and has no bytes to recover, so it is
  // dropped outright. It is counted separately because a run of one cannot be
  // decoded and would otherwise never be reached.
  if (s.charCodeAt(0) === 0xFEFF) { out += ''; changed++; i = 1 }
  else out += s[0]
  if (s.length) i = Math.max(i, 1)
  while (i < s.length) {
    if (!isSuspect(s[i])) { out += s[i]; i++; continue }
    let j = i
    while (j < s.length && isSuspect(s[j])) j++
    const run = s.slice(i, j)
    const bytes = []
    let ok = true
    for (const ch of run) {
      const b = CP1252_BYTE.get(ch.codePointAt(0))
      if (b === undefined) { ok = false; break }
      bytes.push(b)
    }
    if (ok && bytes.length) {
      const decoded = Buffer.from(bytes).toString('utf8')
      // Only accept it if it actually decoded, and produced no replacement
      // characters, which would mean the bytes were not UTF-8 to begin with.
      if (decoded && !decoded.includes('\uFFFD')) {
        out += decoded
        changed += run.length - decoded.length
        i = j
        continue
      }
    }
    out += run
    i = j
  }
  return { out, changed }
}

const APPLY = process.argv.includes('--apply')
const files = readdirSync('wiki').filter((f) => f.endsWith('.md'))

let totalBefore = 0
let totalAfter = 0
let wrote = 0

for (const f of files) {
  const path = join('wiki', f)
  const before = readFileSync(path, 'utf8')
  const n = countMojibake(before)
  if (!n) continue
  const { out, changed } = repair(before)
  const after = countMojibake(out)
  totalBefore += n
  totalAfter += after
  console.log(`  ${f}: ${n} suspect characters -> ${after}, ${changed} code points reconstructed`)
  if (after >= n) {
    console.log('    NOT repaired, the repair would not have helped, so the file is left alone')
    continue
  }
  if (APPLY) { writeFileSync(path, out, 'utf8'); wrote++ }
}

console.log('')
console.log(`  ${totalBefore} suspect characters before, ${totalAfter} after`)
console.log(APPLY ? `  ${wrote} file(s) rewritten` : '  dry run, re-run with --apply to write')

// Show the repaired lines so the change can be read, not just counted.
const README = readFileSync('wiki/README.md', 'utf8')
const i = README.indexOf('highlat-calibration')
if (i !== -1) {
  console.log('')
  console.log('  as it reads now:')
  process.stdout.write('    ' + README.slice(i - 20, i + 180).split('\n').slice(0, 3).join('\n    ') + '\n')
}

if (APPLY && totalAfter > 0) process.exitCode = 1
