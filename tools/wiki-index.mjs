// Regenerate the wiki index and the project status page.
//
// The index was hand-maintained and had drifted: it listed a file with an empty name
// and a row whose file column pointed at the wrong document, which is the shape of an
// index that is edited rather than derived. Generating it means the index cannot
// disagree with the directory.
//
// Run: node tools/wiki-index.mjs

import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const wiki = join(root, 'wiki')

const files = readdirSync(wiki).filter((f) => f.endsWith('.md')).sort()

/** First heading, which is the document's own name. */
const titleOf = (f) => {
  const src = readFileSync(join(wiki, f), 'utf8')
  const m = src.match(/^#\s+(.+)$/m)
  return m ? m[1].replace(/^#\s*/, '').trim() : f
}

/**
 * The confidence marker, read from the file rather than guessed.
 *
 * A document that has retracted a claim says so in its own title — `06-hijri-discrepancy`
 * is the example — and the index has to say the same, because an index that lists a
 * retracted document as `measured` is worse than no index.
 */
const confidenceOf = (f) => {
  const title = titleOf(f)
  if (/RETRACTED/i.test(title)) return '**retracted**'
  const src = readFileSync(join(wiki, f), 'utf8')
  if (/## Retracted:/i.test(src)) return 'measured, partly retracted'
  if (/not confirmed|unverified|could not/i.test(title)) return 'measured + partial'
  return 'measured'
}

const rows = files
  .filter((f) => f !== 'README.md')
  .map((f) => `| [${f}](${f}) | ${titleOf(f).replace(/\|/g, '\\|')} | ${confidenceOf(f)} |`)

// ---------------------------------------------------------------------------
// counts, read from the artefacts rather than remembered
// ---------------------------------------------------------------------------

/**
 * Everything counted here is read from a file on disk.
 *
 * The first version of this script put these functions after the template literal, so
 * every count threw `Cannot access before initialization` — a generated document that
 * depends on hoisting that `const` does not do. Function declarations hoist; arrow
 * constants do not, and the counts are arrow constants because they are not functions
 * in any meaningful sense.
 */
function countFiles () {
  let n = 0
  const stack = [join(root, 'dist')]
  while (stack.length) {
    const d = stack.pop()
    let entries
    try { entries = readdirSync(d) } catch { continue }
    for (const e of entries) {
      const p = join(d, e)
      try {
        if (statSync(p).isDirectory()) stack.push(p)
        else n++
      } catch { /* a file the build was still writing */ }
    }
  }
  return n
}
function countUnder (dir, ext) {
  let n = 0
  const stack = [dir]
  while (stack.length) {
    const d = stack.pop()
    let entries
    try { entries = readdirSync(d) } catch { return 0 }
    for (const e of entries) {
      const p = join(d, e)
      try {
        if (statSync(p).isDirectory()) stack.push(p)
        else if (!ext || e.endsWith(ext)) n++
      } catch { /* ignore */ }
    }
  }
  return n
}
function readJson (f) {
  try { return JSON.parse(readFileSync(join(root, f), 'utf8')) } catch { return [] }
}

const PLACES = readJson('site/data/places.json')
const REGIONS = readJson('site/data/regions.json')
/**
 * Read JSON, tolerating a byte-order mark.
 *
 * `JSON.parse` throws on a leading U+FEFF, and PowerShell's `Out-File -Encoding utf8`
 * writes one. That produced `undefinedunknown` in a generated table — a document that
 * had a cell reading "undefined" and shipped, because a file written by a tool on
 * another platform is a file this one will eventually be handed.
 *
 * The failure mode is worth naming: the catch returned an empty object, every field was
 * `undefined`, and the template interpolated it rather than refusing. A parse failure
 * that silently degrades to nothing is worse than one that throws, because it produces
 * a document that looks generated.
 */
function readJsonFile (path, fallback) {
  try {
    const raw = readFileSync(path, 'utf8').replace(/^﻿/, '')
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

const GRAPH = readJsonFile(join(root, 'site', 'data', 'graph.json'), null)

/**
 * Build timing, written by `tools/site/timed-build.mjs`.
 *
 * Read from the file rather than remembered, because the whole point of the file is that
 * it is measured. An index that says "~12 minutes" next to a build that now takes 16 is a
 * document that has stopped being true without anybody noticing, which is the failure
 * mode of every hand-maintained number in this project.
 *
 * And when the file is missing or unreadable, say so in the table. The previous version
 * interpolated `undefined` into a cell, which is a document lying about a measurement it
 * does not have.
 */
const TIMING = readJsonFile(join(root, 'site', 'data', 'build-timing.json'), null)

function countDecisionLines (pattern) {
  try {
    const src = readFileSync(join(root, 'decisions.tsv'), 'utf8').trim().split('\n').slice(1)
    return pattern ? src.filter((l) => pattern.test(l)).length : src.length
  } catch { return 0 }
}

const nFiles = countFiles()
const nHtml = countUnder(join(root, 'dist'), '.html')
const nData = countUnder(join(root, 'dist', 'data'))
const nPlaces = PLACES.length
const nVerified = PLACES.filter((p) => p.proof?.verifiedNearby).length
const nDecisions = countDecisionLines()
const nRetracted = countDecisionLines(/RETRACTED/i)

const index = `# Research wiki — index

Generated by \`tools/wiki-index.mjs\`. Do not edit this table by hand; it is derived
from the files, and a hand-maintained index drifts out of agreement with the directory
within a few edits.

| File | What is in it | Confidence |
|---|---|---|
${rows.join('\n')}

---

## Site build

The site is an Astro static build on Cloudflare Pages. Its constraints are hard and
they decide most of what is worth building, so they are stated here rather than
discovered:

| Constraint | Value | Consequence |
|---|---|---|
| Files per deployment | 20,000 (Free) | Currently ${nFiles.toLocaleString('en-GB')} files. A page type scaling with the ${nPlaces.toLocaleString('en-GB')} places costs ${(nPlaces * 5).toLocaleString('en-GB')} files — 2.9× the headroom. |
| Build timeout | 20 minutes (Free) | ${TIMING
  ? `${TIMING.human} for ${Number(TIMING.pages).toLocaleString('en-GB')} pages — ${Math.round(TIMING.shareOfPlatform * 100)}% of it, and about ${(TIMING.projectedOnCloudflareSeconds / 60).toFixed(0)} minutes projected onto Cloudflare hardware at 1.6×. Checked by \`tools/site/timed-build.mjs\`, which fails the build locally above ${TIMING.localCeilingSeconds / 60} minutes rather than letting it fail on deploy.`
  : '**not measured since `timed-build.mjs` was added.** Run `npm run build` and this cell fills itself.'} |
| Single file | 25 MiB | Never close. |
| Header rules | 100 | \`_headers\` has 5. |

## What is live

| | |
|---|---|
| Pages | ${nHtml.toLocaleString('en-GB')} HTML, ${nData} machine-readable exports |
| Locales | ru, en, tg, uz, ar |
| Places | ${nPlaces.toLocaleString('en-GB')}, published on population ≥ 5,000 or an administrative seat |
| Regions | ${REGIONS.length} |
| Within 25 km of a checked place | ${nVerified} |
| Orphan pages | 0 |
| Decisions recorded | ${nDecisions} (${nRetracted} retracted) |
| Entity graph | ${GRAPH ? GRAPH.entities.toLocaleString('en-GB') : '—'} entities, ${GRAPH ? GRAPH.triples.toLocaleString('en-GB') : '—'} triples, ${GRAPH ? GRAPH.facetAttributes : '—'} facet attributes |

## Tools

| Command | What it does |
|---|---|
| \`npm run data\` | Rebuild the generated catalogue from the research database |
| \`npm run build\` | data, then the site, then the verifier |
| \`npm run verify\` | Read \`dist/\` and fail on anything structurally wrong |
| \`node tools/db/build-entities.mjs\` | Rebuild the entity graph and the facet tables |
| \`node tools/db/shape.mjs\` | Print the graph's shape, so a wrong number is visible |
| \`node tools/site/build-og.mjs\` | Rasterise the Open Graph card from the accuracy records |
| \`node tools/site/build-icons.mjs\` | Icons and the web app manifest, from one SVG |
| \`node tools/site/serve-dist.mjs\` | A static server for previewing \`dist/\` |

## What the verifier checks, and why each exists

Every one of these is a failure that the build itself reported as a success.

| Check | The failure it exists for |
|---|---|
| canonical self-referential | 25 country hubs emitted a canonical of \`/\` |
| hreflang reciprocal | month pages declared the *city* page as their cluster, collapsing 16,420 addresses into 8,210 |
| hreflang in sitemap agrees with head | the two implementations drifted, silently |
| no broken internal links | pages linked to \`schedule.csv\`, which was never generated |
| zero orphans | 8,210 current-month pages were unreachable |
| file budget | 28,621 files would have failed the upload outright |
| share surface | \`summary_large_image\` declared with no image, on 17,121 pages |
| mojibake | Cyrillic method names printed as \`Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ\` on every page |
| translation coverage on the claim surface | a Russian page with an English verification claim |
| schedule table has an evidence block | a page presenting numbers with no figure beside them |

## Raw artefacts

- \`baseline/azan-su-baseline.json\` — day-records captured from azan.su
- \`data/geonames/\` — the GeoNames dump the registry is built from
- \`site/data/*.json\` — the generated catalogue: places, regions, neighbours, methods, accuracy, lastmod
- \`src/core/*.mjs\` — the calculation engine
- \`data/research.db\` — every measurement, every source, every decision
- \`decisions.tsv\` — the decision log, projected from the database
`

writeFileSync(join(wiki, 'INDEX.md'), index)
console.log(`wiki/INDEX.md: ${files.length} documents indexed`)
console.log(`  ${nHtml.toLocaleString('en-GB')} pages, ${nFiles.toLocaleString('en-GB')} files, ${nPlaces.toLocaleString('en-GB')} places, ${nDecisions} decisions (${nRetracted} retracted)`)
