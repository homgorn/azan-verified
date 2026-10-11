// Locating a note by language.
//
// The collection holds one file per language per note, and the address is the same for
// all of them. This is the only place that knows how a file relates to an address, so a
// second implementation of the same rule in a template is a bug waiting to happen — and
// the first version of this was exactly that, with `entry.id` used directly in a URL,
// which would have produced `/ru/blog/ru--worst-field-not-average/`.
//
// Why the id carries the locale even though the address must not: the glob loader
// requires unique ids, and one slug has five files. The stem is the unique id; the
// prefix is parsed off it here, once, and nowhere else. The language is *also* in
// `data.locale`, and `generateId` in `src/content.config.ts` refuses to load a file where
// the two disagree — so parsing the id cannot be wrong, and cross-checking it is still
// worth doing because a parse that cannot be wrong is a parse nobody notices breaking.

/** `<locale>--<slug>` -> `{ locale, slug }`. */
export function splitId (id) {
  const m = String(id).match(/^([a-z]{2})--(.+)$/)
  if (!m) return { locale: null, slug: id }
  return { locale: m[1], slug: m[2] }
}

/**
 * The slug, which is what the address carries.
 *
 * Falls back to `data.locale` for the language and the id for the slug, and complains
 * if the id says something different — because an id that disagrees with the data is
 * how a note ends up at a Russian address with an Arabic `<html lang>`, and every check
 * that looks only at the address passes.
 */
export function readEntry (entry) {
  const { locale, slug } = splitId(entry.id)
  if (entry.data.locale && locale && entry.data.locale !== locale) {
    throw new Error(
      `note "${entry.id}": the id says ${locale} and the frontmatter says ` +
      `${entry.data.locale}. content.config.ts should have refused this file.`
    )
  }
  return { locale: entry.data.locale ?? locale, slug, entry }
}

/**
 * The notes available in one language, newest first.
 *
 * Falls back to English for a note with no translation, and says which notes those are,
 * because a Russian reader landing on an English note with no indication of it concludes
 * the measurement was made in Russian.
 *
 * A partial set is the expected state, not an error: a note translated into Russian and
 * not yet into Arabic is a normal Tuesday, and the fallback is what keeps the address
 * valid. What is not acceptable is a fallback that is silent.
 */
export function notesForLocale (entries, locale) {
  const byKey = new Map()
  for (const e of entries) {
    const r = readEntry(e)
    byKey.set(`${r.locale}::${r.slug}`, r)
  }

  const slugs = [...new Set(entries.map((e) => readEntry(e).slug))]

  return slugs
    .map((slug) => {
      const own = byKey.get(`${locale}::${slug}`)
      const found = own ?? byKey.get(`en::${slug}`)
      if (!found) return null
      return {
        slug,
        entry: found.entry,
        /** True when the reader is seeing something other than their own language. */
        isTranslation: !own && locale !== 'en'
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.entry.data.published.getTime() - a.entry.data.published.getTime())
}

/** Every slug in the collection, in no particular order. */
export function allSlugs (entries) {
  return [...new Set(entries.map((e) => readEntry(e).slug))]
}
