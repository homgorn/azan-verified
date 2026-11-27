// Post-build verification.
//
// The reason this exists: none of the failures it looks for are reported by anything
// else. Search Console does not report hreflang errors. A broken internal link shows
// up as traffic that never arrives. An orphaned page looks identical to a page that is
// merely new. And the build itself succeeds in all four cases — which is precisely
// why the reference site got to 2,053 orphans without a build ever failing.
//
// So the guard has to be a separate program that reads the built output rather than
// the source, because the built output is what a crawler gets.
//
// Run: node tools/site/verify-site.mjs

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dist = join(root, 'dist')

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing — build first.')
  process.exit(2)
}

const SITE_ORIGIN_FALLBACK = 'https://azan.pages.dev'

const failures = []
const warnings = []
const MAX_REPORTED = 12
let failureCount = 0
let warningCount = 0
const fail = (m) => { failureCount++; if (failureCount <= MAX_REPORTED) failures.push(m) }
const failMore = (n) => { failureCount += n; if (n > 0) failures.push(`…and ${n} more of the same kind`) }
const warn = (m) => { warningCount++; if (warningCount <= MAX_REPORTED) warnings.push(m) }
const warnMore = (n) => { warningCount += n; if (n > 0) warnings.push(`…and ${n} more warnings of the same kind`) }

// ---------------------------------------------------------------------------
// walk
// ---------------------------------------------------------------------------

/** @type {{file: string, path: string}[]} */
const html = []
;(function walk (dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walk(full)
    else if (name.endsWith('.html')) {
      html.push({ file: full, path: '/' + relative(dist, full).replace(/\\/g, '/').replace(/index\.html$/, '') })
    }
  }
})(dist)

console.log(`html files: ${html.length}`)

const byPath = new Map(html.map((h) => [h.path, h]))

// ---------------------------------------------------------------------------
// parse each page once, collecting everything a check needs
// ---------------------------------------------------------------------------
//
// Attribute-tolerant by necessity. Astro stamps `data-astro-cid-*` onto every
// element a component's scoped style touches, so `<dl class="evidence">` is emitted as
// `<dl class="evidence" data-astro-cid-…>`. An earlier version of this file matched
// the bare forms and therefore silently checked nothing: zero findings, and a look
// like a clean run. Every shape below is parsed by attribute name, not by literal
// text, so adding an attribute cannot disable a check.

/** All tags in a document, as `{ tag, attrs }` with attrs lowercased. */
function* tags (src) {
  const re = /<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g
  let m
  while ((m = re.exec(src)) !== null) {
    const attrs = {}
    const aRe = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
    let a
    const body = m[2] ?? ''
    while ((a = aRe.exec(body)) !== null) {
      attrs[a[1].toLowerCase()] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? '')
    }
    yield { tag: m[1].toLowerCase(), attrs }
  }
}

/** Every file under a directory, counted without building a list. */
function walkCount (dir) {
  let n = 0
  const stack = [dir]
  while (stack.length) {
    const d = stack.pop()
    let entries
    try { entries = readdirSync(d, { withFileTypes: true }) } catch { continue }
    for (const e of entries) {
      if (e.isDirectory()) stack.push(join(d, e.name))
      else n++
    }
  }
  return n
}

const decodeEntities = (s) => s
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&amp;/g, '&')

const canon = new Map()      // path -> canonical href
const hreflangs = new Map()  // path -> Map(hreflang -> href)
const links = new Map()      // path -> Set(internal paths)
const jsonLdTypes = new Map() // path -> Set(@type)
const h1 = new Map()         // path -> string
const prose = new Map()      // path -> { answer, caption }
const metaRobots = new Map()
const structure = new Map()  // path -> { answerAt, tableAt, evidenceHasDigit, evidencePresent, h1Count }


// The schedule tables on a page, each located by its own header row.
function scheduleTables (src) {
  const PRAYER_HEAD = /scope="col"[^>]*>(\u0424\u0430\u0434\u0436\u0440|\u0424\u0430\u0436\u0440|\u0627\u0644\u0641\u062c\u0631|Fajr)</
  const DATE_HEAD = /scope="col"[^>]*>(\u0414\u0430\u0442\u0430|\u0421\u0430\u043d\u0430|\u0627\u0644\u062a\u0627\u0631\u064a\u062e|Date)</
  const found = []
  const re = /<table([^>]*)>([\s\S]*?)<\/thead>/g
  let m
  while ((m = re.exec(src)) !== null) {
    if (/data-role="demonstration"/.test(m[1])) continue
    if (PRAYER_HEAD.test(m[2]) && DATE_HEAD.test(m[2])) found.push({ index: m.index, attrs: m[1] })
  }
  return found
}

