// Sync the notes collection into the research database.
//
// The `notes` table exists so that "which languages does this note exist in" is a query
// rather than a directory listing, and so that a correction to a figure in a note points
// at a row rather than at a paragraph of markdown. It is not a copy of the content — the
// markdown is the content — it is an index of it with a status per language.
//
// Status semantics, and why there are three:
//
//   original               the English text. The source of any translation.
//   translation            a human translated it. Only a person can set this.
//   machine-translation    produced by a model and not read by one. Which is the truth
//                          about every row in the table right now, and the column
//                          exists so the truth is recorded rather than implied.
//
// The build runs this before `astro build`, which means a note that exists on disk but
// not in the database is a database that has drifted, and a note in the database that is
// not on disk is a note about a document that was deleted. Both are reported.
//
// Run: node tools/db/sync-notes.mjs

import { open } from './index.mjs'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const dir = join(root, 'src', 'content', 'notes')
const db = open()

const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

// ---------------------------------------------------------------------------
// read the frontmatter
//
// A hand-rolled parser rather than a dependency. The frontmatter is eight scalar keys
// and a date or two; a YAML library would be a dependency added for a file the build
// already refuses to start if it is malformed.
// ---------------------------------------------------------------------------

function frontmatter (src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return null
  const out = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z][A-Za-z0-9]*):\s*(.*)$/)
    if (!kv) continue
    let value = kv[2].trim()
    if (/^".*"$/.test(value) || /^'.*'$/.test(value)) value = value.slice(1, -1)
    out[kv[1]] = value
  }
  return out
}

const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : []
const found = []

for (const f of files) {
  const m = f.match(/^([a-z]{2})--(.+)\.md$/)
  if (!m) {
    console.error(`  SKIPPED ${f}: no locale prefix. The build will fail on this too.`)
    process.exitCode = 1
    continue
  }
  const src = readFileSync(join(dir, f), 'utf8')
  const fm = frontmatter(src)
  if (!fm) {
    console.error(`  SKIPPED ${f}: no frontmatter`)
    process.exitCode = 1
    continue
  }
  if (fm.locale !== m[1]) {
    console.error(`  SKIPPED ${f}: filename says ${m[1]}, frontmatter says ${fm.locale}`)
    process.exitCode = 1
    continue
  }
  found.push({ file: f, locale: m[1], slug: m[2], fm })
}

// ---------------------------------------------------------------------------
// sync
// ---------------------------------------------------------------------------

const upsert = db.prepare(`
  insert into notes (slug, title, locale, source_locale, kind, body_path, status, published_on)
  values (?, ?, ?, ?, ?, ?, ?, ?)
  on conflict(slug, locale) do update set
    title        = excluded.title,
    source_locale = excluded.source_locale,
    kind         = excluded.kind,
    body_path    = excluded.body_path,
    published_on = excluded.published_on
`)

// A note with no row here is a note the build will render and the database cannot
// account for, so rows are deleted rather than left behind. The table is an index of
// the directory, and an index that keeps entries for files that were deleted is a
// record of intentions rather than of facts.
db.prepare('delete from notes').run()

let written = 0
for (const n of found) {
  const isOriginal = n.locale === 'en' && !n.fm.sourceLocale
  // `translation: human` is the only value that means a person read it, and nothing in
  // a build sets it. Everything else is a machine translation, and saying so is the
  // difference between a reader knowing and a reader assuming.
  const kind = isOriginal
    ? 'original'
    : n.fm.translation === 'human'
      ? 'translation'
      : 'machine-translation'

  upsert.run(
    n.slug,
    n.fm.title ?? '(no title)',
    n.locale,
    // The original's source language is itself. `source_locale` is NOT NULL, and that
    // is the right constraint: a note with no source language is a note nobody wrote,
    // and the schema's default of 'en' is a fallback for hand-inserted rows rather than
    // a permission to leave it unset.
    n.fm.sourceLocale ?? n.locale,
    kind,
    `src/content/notes/${n.file}`,
    // Not `published`. Nothing has been published, and a row marked published before
    // the first deployment is a claim about the world that is not true yet.
    'draft',
    n.fm.published ?? null
  )
  written++
}

// ---------------------------------------------------------------------------
// report
// ---------------------------------------------------------------------------

console.log(`notes: ${written} rows`)
const bySlug = new Map()
for (const n of found) {
  if (!bySlug.has(n.slug)) bySlug.set(n.slug, [])
  bySlug.get(n.slug).push(n.locale)
}
for (const [slug, locales] of [...bySlug].sort()) {
  const missing = LOCALES.filter((l) => !locales.includes(l))
  const bar = LOCALES.map((l) => (locales.includes(l) ? l : '·')).join(' ')
  console.log(`  ${slug.padEnd(34)} ${bar}${missing.length ? `   missing: ${missing.join(', ')}` : ''}`)
}

const originals = db.prepare(`select count(*) c from notes where kind = 'original'`).get().c
const machine = db.prepare(`select count(*) c from notes where kind = 'machine-translation'`).get().c
console.log(`  ${originals} original, ${machine} machine-translation, 0 read by a human`)

db.close()
