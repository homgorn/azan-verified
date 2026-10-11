import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

/**
 * Blog posts, as a content collection rather than loose files.
 *
 * A schema is enforced because the fields below are the ones a page cannot invent:
 * the date the claim was measured on, and the country it applies to. Without a
 * required `measuredOn`, a post about an accuracy figure can be written today about
 * numbers measured in June, and nothing would catch it.
 *
 * `supersedes` exists because this project's measurements get corrected. A post
 * that has been overtaken says so at the top instead of quietly competing with its
 * replacement for the same query.
 *
 * The language of a post is part of its identity, and it is decided by the filename.
 *
 * Files are named `<locale>--<slug>.md`, and the id is generated from that prefix
 * rather than from the whole filename. Two reasons, and the second is the important one:
 *
 * 1. If the locale were frontmatter only, the URL would need it twice — once in the
 *    path segment and once in the body — and a mismatch between the two produces a
 *    Russian page at a Turkish address, which no test catches unless the test knows
 *    about both.
 *
 * 2. `id` is what `getStaticPaths` puts in `params.slug`. Letting it carry the locale
 *    would make `/ru/blog/ru--worst-field-not-average/` and a separate slug per
 *    language, which is 20 addresses for 4 notes and breaks the hreflang cluster the
 *    site already verifies.
 *
 * So: one slug per note, five addresses, and the id is the slug with a separate,
 * required `locale` field next to it. The English original is `en` with no
 * `sourceLocale`; a translation declares which file it is a translation of, so no
 * reader is ever told a translation is the original.
 */
const notes = defineCollection({
  loader: glob({
    pattern: '**/*.{md,mdx}',
    base: './src/content/notes',
    generateId: ({ entry, base, data }) => {
      const name = entry.replace(/^.*[/\\]/, '').replace(/\.[^.]+$/, '')
      const m = name.match(/^([a-z]{2})--(.+)$/)
      if (!m) {
        // A note without a language prefix is a note whose address nobody can build,
        // and it would surface as a page that exists at one locale and 404s at four.
        // Failing here is the whole reason this function exists.
        throw new Error(
          `note "${name}" has no language prefix. Name it <locale>--<slug>.md — ` +
          `see src/content.config.ts.`
        )
      }
      // The prefix decides the address and the frontmatter decides the language shown
      // to a reader. Two sources for one fact is two chances to disagree, and the
      // disagreement is a Russian note served at a Russian address with an English
      // `<html lang>`, which every other check passes.
      if (data.locale && data.locale !== m[1]) {
        throw new Error(
          `note "${name}": the filename says ${m[1]} and the frontmatter says ` +
          `${data.locale}. They must agree.`
        )
      }
      // The whole stem, `<locale>--<slug>`, and not the slug alone.
      //
      // The loader requires ids to be unique, and one slug has five files. Returning
      // the slug alone collapses all five into one entry per note and astro warns
      // "multiple entries with the same slug"; returning the prefix alone collapses all
      // four notes of a language into one. So the id is the stem, and
      // `src/lib/notes.mjs` strips the prefix when it builds an address — which is the
      // one place that does so, so the URL and the collection cannot disagree about it.
      return name
    }
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(10),
      description: z.string().min(40),
      /** ISO date. Rendered visibly; a reader can see how stale a measurement is. */
      published: z.coerce.date(),
      updated: z.coerce.date().optional(),
      /** Country the post is about, as a code from the registry. */
      country: z.enum(['KZ', 'KG', 'UZ', 'TJ', 'RU']).optional(),
      /** The date the underlying measurement was taken, if the post cites one. */
      measuredOn: z.coerce.date().optional(),
      /** Slug of the post this one corrects or replaces. */
      supersedes: z.string().optional(),
      /**
       * The language, which must agree with the filename prefix. `verify-notes.mjs`
       * checks the two agree; the check lives there rather than here because this
       * schema cannot see the filename, only the data.
       */
      locale: z.enum(['en', 'ru', 'tg', 'uz', 'ar']),
      /**
       * For a translation: the language of the original. Absent on the original.
       *
       * Recorded rather than inferred because "this is a translation" is a claim the
       * reader is entitled to see. A note whose figures were checked against an
       * authority's published timetable is the one document on this site where a
       * reader might reasonably assume they are reading the primary source, and
       * "translated from English" belongs next to the date it was measured.
       */
      sourceLocale: z.enum(['en', 'ru', 'tg', 'uz', 'ar']).optional(),
      /**
       * How the translation was made. `human` is a claim only a person can make, so
       * nothing in a build sets it to that.
       */
      translation: z.enum(['human', 'machine', 'reviewed-machine']).optional(),
      draft: z.boolean().default(false),
      cover: image().optional()
      // `.strict()` rather than the default. Zod strips unknown keys, so a stray
      // frontmatter field is otherwise a silent no-op — a note carrying
      // `sourceLangauge: ru` renders without it and nothing anywhere says so. Strict
      // turns a typo into a build failure, which is the only place a typo belongs.
    }).strict()
})

export const collections = { notes }