for (const page of html) {
  const src = readFileSync(page.file, 'utf8')

  // The two sentences that carry the page's claim in prose: the answer above the table and
  // the table's caption. Collected here rather than read again later, because this pass
  // already holds every page and a second full read of 17,122 files on a slow disk costs
  // half an hour.
  //
  // These are the two elements that must be entirely in the page's own language, and they
  // are where an English template spliced into translated fragments hides from every other
  // check: the strings table is complete, the script is correct, the numbers are right, and
  // the answer sentence still reads `… in Almaty … on the 01th.` on a Russian page.
  const plain = (s) => decodeEntities(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
  const answerM = src.match(/class="[^"]*\banswer\b[^"]*"[^>]*>([\s\S]*?)<\/(?:p|div|h[1-6])>/)
  const captionM = src.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i)
  prose.set(page.path, {
    answer: answerM ? plain(answerM[1]) : null,
    caption: captionM ? plain(captionM[1]) : null
  })

  let canonicalHref = null
  const alt = new Map()
  const internal = new Set()
  const types = new Set()
  let robotsContent = null

  for (const { tag, attrs } of tags(src)) {
    if (tag === 'link') {
      const rel = (attrs.rel ?? '').toLowerCase()
      if (rel === 'canonical') canonicalHref = attrs.href ?? null
      else if (rel === 'alternate' && attrs.hreflang) alt.set(attrs.hreflang, attrs.href ?? '')
    } else if (tag === 'a' && attrs.href) {
      let href = attrs.href
      if (href.startsWith('#') || /^(mailto|tel|javascript|data):/i.test(href)) continue
      if (/^https?:\/\//i.test(href)) {
        try { href = new URL(href).pathname } catch { continue }
      }
      if (href.startsWith('/')) internal.add(href)
    } else if (tag === 'meta' && (attrs.name ?? '').toLowerCase() === 'robots') {
      robotsContent = attrs.content ?? null
    } else if (tag === 'script' && (attrs.type ?? '').toLowerCase() === 'application/ld+json') {
      const m = src.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)
      if (m) {
        try {
          const walk = (node) => {
            if (Array.isArray(node)) return node.forEach(walk)
            if (node && typeof node === 'object') {
              if (typeof node['@type'] === 'string') types.add(node['@type'])
              Object.values(node).forEach(walk)
            }
          }
          walk(JSON.parse(m[1]))
        } catch (err) {
          fail(`${page.path}: JSON-LD does not parse — ${err.message}`)
        }
      }
    }
  }

  canon.set(page.path, canonicalHref)
  hreflangs.set(page.path, alt)
  links.set(page.path, internal)
  jsonLdTypes.set(page.path, types)
  metaRobots.set(page.path, robotsContent)

  // Structure, by first index of each marker.
  const answerAt = src.search(/<p[^>]*class="[^"]*answer[^"]*"/)
  const tableAt = src.search(/<table[\s>]/)
  const evidenceAt = src.search(/<dl[^>]*class="[^"]*evidence[^"]*"/)
  const evidenceEnd = evidenceAt === -1 ? -1 : src.indexOf('</dl>', evidenceAt)
  const h1Count = (src.match(/<h1[\s>]/g) ?? []).length
  const h1m = src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
  // `data-evidence` states, in one attribute and in any language, whether this page
  // quotes a measured figure or states plainly that it has none. Checking for a digit
  // instead — which is what this did at first — cannot tell "we forgot" from "we said
  // so", so it warned on pages that had done the right thing.
  const evTag = evidenceAt === -1 ? '' : src.slice(evidenceAt, evidenceEnd === -1 ? evidenceAt + 200 : evidenceEnd)
  const evidenceDeclared = (/<dl[^>]*data-evidence="(measured|none)"/.exec(src) ?? [])[1] ?? null

  structure.set(page.path, {
    answerAt,
    tableAt,
    evidencePresent: evidenceAt !== -1,
    evidenceDeclared,
    evidenceHasDigit: evidenceEnd !== -1 ? /\d/.test(evTag) : false,
    h1Count,
    h1: h1m ? h1m[1].replace(/<[^>]+>/g, '').trim() : null,
    // Identified by its own column headings, which are localised, so the match has to
    // include the non-English ones.
    //
    // Both a date column and a prayer column are required. A prayer column alone is
    // not enough: the method page's parameter table is headed Fajr / Isha / Dhuhr and
    // is a table of conditions, not of dates, and it was being checked as a schedule —
    // which then produced warnings about pages that had done nothing wrong.
    //
    // Computed here rather than in the checks below because the checks below would
    // then have to re-read all 25,326 files, and the first pass already has the text.
    // A schedule table is one whose *own* head row carries both a date column and
    // a prayer column. Each table is tested against its own header rather than over
    // a fixed window, because a window spanning two tables lets the first borrow the
    // second's columns — which is how every method page came to look like a
    // published schedule, having a parameter table followed by a worked week.
    //
    // A table marked `data-role="demonstration"` is a method page showing what that
    // method produces, not a page stating an answer, and is exempt.
    isSchedule: scheduleTables(src).length > 0
  })
}

console.log(`parsed: ${byPath.size} addresses`)

// ---------------------------------------------------------------------------
// 1. canonical present, absolute, and self-referential
// ---------------------------------------------------------------------------

// A noindex page is exempt from both canonical and hreflang, and that is the correct
// behaviour rather than a gap: canonical says which other URL this one duplicates, and
// for a 404 or a language selector the only candidate is a page that already stands on
// its own. Pointing a 404 at the locale home would have the two compete for one query.
const noindexed = new Set()
for (const [path, robots] of metaRobots) {
  if (robots?.includes('noindex')) noindexed.add(path)
}
console.log(`noindex pages: ${noindexed.size} (the root and the 5 404s), exempt from canonical and hreflang`)

for (const [path, c] of canon) {
  if (noindexed.has(path)) {
    if (c) fail(`${path}: is noindex but carries a canonical pointing at ${c}`)
    continue
  }
  if (!c) {
    fail(`${path}: no canonical link`)
    continue
  }
  if (!c.startsWith('http')) fail(`${path}: canonical is not absolute — ${c}`)
  else if (new URL(c).pathname !== path) {
    fail(`${path}: canonical points at ${new URL(c).pathname} instead of itself`)
  }
}

// ---------------------------------------------------------------------------
// 2. hreflang cluster: five locales plus x-default, reciprocal, and in agreement
//    with the sitemap
// ---------------------------------------------------------------------------

const LOCALE_SET = ['ru', 'en', 'tg', 'uz', 'ar']

/** pathname -> Set(hreflang) as declared in the sitemap */
const sitemapCluster = new Map()
{
  const file = join(dist, 'sitemap-0.xml')
  const src = readFileSync(file, 'utf8')
  const urlRe = /<url>([\s\S]*?)<\/url>/g
  let m
  while ((m = urlRe.exec(src)) !== null) {
    const block = m[1]
    const loc = block.match(/<loc>([^<]+)<\/loc>/)
    if (!loc) continue
    const p = new URL(loc[1]).pathname
    const set = new Set()
    const linkRe = /<xhtml:link[^>]*hreflang="([^"]+)"/g
    let lm
    while ((lm = linkRe.exec(block)) !== null) set.add(lm[1])
    const lmDate = block.match(/<lastmod>([^<]+)<\/lastmod>/)
    if (!lmDate) fail(`sitemap: ${p} has no lastmod`)
    sitemapCluster.set(p, set)
  }
}
console.log(`sitemap entries: ${sitemapCluster.size}`)

let clusterProblems = 0
for (const [path, alt] of hreflangs) {
  // The root was skipped here with a comment saying x-default points at /en/ on
  // purpose — which described a cluster the root does not have. It has none, because it
  // is noindex. `noindexed` is the real test, and it covers the root and the 404s.
  if (noindexed.has(path)) continue

  const has = new Set(alt.keys())
  const missing = LOCALE_SET.filter((l) => !has.has(l))
  if (missing.length) {
    if (clusterProblems++ < 8) fail(`${path}: hreflang cluster is missing ${missing.join(', ')}`)
    continue
  }
  if (!has.has('x-default')) {
    if (clusterProblems++ < 8) fail(`${path}: hreflang cluster has no x-default`)
  }

  // The alternate for this page's own locale must be this page.
  const own = [...LOCALE_SET].find((l) => path.startsWith(`/${l}/`))
  if (own) {
    const self = alt.get(own)
    if (self && new URL(self).pathname !== path) {
      if (clusterProblems++ < 8) fail(`${path}: its own ${own} alternate points at ${new URL(self).pathname}`)
    }
  }

  // Reciprocity: for every `A --lang--> B`, `B --localeOfA--> A`.
  //
  // The language to follow back with is the *source* page's locale, not the target's.
  // An earlier version followed the target's own locale back, which asks "does B
  // point at B?", a question every page answers yes to and which therefore reported
  // 134,132 failures — none of them real, all of them noise that trains the reader to
  // ignore this file.
  const ownLocale = LOCALE_SET.find((l) => path.startsWith(`/${l}/`))
  for (const [lang, href] of alt) {
    if (lang === 'x-default' || !ownLocale) continue
    const target = new URL(href).pathname
    const back = hreflangs.get(target)
    if (!back) {
      if (clusterProblems++ < 8) fail(`${path}: alternate ${lang} -> ${target}, which was not built`)
      continue
    }
    const backHref = back.get(ownLocale)
    if (!backHref || new URL(backHref).pathname !== path) {
      if (clusterProblems++ < 8) fail(`${path}: ${target} does not point back at ${path} via ${ownLocale} (it declares ${backHref ?? 'nothing'})`)
    }
  }

  // Agreement with the sitemap. This is the check that catches the two
  // implementations of one cluster drifting apart, which is invisible everywhere else.
  const inSitemap = sitemapCluster.get(path)
  if (!inSitemap) {
    if (clusterProblems++ < 8) fail(`${path}: built but absent from the sitemap`)
  } else {
    const missingInSitemap = [...has].filter((l) => !inSitemap.has(l))
    const extraInSitemap = [...inSitemap].filter((l) => !has.has(l))
    if (missingInSitemap.length || extraInSitemap.length) {
      if (clusterProblems++ < 8) {
        fail(`${path}: head and sitemap disagree — head-only [${missingInSitemap}], sitemap-only [${extraInSitemap}]`)
      }
    }
  }
}
if (clusterProblems > 8) fail(`…and ${clusterProblems - 8} more hreflang cluster problems`)

