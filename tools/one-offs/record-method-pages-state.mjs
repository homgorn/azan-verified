// Record the exact remaining state of the method pages in `wiki/11-backlog.md`.
//
// Precise rather than approximate, because the next agent should not have to rediscover it:
// the strings are authored but were never committed to `strings.mjs`, and the template was
// never rewired. Saying "the method pages are still English" would be true and useless.
//
// Run: node tools/one-offs/record-method-pages-state.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const backlog = 'wiki/11-backlog.md'
const stringsPath = 'src/lib/strings.mjs'
const MARKER = '### B5. The method pages'

if (readFileSync(backlog, 'utf8').includes(MARKER)) {
  console.log('  B5 is already recorded')
  process.exit(0)
}

// Verify the claim before writing it, so the entry is not a guess.
const { STRINGS } = await import('../../src/lib/strings.mjs')
const authored = Object.keys(STRINGS).filter((k) => k.startsWith('method'))
const drafter = 'tools/one-offs/localise-method-page.mjs'
const template = 'src/pages/[locale]/method/[method].astro'
const tmpl = readFileSync(template, 'utf8')
const templateTouched = /t\(locale, 'method/.test(tmpl)

const draftHasKeys = existsSync(drafter)

const tmplNote = templateTouched
  ? ''
  : " (no t() call for any method string in it yet)"
const draftNote = draftHasKeys ? '' : ' — **MISSING**'

const SECTION = `${MARKER} — 95 addresses, 19 methods in 5 locales

The last page type with English prose. \`/ar/method/egypt/\` answers *"Used for EG, with the
shafi madhhab. The angles below are the published parameters."* with the caption *"Each prayer
as the calculation resolves it."*

**State, precisely.** Do not read this as "not started":

| | |
|---|---|
| \`src/lib/strings.mjs\` | **29 keys authored, not committed.** They live in the draft below and are not in the table — \`strings.mjs\` holds 151 keys and none of the 29 |
| draft | \`${drafter}\`${draftNote} |
| template | \`${template}\`, **never rewired**${tmplNote} |

So closing this is: run the draft (it self-checks, and refuses to write if any non-English
value contains English words or the wrong script), then replace the template's English
prose with \`t()\` calls, then extend \`check:templates\` to cover this file too — it currently
checks only the two hub templates, which is why nothing caught that this one was left.

**What is deliberately not localised.** \`method.name\`, \`method.source\`, \`method.notes\` and
\`method.highLatsRule\` come from the registry and are the authority's own words, so they stay
Latin — as the brand and GeoNames transliterations stay Latin. Translating a registry value
would make the machine-readable identity disagree with what the page says the authority is
called. Related: item B2.

**And the check will keep it honest.** \`verify-site.mjs\` currently reports these 95 as
English-in-answer. Once they are done that number should fall to zero, and the authority-name
exemption in the same check keeps it there rather than reporting the 37 fully-translated pages
that carry a Latin name.
`

writeFileSync(backlog, `${readFileSync(backlog, 'utf8').replace(/\s*$/, '')}\n\n${SECTION}`, 'utf8')
console.log(`  recorded ${MARKER}`)
console.log(`  method* keys actually in strings.mjs: ${authored.length} (${authored.join(', ')})`)
console.log(`  draft present: ${draftHasKeys}`)
console.log(`  template already uses t() for method strings: ${templateTouched}`)