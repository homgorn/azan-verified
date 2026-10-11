// Append this session's decisions to `decisions.tsv`.
//
// The file is the project's decision record: `what` / `why` / `evidence` / `result`, with
// retractions recorded as rows too. It had not been touched since 10-02, so the two days
// that found seven defects had left no trace in it. Code comments explain why a line is the
// way it is; this explains why the project is.
//
// Appends only, and refuses rather than duplicating: re-running this must be a no-op.
//
// Run: node tools/one-offs/append-session-decisions.mjs

import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const path = 'decisions.tsv'
const header = 'what\twhy\tevidence\tresult'

const rows = [
  [
    'the stylesheet declares colour tokens and a real dark palette instead of relying on user-agent defaults',
    'the page declared color-scheme "light dark" and then defined no colour at all, so in a dark-mode browser the UA painted a dark canvas and every element kept the UA default of black',
    'found by opening the built site: h1 computed to rgb(0,0,0) on a dark background',
    'fixed; --bg/--fg/--muted/--line/--accent declared per scheme'
  ],
  [
    '--muted is a different colour in the dark theme rather than one token shared by both',
    '#5b6470 is about 2.6:1 against #0d1524, below the 4.5:1 floor for body text, and it colours every evidence caption on every place page',
    'contrast computed from the built bundle',
    'dark --muted lifted to #9db0c9, 8.25:1'
  ],
  [
    'verify-site.mjs computes WCAG contrast for body and muted text in both colour schemes',
    'the dark-on-black defect is a mismatch between a declaration and the absence of the thing it promises, which no HTML, link or sitemap check can express',
    'the defect reached production build output with 0 failures and 0 warnings',
    'check added; fails if the stylesheet says "light dark" and defines only one scheme'
  ],
  [
    'the preview server prints every extension present in the build that has no MIME type, at startup',
    '.css was missing from its table, so the stylesheet went out as application/octet-stream with a 200 and every page rendered unstyled - not an error, not a 404, a page that looks broken',
    'GET /_astro/Base.css returned 200 with content-type application/octet-stream',
    'fixed; 19 MIME types, and an unmapped extension is now announced on stderr'
  ],
  [
    'wide tables are wrapped in a scrollable region with tabindex=0 and role=region and a translated accessible name',
    'seven columns of nowrap times do not fit a 390px phone, and a table does not shrink below its minimum content width, so the page scrolled sideways; and a scrollable region that cannot be focused is unreachable by keyboard',
    'body measured 899px inside a 390px viewport',
    'applied to the place page, the month page and the accuracy page'
  ],
  [
    'the narrow-screen footer override lives inside Base.astro scoped style, not in global.css',
    'Astro appends [data-astro-cid-…] to every selector in a component style, so the scoped .footer-nav is two classes and outranks a global one regardless of order; the global rule compiled, shipped, and did nothing',
    'the media query was present in dist/_astro/*.css and the bundle confirmed it, while the page stayed 899px wide',
    'moved into the scoped block; footer is one column at 390px and the page is 270px'
  ],
  [
    'a check that computes a result must print it and exit non-zero when it fails',
    'check-hub-templates.mjs calculated hasLabel and printed nothing; the template used label() without importing it and the build failed 13 minutes in, after every country page was written',
    'ReferenceError: label is not defined, raised while rendering /ru/ at 05:27:47',
    'check:templates verifies imports, t() keys, tag balance and leftover English; it runs inside npm run build before the long stages'
  ],
  [
    'verify-site.mjs looks for English function words in the answer sentence and table caption of every translated page',
    'coverage() asks whether a key is translated, and the English sentences were template literals that never became keys - so a page could report 100% coverage in four languages and be monolingual',
    'the first run reported 576 pages: five locale homes and 571 region hubs, entirely in English',
    'check added and scoped narrowly, because Latin text is legitimate on every locale'
  ],
  [
    'the month page answer sentence is assembled from strings, with the day phrase as a whole phrase per language rather than an ordinal suffix',
    'it was one English template literal: "октябрь 2026 in Almaty: ... on the 01th." - not Russian, and an English ordinal suffix on a zero-padded number is not a date in any language',
    'the rendered page, read in a browser, on 8210 addresses',
    'localised in all five locales; the coverage report had read 100% the whole time'
  ],
  [
    'the region answer sentence was rewritten to have no predicate over the count',
    '"of which 1 is an administrative seat / of which 7 are administrative seats" is "1 является центром" against "7 являются центрами" in Russian - four forms across two counts, each a chance to ship the wrong variant',
    'counting the agreement forms required by the original phrasing',
    '"Административных центров среди них: 7." is grammatical at every count in all five languages and needs no variants'
  ],
  [
    'the string-authoring scripts self-check every non-English value for English function words before writing',
    'the first draft of the hub strings contained English words spliced into the Arabic values, a Latin possessive inside Arabic prose, and a Cyrillic letter inside an Uzbek word - the same defect the work was fixing, written by the author of the fix',
    'the self-check refused the file on its first run, which is the only reason it did not ship',
    'every string batch now passes the same word list the verifier uses'
  ],
  [
    'the string-authoring scripts refuse to overwrite an existing key',
    'a duplicate key in an object literal is legal JavaScript: the last one silently wins, the file still parses, and the earlier translation is gone with no trace',
    'four successive scripted edits in this session reported success while doing nothing or something else',
    'clash and self-check both run before any write; a miss throws rather than reporting'
  ],
  [
    'breadcrumbs read label(locale, "home") rather than a literal, and the duplicate strings.mjs key was removed',
    'i18n already localises home and accuracy in five languages and 404.astro already read them from there; the month and accuracy pages had been given a second key for the same word, which is how two tables drift',
    'two sources for one word, both translated separately',
    'one source; strings.mjs is back to sentences and claims only'
  ],
  [
    'AGENTS.md exists at the repository root',
    'there was no agent instruction file of any kind, so nothing told a new session the environment traps, the build timings, or the three failure classes that each cost a build cycle',
    'wiki/ had not been touched since 10-02; decisions.tsv had not been touched since 10-02; no git repository existed',
    'written; it is the first file a new agent reads'
  ],
  [
    'spent repair scripts are quarantined in tools/one-offs/ at the same directory depth as tools/site/',
    'tools/site/ held 52 files of which 21 were repair scripts from one debugging session, four of them successive attempts at the same one-line edit; the research fleet and record-site-decisions.mjs stay in tools/site/',
    'a first pass classified by date and wrongly moved 24 real analysis tools, including the script that maintains decisions.tsv',
    'corrected by restore-analysis-tools.mjs; one-offs/ holds 21, site/ holds 33, and the misclassification is recorded here because the correction is the lesson'
  ]
]

if (!existsSync(path)) {
  console.log(`  ${path} does not exist`)
  process.exit(1)
}

let text = readFileSync(path, 'utf8')
if (!text.includes(header)) {
  console.log(`  ${path} has no "${header}" header — refusing to guess its shape`)
  process.exit(1)
}

/** A row is a single tab-separated line: no tab, CR or LF inside any field. */
const encode = (r) =>
  r
    .map((f) => f.replace(/[\t\r\n]+/g, ' ').trim())
    .join('\t')

const existing = new Set(
  text.split(/\r?\n/).slice(1).map((l) => l.split('\t')[0])
)

let added = 0
const skipped = []
for (const r of rows) {
  const what = r[0]
  if (existing.has(what)) { skipped.push(what); continue }
  text = text.replace(/\s*$/, '') + '\r\n' + encode(r)
  added++
}

writeFileSync(path, text, 'utf8')
const total = text.split(/\r?\n/).filter((l) => l.trim()).length
console.log(`  appended ${added} decision(s), skipped ${skipped.length} already present`)
console.log(`  decisions.tsv now holds ${total} rows including the header`)
for (const s of skipped) console.log(`    already present: ${s.slice(0, 60)}…`)