// ---------------------------------------------------------------------------
// 3. every internal link resolves
// ---------------------------------------------------------------------------

/** Does dist hold a file for this path? */
function resolves (href) {
  const clean = href.split('#')[0].split('?')[0]
  if (!clean || clean === '/') return existsSync(join(dist, 'index.html'))
  if (existsSync(join(dist, clean))) return true
  if (existsSync(join(dist, clean, 'index.html'))) return true
  if (existsSync(join(dist, clean + '.html'))) return true
  if (existsSync(join(dist, clean + '.csv')) || existsSync(join(dist, clean + '.xml'))) return true
  return false
}

const broken = new Map()
for (const [path, targets] of links) {
  for (const href of targets) {
    if (href.startsWith('/data/') || href.startsWith('/_')) continue
    if (!resolves(href)) {
      if (!broken.has(href)) broken.set(href, [])
      broken.get(href).push(path)
    }
  }
}
for (const [href, sources] of broken) {
  fail(`broken link ${href} (from ${sources.length} page${sources.length === 1 ? '' : 's'}, e.g. ${sources[0]})`)
}

// ---------------------------------------------------------------------------
// 4. orphans: pages nothing links to
// ---------------------------------------------------------------------------

const inbound = new Map()
for (const [path, targets] of links) {
  for (const href of targets) {
    const clean = href.split('#')[0].split('?')[0]
    const target = byPath.has(clean) ? clean : byPath.has(clean + '/') ? clean + '/' : null
    if (target && target !== path) inbound.set(target, (inbound.get(target) ?? 0) + 1)
  }
}

// Three kinds of page are allowed to be unlinked, for three different reasons.
//
// The root, because it is the entry point: reached by typing a bare host.
//
// The 404s, because a link to one is a link to something that does not exist — which is
// exactly the fault the reference site has when it lists a month it never generated, and
// it turns a typo into a broken breadcrumb. Cloudflare serves these for any unmatched
// path, so they are reachable; they are simply not something to point at.
//
// The offline page, because the service worker serves it on a failed navigation and a
// link to it would be a link to an error state.
const UNLINKABLE = new Set([
  '/',
  '/offline.html',
  ...LOCALE_SET.map((l) => `/${l}/404/`)
])
const orphans = html.map((h) => h.path).filter((p) => !UNLINKABLE.has(p) && !inbound.has(p))
console.log(`orphans: ${orphans.length} of ${html.length} (excluding the root and the 5 404s, which are served by path rather than linked)`)
if (orphans.length) {
  const byKind = new Map()
  for (const p of orphans) {
    const parts = p.split('/').filter(Boolean)
    const kind = parts.length >= 4 && /^\d{4}$/.test(parts[parts.length - 2]) ? 'month' : parts.length >= 3 ? 'city-or-region' : 'static'
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1)
  }
  warn(`orphans by kind: ${[...byKind].map(([k, v]) => `${k}=${v}`).join(', ')}`)
  for (const p of orphans.slice(0, 10)) warn(`  orphan: ${p}`)
}

// ---------------------------------------------------------------------------
// 4b. the share surface: what a link looks like when it is pasted
// ---------------------------------------------------------------------------
//
// These are the fields a reader sees in a chat window before deciding whether to click,
// and every one of them was either absent or wrong on all 17,116 pages until this
// check existed:
//
//   * `twitter:card = summary_large_image` with no image. That is a claim about a large
//     card that does not exist; the platforms fall back to a bare text card, so the tag
//     was strictly worse than `summary`.
//   * `og:locale` set to `en` rather than `en_GB`. The field wants
//     language_TERRITORY, and a value a platform cannot resolve is one it ignores.
//   * `og:locale:alternate` missing entirely, so a platform had one locale to offer a
//     reader who speaks another.
//   * no icon, so every tab and every bookmark showed a default globe.
//
// The check is on one page per locale rather than all of them, because the head is
// assembled by one layout and a per-page loop would re-read 17,116 files to learn
// nothing new. What it does check on every page is that the image *exists*.

