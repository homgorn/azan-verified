// Fix two structural artefacts of the earlier method-page edit, and localise the last English.
//
// Two bugs, both from my own replacements and both invisible to `astro build` until it
// tried to parse:
//
// 1. A duplicated `]`. `replaceSpan` ran from `const rows = [` to the `['Isha',` line, and
//    wrote the whole array *including* its closing bracket — while the original `]` on the
//    next line stayed. Result: `]` `]`.
//
// 2. A nested `<p class="warning">`. The warning replacement produced a complete paragraph,
//    but the span it replaced started *inside* an existing `<p class="warning">`, so the
//    outer one stayed. Result: `<p class="warning">` twice. The later `</p>` removal fixed
//    the *count* and left the nesting wrong, which is the limit of counting tags.
//
// Both are the same underlying mistake as everything else today: a replacement that assumed
// it knew the shape of what surrounded it.
//
// Run: node tools/one-offs/fix-method-structure-and-finish.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/pages/[locale]/method/[method].astro'
const lines = readFileSync(path, 'utf8').split('\n')

let changed = 0

// ---- 1. the duplicated `]`
{
  const at = lines.findIndex((l, i) => l.trim() === ']' && lines[i + 1]?.trim() === ']')
  if (at < 0) {
    console.log('  no duplicated ] found')
  } else {
    console.log(`  removing duplicated ] at line ${at + 2}`)
    lines.splice(at + 1, 1)
    changed++
  }
}

// ---- 2. the nested <p class="warning">
{
  const at = lines.findIndex((l, i) => l.includes('<p class="warning">') && lines[i + 1]?.includes('<p class="warning">'))
  if (at < 0) {
    console.log('  no nested warning paragraph found')
  } else {
    console.log(`  removing nested <p class="warning"> at line ${at + 2}`)
    lines.splice(at + 1, 1)
    changed++
  }
}

// ---- 3. the remaining English
function replaceSpan (startIn, endIn, replacement) {
  const from = lines.findIndex((l) => l.includes(startIn))
  if (from < 0) { console.log(`  NOT FOUND: ${JSON.stringify(startIn.slice(0, 60))}`); return false }
  let to = from
  while (to < lines.length && !lines[to].includes(endIn)) to++
  if (to >= lines.length) { console.log(`  NO END: ${JSON.stringify(startIn.slice(0, 50))}`); return false }
  const indent = lines[from].length - lines[from].trimStart().length
  lines.splice(from, to - from + 1, ...replacement.map((l) => (l === '' ? '' : ' '.repeat(indent) + l)))
  changed++
  return true
}

replaceSpan('<h2>Where these numbers come from</h2>', '<h2>Where these numbers come from</h2>', [
  "<h2>{t(locale, 'methodWhereNumbers')}</h2>"
])

replaceSpan('<dt>Source</dt>', "<dd>{method.source ?? 'not recorded'}</dd>", [
  "<dt>{t(locale, 'methodEvSource')}</dt>",
  "  <dd>{method.source ?? t(locale, 'methodEvNotRecorded')}</dd>"
])

replaceSpan('<dt>Notes</dt>', '<dt>Notes</dt>', [
  "<dt>{t(locale, 'methodEvNotes')}</dt>"
])

replaceSpan('<dt>Above {method.highLatsThreshold}° sun altitude</dt>', 'makes a fixed angle wrong.', [
  "<dt>{t(locale, 'methodEvHighLatsLabel', { deg: method.highLatsThreshold })}</dt>",
  '  <dd>',
  "    {t(locale, 'methodEvHighLatsRule', {",
  '      rule: method.highLatsRule,',
  '      fajr: method.highLatsFajrFrac,',
  '      isha: method.highLatsIshaFrac',
  '    })}',
  '  </dd>'
])

replaceSpan('<dt>Verified against a published timetable</dt>', 'no number is claimed.`}', [
  "<dt>{t(locale, 'methodEvVerifiedLabel')}</dt>",
  '  <dd>',
  '    {accuracy.length > 0',
  "      ? t(locale, 'methodEvVerifiedSome', {",
  '          records: accuracy.reduce((a, b) => a + b.verifiedRecords, 0).toLocaleString(\'en-GB\'),',
  '          spots: accuracy.reduce((a, b) => a + b.verifiedSpots, 0)',
  '        })',
  "      : t(locale, 'methodEvVerifiedNone')}",
  '  </dd>'
])

replaceSpan('<dt>Superseded</dt>', 'differs from the ones above.`}', [
  "<dt>{t(locale, 'methodEvSupersededLabel')}</dt>",
  '  <dd>',
  '    {method.supersededParameters && method.supersededParameters.fajrAngle !== method.fajrAngle',
  "      ? t(locale, 'methodEvSupersededSome', {",
  '          fajr: method.supersededParameters.fajrAngle,',
  '          isha: method.supersededParameters.ishaAngle,',
  '          offset: method.supersededParameters.minutesAdded,',
  '          threshold: method.supersededParameters.highLatsThreshold',
  '        })',
  "      : t(locale, 'methodEvSupersededNone')}",
  '  </dd>'
])

// `<h2>How close this lands</h2>` appears twice — replace every occurrence.
for (let guard = 0; guard < 4; guard++) {
  const at = lines.findIndex((l) => l.includes('<h2>How close this lands</h2>'))
  if (at < 0) break
  const indent = lines[at].length - lines[at].trimStart().length
  lines[at] = ' '.repeat(indent) + "<h2>{t(locale, 'methodHowClose')}</h2>"
  changed++
}

replaceSpan('the authority publishes intervals rather than times', 'maximum ${a.worstMinutes}.`}', [
  '{a.publishesWindows',
  "  ? t(locale, 'methodHowCloseWindows', { inside: a.windowInside, checks: a.windowChecks })",
  "  : t(locale, 'methodHowCloseSingle', {",
  '      records: a.verifiedRecords.toLocaleString(\'en-GB\'),',
  '      spots: a.verifiedSpots,',
  '      from: a.windowFrom,',
  '      to: a.windowTo,',
  '      mean: a.meanMinutes,',
  '      worst: a.worstMinutes',
  '    })}'
])

replaceSpan('Nothing. No country published on this site uses this method, so no published', 'has not measured that.', [
  "{t(locale, 'methodHowCloseNone')}"
])

replaceSpan('The methods in use here are the five listed on the', 'with its own figures.', [
  "<p>{t(locale, 'methodAccuracyAllLink')}</p>"
])

writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`\n  ${changed} changes written`)

// ---- verify
const src = readFileSync(path, 'utf8')
const { STRINGS } = await import('../../src/lib/strings.mjs')
const used = [...new Set([...src.matchAll(/\bt\(locale,\s*'([A-Za-z0-9]+)'/g)].map((m) => m[1]))]
const missing = used.filter((k) => !STRINGS[k])
console.log(`  t() keys used: ${used.length}${missing.length ? `, MISSING: ${missing.join(', ')}` : ', all present'}`)

const bracket = (src.match(/^\s*\]$/gm) ?? []).length
const warnOpen = (src.match(/<p class="warning">/g) ?? []).length
console.log(`  lone ] lines: ${bracket}   <p class="warning">: ${warnOpen}`)
if (missing.length || warnOpen !== 1) process.exitCode = 1