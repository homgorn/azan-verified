// Are the Russian weekday abbreviations in import-days.mjs intact, and does the
// weekday check work?
//
// The file prints its WEEKDAYS array as garbage in a PowerShell console, which is
// a rendering artefact rather than corruption, and this has been confused once
// already: a check for U+FFFD said the wiki was clean while it displayed as
// mojibake, and separately the console made correct text look broken. So the
// question is settled by reading the bytes, not by looking at the screen.
//
// The June captures are being rejected by the weekday guard, and 2026-06-01 is a
// Monday, which the cached rows also say. If the table is intact the guard has a
// different fault.

import { readFileSync } from 'node:fs'

const src = readFileSync('tools/db/import-days.mjs', 'utf8')
const m = src.match(/const WEEKDAYS = \[([^\]]*)\]/)
console.log('  raw source line:')
console.log('    ' + m[0])
// Single quotes are JavaScript, not JSON, so JSON.parse rejected the array it had
// just successfully extracted. Read the file's own table by evaluating it rather
// than by parsing, so the diagnostic cannot disagree with the module it checks.
const arr = (new Function(`return [${m[1]}]`))()
console.log('')
console.log('  parsed, with code points:')
for (let i = 0; i < arr.length; i++) {
  const cps = [...arr[i]].map((c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ')
  console.log(`    [${i}] ${JSON.stringify(arr[i]).padEnd(10)} ${cps}`)
}
const bad = arr.filter((s) => s.includes('\uFFFD')).length
console.log('')
console.log(bad ? `  ${bad} entries contain U+FFFD, the file IS corrupted` : '  no U+FFFD, the file is intact and the console is the problem')

console.log('')
console.log('  does the guard accept the June captures?')
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
for (const [y, mth, day1Cell] of [[2026, 6, '01, Пн'], [2026, 7, '01, Ср'], [2026, 6, '01, Пн']]) {
  const printed = day1Cell.match(/^(\d{1,2})\s*,\s*(\S{2})/)[2]
  const expected = WD[new Date(Date.UTC(y, mth - 1, 1)).getUTCDay()]
  console.log(`    ${y}-${String(mth).padStart(2, '0')}-01 is a ${expected}, the page prints ${printed}, guard says ${printed.toLowerCase() === expected ? 'ACCEPT' : 'REJECT'}`)
}

console.log('')
console.log('  and the file\'s own table, used the same way:')
for (const [y, mth] of [[2026, 6], [2026, 7]]) {
  const expected = arr[new Date(Date.UTC(y, mth - 1, 1)).getUTCDay()]
  console.log(`    ${y}-${String(mth).padStart(2, '0')}-01 -> ${JSON.stringify(expected)}`)
}
