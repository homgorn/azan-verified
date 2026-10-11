// Localise the two remaining English sentences on the month page, by locating each line by
// what it contains rather than by matching a written-out copy of it.
//
// Four written-out `from` strings were tried first. Two matched and two did not, even
// though the file's lines were verified byte-for-byte identical to them — so the literals
// in the script were the thing that was wrong, and a replacement whose search text is a
// hand-typed copy of the source is only ever as reliable as that copy.
//
// Locating by substring and rebuilding from the line found in the file cannot drift from
// the file.
//
// Run: node tools/site/localise-month-page-2.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/pages/[locale]/[country]/[city]/[year]/[month].astro'
const lines = readFileSync(path, 'utf8').split('\n')

/** Replace the line at `index`, keeping its indentation. */
function setLine (index, body) {
  const indent = lines[index].length - lines[index].trimStart().length
  lines[index] = ' '.repeat(indent) + body
}

let changed = 0

// 1. Dataset name and description. Two adjacent lines, both in English.
{
  const nameAt = lines.findIndex((l) => l.includes('name: `Prayer times'))
  const descAt = lines.findIndex((l) => l.includes('description: `Every prayer time'))
  if (nameAt < 0 || descAt !== nameAt + 1) {
    console.log(`  MISS  Dataset fields — found at ${nameAt} and ${descAt}, not adjacent`)
  } else {
    setLine(nameAt, "name: t(locale, 'monthJsonName', { name: named.name, month: monthTitle }),")
    setLine(descAt, "description: t(locale, 'monthJsonDescription', { name: named.name, month: monthTitle }),")
    changed += 2
    console.log(`  fixed Dataset fields at lines ${nameAt + 1}, ${descAt + 1}`)
  }
}

// 2. The table caption.
{
  const at = lines.findIndex((l) => l.includes('<caption>') && l.includes(" in {place.timezone}"))
  if (at < 0) {
    console.log('  MISS  the table caption')
  } else if (lines[at].includes('monthCaption')) {
    console.log('  done  the table caption — already localised')
  } else {
    setLine(
      at,
      "<caption>{t(locale, 'monthCaption', { month: monthTitle, localTime: label(locale, 'localTime'), tz: place.timezone })}</caption>"
    )
    changed++
    console.log(`  fixed the table caption at line ${at + 1}`)
  }
}

if (changed) writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`\n  ${changed} lines changed`)

// And a guard, because two edits reporting success while changing nothing is the failure
// mode this project keeps meeting.
const after = readFileSync(path, 'utf8')
const leftovers = [
  ['Dataset name', 'name: `Prayer times'],
  ['Dataset description', 'description: `Every prayer time'],
  ['caption connector', 'in {place.timezone}'],
  ['Home breadcrumb', "label: 'Home'"],
  ['answer connector', ' on the ${first.date']
].filter(([, probe]) => after.includes(probe))

if (leftovers.length) {
  console.log('  STILL IN ENGLISH:')
  for (const [what, probe] of leftovers) console.log(`    ${what}  —  ${probe}`)
  process.exit(1)
}
console.log('  no English template left in the month page')