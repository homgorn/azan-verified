// Append the open items that the browser pass surfaced, to `wiki/11-backlog.md`.
//
// These are small, known, and were not on the list because nothing had measured them. Each
// one says what it is, what it costs, and what closing it would take — because a backlog
// entry without the closing condition is a wish.
//
// Run: node tools/one-offs/append-browser-findings-to-backlog.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'wiki/11-backlog.md'

const MARKER = '## Open items found by the browser pass'
const SECTION = `${MARKER}

Added 2026-10-05. Each of these was invisible to the build and to the verifier. None is a
defect in a claim; they are inconsistencies and unmeasured gaps. Background and the reasoning
behind the checks that found them: \`wiki/13-what-the-browser-found.md\`.

### B1. The footer column heading \`ДАННЫЕ\` is English in all five locales

\`i18n.label('ru', 'data')\` returns \`"data"\`, as do \`tg\`, \`uz\` and \`ar\`. It is one word,
in the footer of **all 17,122 addresses** — the most repeated untranslated string on the site,
ahead of the header tagline that was fixed on 10-03.

**Cost:** one string per locale. **Closing:** add the five values to \`i18n.mjs\` and confirm
with a grep for the key across the five. Deliberately not urgent enough to break the build
for; it should ride along with the next localisation change.

### B2. Method names are English in the evidence block and translated in the footer

The region and place pages render the method from the registry:

    Spiritual Administration of Muslims of Kazakhstan · hanafi

The footer, on the same page, in the same language, renders:

    Духовное управление мусульман Казахстана

Both are defensible — the registry name is the authority's own name, and a proper noun is
legitimate Latin on a translated page — but **the same authority cannot be two different
strings on one screen**, and a reader who cannot read English cannot match the two.

**Cost:** the registry has ~19 methods; a translated display name each, in five languages, kept
beside the registry name rather than replacing it. **Closing:** add a \`displayName\` map to
the method registry and render that in the evidence block, leaving the registry name as the
JSON-LD value so the machine-readable identity stays exact.

### B3. Arabic place names for KZ, KG, UZ, TJ are Latin, and marked as such

GeoNames has no toponyms in Arabic for the four countries other than Russia, so those pages
fall back to the Latin name and label the fallback \`latin-fallback\` on the page. Marking it
is the honest behaviour and it is already done.

**Cost:** roughly 245 places × 1 locale. **Closing:** \`altnames.json\` from GeoNames'
\`alternateNamesV2.zip\`, filtered to \`isolated\` Arabic entries with a language code. The
filter matters more than the download — an \`altname\` tagged \`Arab\` can be a transliteration
of a Russian form, and silently preferring those would be worse than the fallback.

### B4. The build is at 60–64% of the platform limit and cannot be verified as deployable

Cloudflare Pages Free caps the build at **20 minutes**. Local is 12–14, which projects to
20–22 on their hardware — the projection crosses the limit. This is the only blocker to
deploying, and it is unchanged since it was first measured.

Three options, none taken, none free of a cost:

| option | what it costs |
|---|---|
| trim \`MONTH_ARCS\` | fewer month archives, and the cache-staleness argument in \`[month].astro\` is the reason they exist |
| measure the 12m46s–16m10s spread before cutting anything | the spread suggests contention rather than content, so this may be free — but it has not been done |
| a paid Cloudflare plan | money, and it changes the file ceiling too, which would then allow per-place entity types at 8,210 files |

**Closing:** the second option is the one to do first, because it is the only one that might
cost nothing. Do not deploy without an explicit instruction regardless.

### Not on this list, deliberately

The defects in \`13-what-the-browser-found.md\` are **not** backlog items. They are fixed, and
each has a check that now fails if it returns. A fixed defect with a check is closed; a fixed
defect without one is a comment, and comments do not survive.
`

let text = readFileSync(path, 'utf8')

if (text.includes(MARKER)) {
  console.log(`  ${MARKER} is already present — nothing to do`)
  process.exit(0)
}

writeFileSync(path, `${text.replace(/\s*$/, '')}\n\n${SECTION}`, 'utf8')
const lines = readFileSync(path, 'utf8').split('\n')
console.log(`  appended ${MARKER}`)
console.log(`  wiki/11-backlog.md now holds ${lines.length} lines`)