{
  const cardFiles = [
    'public/og/card.png',
    'public/icons/icon-192.png',
    'public/icons/icon-512.png',
    'public/icons/apple-touch-icon.png',
    'public/icons/favicon-32.png',
    'public/favicon.ico',
    'public/site.webmanifest'
  ]
  for (const f of cardFiles) {
    if (!existsSync(join(root, f))) fail(`${f} is referenced by every page's head but is not in the build`)
    else if (!existsSync(join(dist, f.replace(/^public\//, '')))) {
      warn(`${f} exists but did not reach dist — check public/ is being copied`)
    }
  }

  const sampled = ['ru', 'en', 'tg', 'uz', 'ar'].map((l) => byPath.get(`/${l}/`)).filter(Boolean)
  for (const page of sampled) {
    const src = readFileSync(page.file, 'utf8')
    const has = (needle) => src.includes(needle)
    const problems = []
    if (!has('property="og:image"')) problems.push('og:image')
    if (!has('property="og:image:width"')) problems.push('og:image:width')
    if (!has('property="og:image:height"')) problems.push('og:image:height')
    if (!has('property="og:image:alt"')) problems.push('og:image:alt')
    if (!has('name="twitter:image"')) problems.push('twitter:image')
    if (!has('property="og:locale:alternate"')) problems.push('og:locale:alternate')
    if (!has('rel="manifest"')) problems.push('manifest')
    if (!has('rel="apple-touch-icon"')) problems.push('apple-touch-icon')
    if (!has('rel="icon"')) problems.push('icon')
    if (!has('name="theme-color"')) problems.push('theme-color')

    const ogLocale = (src.match(/property="og:locale" content="([^"]+)"/) ?? [])[1]
    if (!ogLocale) problems.push('og:locale')
    else if (!/^[a-z]{2}_[A-Z]{2}$/.test(ogLocale)) {
      problems.push(`og:locale is "${ogLocale}", which is not language_TERRITORY`)
    }

    // A large-image card with no image is the specific combination that lies.
    const card = (src.match(/name="twitter:card" content="([^"]+)"/) ?? [])[1]
    if (card === 'summary_large_image' && !has('name="twitter:image"')) {
      problems.push('summary_large_image with no image')
    }

    if (problems.length) fail(`${page.path}: share surface is missing or wrong — ${problems.join(', ')}`)
  }

  // The card itself must be a real PNG at the size the platforms crop to.
  const cardPath = join(dist, 'og', 'card.png')
  if (existsSync(cardPath)) {
    const buf = readFileSync(cardPath)
    const isPng = buf.length > 24 && buf[0] === 0x89 && buf.subarray(1, 4).toString('ascii') === 'PNG'
    if (!isPng) fail('og/card.png is not a PNG; several platforms refuse SVG for og:image')
    if (buf.length > 300 * 1024) {
      fail(`og/card.png is ${(buf.length / 1024).toFixed(0)} KB; a card over about 300 KB is often dropped by the platform before it is fetched`)
    }
    const width = buf.readUInt32BE(16)
    const height = buf.readUInt32BE(20)
    if (width !== 1200 || height !== 630) fail(`og/card.png is ${width}x${height}; 1200x630 is the size every platform crops to`)
    console.log(`og card: ${width}x${height}, ${(buf.length / 1024).toFixed(1)} KB`)
  }

  // Organization carries a logo, or it is ineligible for anything rendered from it.
  {
    const src = readFileSync(byPath.get('/en/').file, 'utf8')
    const m = src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
    if (m) {
      const parsed = JSON.parse(m[1])
      const org = (parsed['@graph'] ?? []).find((n) => n['@type'] === 'Organization')
      if (!org) fail('no Organization node in the JSON-LD')
      else if (!org.logo) fail('Organization has no logo, which is required for it to be rendered')
      else {
        const logoPath = new URL(org.logo.url ?? org.logo, SITE_ORIGIN_FALLBACK).pathname
        if (!existsSync(join(dist, logoPath))) fail(`Organization logo points at ${logoPath}, which was not built`)
      }
    }
  }

  // A 404, per locale, that links onward. Pages' own default has nowhere to go.
  for (const l of LOCALE_SET) {
    const f404 = byPath.get(`/${l}/404/`)
    if (!f404) { fail(`/${l}/404/ was not built`); continue }
    const src = readFileSync(f404.file, 'utf8')
    const links = (src.match(/<a\s[^>]*href="\/[^"]*"/g) ?? []).length
    if (links < 5) fail(`/${l}/404/ has ${links} links; a dead end is what a 404 is for`)
    if (!/name="robots" content="noindex/.test(src)) fail(`/${l}/404/ is indexable`)
  }
}

// ---------------------------------------------------------------------------
// 5. the claim surface
// ---------------------------------------------------------------------------

// Translation coverage on the claim surface.
//
// "The site has five languages" and "five languages are written" are separate claims and
// the project conflated them. A Russian page with an English evidence block reads as a
// verification claim made somewhere else, by someone, in a language the reader cannot
// check — which is the specific thing this site exists to argue against.
//
// So this looks at the actual rendered text of the place pages, in each locale, for the
// sentences that carry the claim. Not for "some English is present", which every page
// legitimately has in its URLs and its place names, but for the specific sentences.
{
  const { coverage } = await import('../../src/lib/strings.mjs')
  const cov = coverage()
  console.log('translation coverage on the claim surface:')
  for (const [locale, c] of Object.entries(cov)) {
    const share = Math.round(c.share * 100)
    console.log(`  ${locale}  ${c.translated}/${c.total}  ${share}%${locale === 'en' ? '  (source language)' : ''}`)
  }

  const CYRILLIC = /[\u0400-\u04ff]/
  const ARABIC = /[\u0600-\u06ff]/
  for (const locale of LOCALE_SET) {
    // A sample, not all 1,642: the claim sentences are rendered by one template, so a
    // sample of pages establishes the template is localised and a full scan would cost
    // 17,000 reads to learn the same thing.
    const pages = html.filter((h) => h.path.startsWith(`/${locale}/`) && /\/\d{4}\/$/.test(h.path)).slice(0, 8)
    if (!pages.length) continue
    let englishClaims = 0
    for (const page of pages) {
      const src = readFileSync(page.file, 'utf8')
      const dl = src.match(/<dl[^>]*class="[^"]*evidence[^"]*"[^>]*>([\s\S]*?)<\/dl>/)
      if (!dl) continue
      const text = dl[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      const looksEnglish = /\b(the|and|with|against|which|where|that|this|are|is|for|each|per|published|times|places)\b/i.test(text)
      if (looksEnglish) englishClaims++
    }
    if (englishClaims > 0) {
      fail(`${locale}: ${englishClaims} of ${pages.length} sampled place pages carry an English evidence block — the claim is not in the reader's language`)
    }

    // And the script check, which catches the case where a translation is present but
    // in the wrong script — a Russian sentence rendered in Latin letters would pass the
    // "is it English" test.
    const wantScript = locale === 'ru' || locale === 'tg' || locale === 'uz' ? CYRILLIC : locale === 'ar' ? ARABIC : null
    if (wantScript) {
      let wrongScript = 0
      for (const page of pages) {
        const src = readFileSync(page.file, 'utf8')
        const dl = src.match(/<dl[^>]*class="[^"]*evidence[^"]*"[^>]*>([\s\S]*?)<\/dl>/)
        if (!dl) continue
        const text = dl[1].replace(/<[^>]+>/g, ' ')
        if (!wantScript.test(text)) wrongScript++
      }
      if (wrongScript > 0) {
        fail(`${locale}: ${wrongScript} sampled evidence blocks carry no ${locale === 'ar' ? 'Arabic' : 'Cyrillic'} text at all`)
      }
    }
  }
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// English left inside a translated page's own sentences
// ---------------------------------------------------------------------------
//
// The month page answered
//
//   октябрь 2026 in Almaty: Фаджр 04:31, … Иша 18:53 on the 01th.
//
// on 8,210 addresses. The prayer names were translated. The numbers were right. The script
// was correct. The strings table read 100% in all four non-English locales. And the
// sentence was not Russian, because the words carrying the grammatical weight were never a
// string at all — they were a template literal in the page, and nothing in this file looked
// at a template literal.
//
// So: narrow on purpose. The whole visible text of a page cannot be scanned for English,
// because Latin text is legitimate on every locale — the brand, GeoNames transliterations,
// and the authority's own name. This looks only at the answer sentence and the table
// caption, where the only Latin text should be a place name, a timezone identifier, or a
// method name.
//
// **The method-name exemption is deliberate and it is why the number is trustworthy.** The
// authority's own name is Latin on every locale by design, and it contains English function
// words — "Spiritual Administration of Muslims **of** Kazakhstan". Without the exemption
// the check reported 132 pages: 95 real, and 37 that were fully translated. A count that
// overstates the problem by 40% cannot be used to tell whether progress is being made, and
// a check that cries wolf gets switched off.
//
// What is *not* exempted is the 95. Those are the method pages, still monolingual, and
// `wiki/11-backlog.md` records them with their strings already written.
//
// Tokens are split on non-alphanumerics rather than matched as substrings, because `\bin\b`
// fires inside path-like identifiers and a stripped proper noun still needs its inner words
// checked in the rest of the sentence.
{
  const ENGLISH_FUNCTION_WORDS = new Set([
    'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
    'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
    'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them',
    'their', 'if', 'then', 'than', 'so', 'such', 'per', 'via', 'about', 'into', 'over',
    'under', 'one', 'two', 'all', 'each', 'every', 'day', 'days', 'month', 'months',
    'year', 'years', 'time', 'times', 'prayer', 'prayers'
  ])

  // Read the registry's own names once, from the built data rather than from source, so the
  // exemption cannot drift from what is actually rendered.
  let methodNames = []
  try {
    const { methodRegistry } = await import('../src/lib/data.mjs')
    methodNames = methodRegistry.map((m) => m.name).filter(Boolean)
  } catch { /* no registry available: the exemption simply does not apply */ }

  /** Remove the authority's own names, longest first so a prefix cannot shadow a longer one. */
  const stripMethodNames = (text) => {
    if (!text) return text
    let out = text
    for (const name of [...methodNames].sort((a, b) => b.length - a.length)) {
      out = out.split(name).join(' ')
    }
    return out
  }

  /**
 * Strip runs of Title-Case words — proper nouns — before looking for English.
 *
 * "Republic of Tyva" contains the word "of"; "Spiritual Administration of Muslims of
 * Russia" contains it twice; a place called "In" is not the English preposition. No list is
 * needed to know a capitalised run is a name, and no list can be kept in sync with 1,642
 * places, 131 regions and five locales' spellings. Stripping first is simpler and accurate.
 */
const TITLE_CASE_RUN = /\b[A-Z][\w'’-]*(?:\s+(?:of|the|and|de|du|da|al|el|le|la|van|von|bin|ibn)\s+[A-Z][\w'’-]*)+/g

const englishIn = (text) => {
    if (!text) return []
    const tokens = stripMethodNames(text.replace(TITLE_CASE_RUN, ' '))
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
    return [...new Set(tokens.filter((t) => ENGLISH_FUNCTION_WORDS.has(t)))]
  }

  const offenders = []
  let checked = 0
  let exempted = 0
  for (const [p, texts] of prose) {
    if (!/^\/(ru|tg|uz|ar)\//.test(p)) continue
    checked++
    const hadMethodName = methodNames.some((n) => (texts.answer ?? '').includes(n) || (texts.caption ?? '').includes(n))
    if (hadMethodName) exempted++
    const words = [...englishIn(texts.answer), ...englishIn(texts.caption)]
    if (words.length) offenders.push({ path: p, words: [...new Set(words)], ...texts })
  }

  console.log(`english inside a translated page's answer or caption: ${offenders.length} of ${checked} translated pages`)
  console.log(`  ${exempted} of them carry the authority's own Latin name, which is exempt by design`)
  for (const o of offenders.slice(0, 6)) {
    console.log(`  ${o.path}  —  ${o.words.join(', ')}`)
    if (o.answer) console.log(`      answer : ${o.answer.slice(0, 120)}`)
    if (o.caption) console.log(`      caption: ${o.caption.slice(0, 120)}`)
  }
  if (offenders.length) {
    failMore(offenders.length)
    console.log('  this is a template literal in a page, not a missing string, so the coverage report above is 100% and still wrong')
  }
}

// The notes, per language.
//
// Three things, and each one is a way the translation can look finished and be wrong.
//
// 1. `inLanguage` in the Article markup must be the language the note was *written* in,
//    not the language of the address. These differ by design — a Russian page may carry
//    an English note — and conflating them makes the markup claim a translation is an
//    original, which is the specific falsehood a reader cannot check.
//
// 2. A page carrying a translation must say so, visibly. The claim strings are
//    localised and the notes are now translated too, so a missing notice is not a
//    missing translation — it is a correct translation presented as an original.
//
// 3. Where a locale has no translation, the note must fall back to English *and* the
//    index above it must have said so. A silent fallback is the failure this whole
//    change was made to end, so it is the failure that gets checked.
{
  const notesDir = join(root, 'src', 'content', 'notes')
  const noteFiles = readdirSync(notesDir).filter((f) => f.endsWith('.md'))

  /** `{ locale, slug, writtenIn, hasTranslation }` from the filenames and frontmatter. */
  const notes = noteFiles.map((f) => {
    const m = f.match(/^([a-z]{2})--(.+)\.md$/)
    const src = readFileSync(join(notesDir, f), 'utf8')
    const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    const declared = fm ? (fm[1].match(/^locale:\s*(\S+)/m) ?? [])[1] : null
    return { file: f, locale: m?.[1], slug: m?.[2], writtenIn: declared ?? m?.[1], fm: fm?.[1] ?? '' }
  })

  const slugs = [...new Set(notes.map((n) => n.slug))]
  console.log(`notes: ${slugs.length} notes, ${notes.length} files`)

  for (const locale of LOCALE_SET) {
    let translated = 0
    let borrowed = 0
    for (const slug of slugs) {
      const own = notes.find((n) => n.locale === locale && n.slug === slug)
      const fallback = notes.find((n) => n.locale === 'en' && n.slug === slug)
      const chosen = own ?? fallback
      if (!chosen) {
        fail(`/blog/${slug}: no English original, so there is nothing to fall back to at any locale`)
        continue
      }
      const isBorrowed = !own

      const page = html.find((h) => h.path === `/${locale}/blog/${slug}/`)
      if (!page) {
        fail(`/${locale}/blog/${slug}/ was not built`)
        continue
      }
      const src = readFileSync(page.file, 'utf8')

      // 1. inLanguage
      const inLanguage = src.match(/"inLanguage"\s*:\s*"([a-z]{2})"/)?.[1]
      if (inLanguage !== chosen.writtenIn) {
        fail(`/${locale}/blog/${slug}/: Article inLanguage is "${inLanguage}" but the note is written in "${chosen.writtenIn}"`)
      }

      // 2. a borrowed note says so
      if (isBorrowed) {
        borrowed++
        const notice = src.match(/<p class="translation"[^>]*>([\s\S]*?)<\/p>/)
        if (!notice) {
          fail(`/${locale}/blog/${slug}/: this is a translation from ${chosen.writtenIn} and the page does not say so`)
        } else {
          // The notice has to be in the reader's language, not just present. A notice
          // reading "Translated from English." on a Russian page satisfies the tag and
          // nothing else.
          const text = notice[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
          const wantScript = locale === 'ar'
            ? /[؀-ۿ]/.test(text)
            : locale === 'en'
              ? !/[Ѐ-ӿ]/.test(text)
              : /[Ѐ-ӿ]/.test(text)
          if (!wantScript) {
            fail(`/${locale}/blog/${slug}/: the translation notice is present but not in ${locale}`)
          }
        }
      } else {
        translated++
        if (/class="translation"/.test(src)) {
          fail(`/${locale}/blog/${slug}/: carries a translation notice, but this locale has its own version`)
        }
      }
    }
    console.log(`  ${locale}  ${translated} in own language, ${borrowed} in English with a notice`)
  }

  // 3. An index that lists English titles under a Russian heading teaches the reader
  //    the Russian section is empty before they read a word of it.
  //
  //    The expected count is per locale, not the total number of English notes. The
  //    first version counted every `en` file and therefore demanded a disclosure line
  //    on locales that have all four translations — and the line correctly does not
  //    render there, because there is nothing borrowed to disclose. The check would
  //    have failed every fully-translated locale, which is the state this whole change
  //    was made to reach.
  for (const locale of LOCALE_SET) {
    if (locale === 'en') continue
    const index = html.find((h) => h.path === `/${locale}/blog/`)
    if (!index) continue
    const src = readFileSync(index.file, 'utf8')

    const borrowedHere = slugs.filter((slug) => !notes.some((n) => n.locale === locale && n.slug === slug)).length
    const listed = src.match(/<p class="borrowed">([\s\S]*?)<\/p>/)

    if (borrowedHere === 0) {
      if (listed) {
        fail(`/${locale}/blog/: says some notes are in another language, but all ${slugs.length} exist in ${locale}`)
      }
      continue
    }
    if (!listed) {
      fail(`/${locale}/blog/: ${borrowedHere} of ${slugs.length} notes are in English and the index does not say so`)
      continue
    }
    const text = listed[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    if (locale === 'ar' ? !/[؀-ۿ]/.test(text) : !/[Ѐ-ӿ]/.test(text)) {
      fail(`/${locale}/blog/: the "borrowed notes" line is not in ${locale}`)
    }
  }
}

// Colour contrast, in both schemes.
//
// This exists because of a bug no other check could see. The page declared
// `<meta name="color-scheme" content="light dark">` and the stylesheet declared
// `color-scheme: light dark` — and then set no colours at all. `color-scheme` is not a
// request, it is a statement to the user agent: it tells the browser the page supports
// both themes, so in a dark-mode browser the UA paints a dark canvas behind the content,
// and because no `color` was ever set, every element keeps the UA default of black.
// Black text on a black page, on all 17,122 addresses, for every reader whose system is
// in dark mode.
//
// The build passed. The HTML was valid, the stylesheet parsed, every URL resolved, the
// sitemap agreed with the head. It is not a defect any of those can express, because it
// is a defect in the relationship between a declaration and the absence of the thing it
// promises.
//
// So this reads the built stylesheet, resolves the tokens for both schemes, and computes
// the contrast ratio of body text against body background. A page that declares support
// for both has to define both.
{
  const astroDir = join(dist, '_astro')
  let css = ''
  try {
    for (const name of readdirSync(astroDir)) {
      if (name.endsWith('.css')) css += readFileSync(join(astroDir, name), 'utf8')
    }
  } catch { /* no bundled css: inline styles only */ }

  // Component-scoped styles are inlined per page, so the global sheet is not the whole
  // story — but every token is declared in it, which is what this reads.
  const homePage = readFileSync(byPath.get('/en/').file, 'utf8')
  const inline = [...homePage.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
  const all = `${css}\n${inline}`

  /** `#rgb` / `#rrggbb` -> [r,g,b] */
  const rgb = (hex) => {
    let h = hex.slice(1)
    if (h.length === 3) h = h.split('').map((c) => c + c).join('')
    if (h.length !== 6) return null
    const n = parseInt(h, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }

  /** WCAG relative luminance. */
  const lum = ([r, g, b]) =>
    [r, g, b]
      .map((c) => c / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0)

  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  /**
   * Read one `--token`, from `:root` or from the dark media query.
   *
   * The media query is located by brace matching rather than by a regex running to a
   * closing newline. The first version used a regex ending in `\n}`, which assumes the
   * block closes on its own line — true of the source, false of the minified bundle,
   * which the build emits as two lines in total. So the dark scheme read as "no tokens
   * declared", the check failed, and it was right to fail about *something* and wrong
   * about what: the tokens are there, at
   * `@media (prefers-color-scheme:dark){:root{--bg:#0d1524;--fg:#e6edf6;…}}`.
   *
   * A verifier that reports a defect which is not present is worse than one that misses
   * one, because the first thing anyone does with it is go and look.
   */
  const mediaBlock = (() => {
    const at = all.search(/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/)
    if (at < 0) return null
    const open = all.indexOf('{', at)
    if (open < 0) return null
    let depth = 0
    for (let i = open; i < all.length; i++) {
      if (all[i] === '{') depth++
      else if (all[i] === '}') {
        depth--
        if (depth === 0) return all.slice(open, i + 1)
      }
    }
    return null
  })()

  const token = (name, dark) => {
    const body = dark ? mediaBlock : all.match(/:root\s*\{([\s\S]*?)\}/)?.[1]
    if (!body) return null
    const hit = body.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})`))
    return hit ? rgb(hit[1]) : null
  }

  const declaresBoth = /color-scheme:\s*light\s+dark/.test(all)

  console.log(`contrast${declaresBoth ? ' — the page declares "light dark", so both schemes are checked' : ''}:`)
  for (const [label, dark] of [['light', false], ['dark', true]]) {
    const bg = token('bg', dark)
    const fg = token('fg', dark)
    const muted = token('muted', dark)

    if (!bg || !fg) {
      // A missing token is the bug, not a nuance: without it the UA supplies a default,
      // and the UA-supplied default is chosen against a canvas it also supplied.
      if (declaresBoth) {
        fail(`the stylesheet declares color-scheme "light dark" but defines no --bg/--fg for the ${label} scheme — the UA will paint a canvas behind text coloured by its own default`)
      } else {
        console.log(`  ${label}: no --bg/--fg tokens; the UA supplies both`)
      }
      continue
    }

    const bodyRatio = ratio(fg, bg)
    const mutedRatio = muted ? ratio(muted, bg) : null
    console.log(
      `  ${label}: body ${bodyRatio.toFixed(2)}:1${bodyRatio >= 4.5 ? '' : '  BELOW 4.5:1'}` +
      (mutedRatio ? `, muted ${mutedRatio.toFixed(2)}:1${mutedRatio >= 4.5 ? '' : '  BELOW 4.5:1'}` : '')
    )

    if (bodyRatio < 4.5) {
      fail(`${label} scheme: body text is ${bodyRatio.toFixed(2)}:1 against its background, under the 4.5:1 floor for text`)
    }
    if (mutedRatio != null && mutedRatio < 4.5) {
      fail(`${label} scheme: muted text is ${mutedRatio.toFixed(2)}:1 against its background, under 4.5:1 — and --muted colours every evidence caption on every place page`)
    }
  }
}

// FAQPage was retired as a rich result on 7 May 2026; emitting it now earns nothing.
for (const [path, types] of jsonLdTypes) {
  if (types.has('FAQPage')) fail(`${path}: FAQPage markup, retired 2026-05-07`)
}

// Mojibake: UTF-8 that was read as cp1252 and written back.
//
// This shipped, twice, in two different places.
//
// The method registry's Russian and Kazakh names were `Ð”ÑƒÑ…Ð¾Ð²Ð½Ð¾Ðµ` in the footer
// of all 17,121 pages. That survived every earlier check because none of them looked at
// text — hreflang, canonical, orphan, budget and share-surface all passed while four
// languages printed garbage, which is the argument for a check that is not about
// structure.
//
// The second run of this check found 651 more pages, and every one was a false
// positive: `Berëza` and `Kuşadası` are correct spellings with real diacritics, and a
// blanket Latin-1 ban cannot tell them from `Ð”`. So the test is not a character class.
// It is the actual repair, applied and inspected: a string is damaged if re-encoding it
// as cp1252 and decoding the result as UTF-8 produces valid Cyrillic — which no string
// containing genuine diacritics can do, because they do not come from UTF-8 bytes.
{
  const CP1252 = new Map([
    [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85],
    [0x2020, 0x86], [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A],
    [0x2039, 0x8B], [0x0152, 0x8C], [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92],
    [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
    [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B], [0x0153, 0x9C],
    [0x017E, 0x9E], [0x0178, 0x9F]
  ])

  /** Does this text carry the fingerprint of UTF-8 read as cp1252? */
  const damaged = (s) => {
    let run = 0
    let best = 0
    for (const ch of s) {
      const n = ch.codePointAt(0)
      // U+00C0-U+00FF and U+2010-U+2027 are where a UTF-8 byte lands when read as
      // cp1252. Two in a row is the signal; a single one is an accent.
      if ((n >= 0x00c0 && n <= 0x00ff) || (n >= 0x2010 && n <= 0x2027) || CP1252.has(n)) {
        run++
        if (run > best) best = run
      } else run = 0
    }
    if (best < 2) return false
    // Confirm rather than infer: the recovery must produce clean Cyrillic.
    const bytes = [...s].map((ch) => {
      const n = ch.codePointAt(0)
      return CP1252.get(n) ?? (n < 256 ? n : 0x3f)
    })
    const out = Buffer.from(bytes).toString('utf8')
    return !out.includes('\uFFFD') && /[\u0400-\u04ff]/.test(out)
  }

  // Text nodes and attribute values, which is where a name can hide: JSON-LD, the
  // visible table, a title. Stripping tags first means the check reads what a reader
  // reads rather than what the markup incidentally contains.
  const offenders = new Map()
  for (const { file, path } of html) {
    const src = readFileSync(file, 'utf8')
    const haystack = [
      ...src.matchAll(/"((?:name|alternateName|description|headline|caption)"\s*:\s*)("(?:[^"\\]|\\.)*")/g),
      ...src.matchAll(/<title>([\s\S]*?)<\/title>/g),
      ...src.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g),
      ...src.matchAll(/<th[^>]*>([^<]*)<\/th>/g)
    ].map((m) => m[2] ?? m[1]).filter(Boolean)
    for (const t of haystack) {
      if (damaged(t.replace(/\\"/g, '"'))) {
        offenders.set(path, t.slice(0, 90))
        break
      }
    }
  }
  if (offenders.size) {
    for (const [path, sample] of [...offenders].slice(0, 6)) {
      fail(`${path}: mojibake — ${JSON.stringify(sample)}; UTF-8 was read as cp1252`)
    }
    if (offenders.size > 6) fail(`…and ${offenders.size - 6} more pages with the same damage`)
  }
  console.log(`mojibake check: ${offenders.size} pages damaged (of ${html.length}; diacritics in Berëza and Kuşadası are not damage)`)
}

// A schedule table is the claim surface: it is where a number is presented as the
// answer, so a page carrying one must carry the evidence beside it, with a figure in
// it. Pages without a schedule table are exempt — a blog post's markdown table or a
// method page's parameter table are not accuracy claims.
let scheduleProblems = 0
let evidenceProblems = 0
for (const { path } of html) {
  const s = structure.get(path)
  if (!s.isSchedule) continue
  if (!s.evidencePresent) {
    if (evidenceProblems++ < 6) warn(`${path}: schedule table with no evidence block`)
  } else if (s.evidenceDeclared === 'none') {
    // A page that states outright that it quotes no figure has answered the question.
    if (evidenceProblems++ < 6) warn(`${path}: declares data-evidence="none" yet still shows a schedule table`)
  } else if (s.evidenceDeclared !== 'measured') {
    if (evidenceProblems++ < 6) warn(`${path}: evidence block does not declare data-evidence`)
  } else if (!s.evidenceHasDigit) {
    if (evidenceProblems++ < 6) warn(`${path}: declares data-evidence="measured" but quotes no figure`)
  }
    // The answer sentence must be present and above the table. Except on a notes
    // article, where the prose leads and a table appears mid-argument; there the rule
    // would demand an abstraction no article can satisfy.
    const isNotes = /\/blog\//.test(path)
    if (!isNotes) {
      if (s.answerAt === -1) { if (scheduleProblems++ < 6) fail(`${path}: schedule table with no answer sentence above it`) }
      else if (s.answerAt > s.tableAt) fail(`${path}: answer sentence comes after the table`)
    }
  }
if (evidenceProblems > 6) warnMore(evidenceProblems - 6)
if (scheduleProblems > 6) failMore(scheduleProblems - 6)

// Every page needs exactly one h1.
let h1Problems = 0
let longH1 = 0
for (const [path, s] of structure) {
  if (s.h1Count === 0) { if (h1Problems++ < 8) fail(`${path}: no h1`) }
  else if (s.h1Count > 1) fail(`${path}: ${s.h1Count} h1 elements`)
  if (s.h1 && s.h1.length > 120) { if (longH1++ < 5) warn(`${path}: h1 is ${s.h1.length} characters — ${s.h1.slice(0, 80)}…`) }
}

// The root must not compete for its own country's queries.
if (!metaRobots.get('/')?.includes('noindex')) fail('/ is indexable; it is a language selector')

// ---------------------------------------------------------------------------
// 6. robots.txt
// ---------------------------------------------------------------------------

{
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8')
  if (!robots.includes('Sitemap:')) fail('robots.txt advertises no sitemap')
  if (/Disallow:\s*\/\*\?/.test(robots)) {
    fail('robots.txt disallows query strings — this site has none, so it only signals a modelling mistake')
  }
  if (!/Sitemap: https?:\/\//.test(robots)) fail('robots.txt sitemap line is not an absolute URL')
}

// ---------------------------------------------------------------------------
// 7. lastmod is not in the future
// ---------------------------------------------------------------------------

{
  const src = readFileSync(join(dist, 'sitemap-0.xml'), 'utf8')
  const now = Date.now() + 2 * 24 * 3600 * 1000
  let future = 0
  let min = null
  let max = null
  const re = /<lastmod>([^<]+)<\/lastmod>/g
  let m
  while ((m = re.exec(src)) !== null) {
    const t = Date.parse(m[1])
    if (Number.isNaN(t)) { fail(`sitemap: unparseable lastmod ${m[1]}`); continue }
    if (t > now) future++
    if (min === null || t < min) min = t
    if (max === null || t > max) max = t
  }
  if (future) fail(`sitemap: ${future} lastmod values are in the future`)
  console.log(`lastmod range: ${new Date(min).toISOString().slice(0, 10)} .. ${new Date(max).toISOString().slice(0, 10)}`)
  if (max - min < 86400 * 30) {
    // A uniform lastmod is only suspicious once the site has existed long enough to
    // have varied. On a build older than a month, one date for everything is the
    // signature of a field nobody sets; on a site that is four days old it is the
    // truth. Comparing against the content's own age is what separates the two.
    const { statSync } = await import('node:fs')
    let oldest = Infinity
    for (const f of [
      join(root, 'site.config.mjs'),
      join(root, 'src', 'content', 'notes'),
      join(root, 'site', 'data', 'accuracy.json')
    ]) {
      try {
        const s = statSync(f)
        oldest = Math.min(oldest, s.mtimeMs)
      } catch { /* a file that is not there cannot make the site young */ }
    }
    const ageDays = Number.isFinite(oldest) ? (Date.now() - oldest) / 86400000 : 0
    if (ageDays > 30) {
      fail(`every lastmod is the same day, and the site is ${Math.round(ageDays)} days old — the field carries no signal`)
    } else {
      warn(`every lastmod is the same day, which is expected: the site is ${Math.round(ageDays)} days old`)
    }
  }
}

// ---------------------------------------------------------------------------
// 8. the host's limits
// ---------------------------------------------------------------------------
//
// Cloudflare Pages accepts 20,000 files per deployment on the Free plan and 100,000 on
// paid, and times a build out at 20 minutes. Both are checked here rather than
// discovered at deploy time, because a failed upload happens after the whole site has
// been generated and yields nothing usable.
//
// This check is what makes MONTH_ARCS safe to edit. The file count is a product of the
// place count, the locale count and the month arc, none of which any single page knows
// about; without a check, raising `next` from 0 to 1 adds 8,210 files and the build
// still succeeds.

{
  const { DEPLOY } = await import('../../site.config.mjs')
  const budget = DEPLOY.maxFiles - DEPLOY.reserveFiles
  const count = walkCount(dist)
  const pct = Math.round((count / DEPLOY.maxFiles) * 100)
  console.log(`deploy budget: ${count} files against ${DEPLOY.maxFiles} (${pct}%), reserve ${DEPLOY.reserveFiles}, usable ${budget}`)
  if (count > budget) {
    fail(`the deployment would carry ${count} files, over the ${budget} usable against Cloudflare Pages' ${DEPLOY.maxFiles}-file Free limit — the upload would fail`)
  } else if (count > DEPLOY.maxFiles) {
    fail(`the deployment would carry ${count} files, over Cloudflare Pages' ${DEPLOY.maxFiles}-file Free limit`)
  }
  // Growth, counted the way the arc actually behaves.
  //
  // With `next: 0` the month set is *stable*, not growing: when October rolls to
  // November the October pages leave and the November pages arrive, so the count is
  // the same. Growth comes only from `archiveYears`, where each build adds one more
  // month to the back of every city's arc. An earlier version of this check modelled
  // growth as places x locales per month regardless of the arc and reported that the
  // site had zero headroom, which was false and would have been fixed by deleting
  // pages rather than by correcting the arithmetic.
  const { places } = await import('../../src/lib/data.mjs').catch(() => ({ places: [] }))
  const { MONTH_ARCS } = await import('../../site.config.mjs')
  if (places.length && MONTH_ARCS.archiveYears > 0) {
    const perMonth = places.length * LOCALE_SET.length * MONTH_ARCS.archiveYears
    const monthsLeft = Math.floor((DEPLOY.maxFiles - count) / perMonth)
    console.log(`growth: ${perMonth} files per month added to the archive, ${monthsLeft} months of headroom`)
    if (monthsLeft < 3) {
      fail(`only ${monthsLeft} months of headroom at ${perMonth} files per month; every build adds that many while MONTH_ARCS.archiveYears is ${MONTH_ARCS.archiveYears}`)
    }
  } else {
    console.log('growth: none — the month set is stable, so the file count does not grow with the calendar')
  }
}

// ---------------------------------------------------------------------------
// 9. the machine-readable layer exists and is not JSON
// ---------------------------------------------------------------------------

for (const [path, targets] of links) {
  for (const href of targets) {
    if (/\.json$/.test(href) && href.startsWith('/')) fail(`${path}: links to JSON at ${href}; JSON is not an indexable file type`)
  }
}
{
  // One export per country per year, and it must cover every place in that country for
  // every day of the year — a country file that quietly holds half its places is the
  // failure mode of grouping, and nothing else in the build would notice.
  const { places } = await import('../../site/data/places.json', { with: { type: 'json' } }).catch(() => ({ places: null }))
  const year = new Date().getUTCFullYear()
  for (const country of ['kazakhstan', 'russia', 'kyrgyzstan', 'uzbekistan', 'tajikistan']) {
    const file = join(dist, 'data', country, `${year}.csv`)
    if (!existsSync(file)) { fail(`/data/${country}/${year}.csv is missing`); continue }
    const lines = readFileSync(file, 'utf8').trim().split('\n')
    const header = lines.find((l) => l.startsWith('place_id,'))
    if (!header) { fail(`/data/${country}/${year}.csv has no header row`); continue }
    if (!/date,weekday,fajr,sunrise,dhuhr,asr,maghrib,isha/.test(header)) {
      fail(`/data/${country}/${year}.csv header is wrong: ${header}`)
    }
    const days = lines.filter((l) => /^\d+,/.test(l))
    const expected = (places ?? []).filter((p) => p.countrySlug === country).length * 365
    if (places && days.length !== expected) {
      fail(`/data/${country}/${year}.csv has ${days.length} rows, expected ${expected} for its ${(places ?? []).filter((p) => p.countrySlug === country).length} places`)
    }
  }
  const xmlFile = join(dist, 'data', 'kazakhstan', `${year}.xml`)
  if (!existsSync(xmlFile)) fail('the XML export is missing')
  else {
    const xml = readFileSync(xmlFile, 'utf8')
    if (xml.includes('xmlns=')) fail('the XML export declares a namespace; schema.org defines neither prayerTimes nor day')
  }
}

console.log('')
for (const w of warnings) console.log(`WARN  ${w}`)
for (const f of failures) console.log(`FAIL  ${f}`)
console.log('')
console.log(`${failureCount} failures, ${warningCount} warnings, ${html.length} pages`)

process.exit(failureCount ? 1 : 0)
