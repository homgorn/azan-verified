# Localisation

Five languages: **ru, en, tg, uz, ar**. Arabic is right-to-left; `dir` is derived from
the locale in one place, so a sixth language is one entry rather than a search for
`=== 'ar'`.

## Where the strings live

| File | What is in it | Who writes it |
|---|---|---|
| `src/lib/strings.mjs` | Every sentence that carries the site's claim, in five languages | a translator, with the numbers visible |
| `src/lib/i18n.mjs` | Prayer names, weekdays, months, headings, interface labels | a translator; short and mechanical |

Two files, not one, because they have different failure modes. `i18n.mjs` holds short
strings where a bad translation is ugly. `strings.mjs` holds the sentences that state
what was measured and what was not, where a bad translation is a false claim.

## The bar for translating `strings.mjs`

One sentence, and it is the whole discipline:

> A reader who does not read English must be able to tell, from this page alone, exactly
> what was measured and what was not.

Concretely, that means a translation may not soften:

- "we checked 3,650 published times at 10 places and the worst field of a day averaged
  1.14 minutes, maximum 3.07"

into anything vaguer, however idiomatic it reads. `meanMinutes`, `worstMinutes` and
`verifiedSpots` are not decoration in that sentence — they are the claim. So they travel
as `{placeholders}` and a missing one is left visible as `{mean}` rather than removed,
because "within {km} km of" reads as a bug and "{km}" reads as a mistake someone can see.

## The notes, and why they were not translated at first

The four notes in `src/content/notes/` were English-only for three weeks, on the
reasoning that a note is a table of measured figures and a translation of a table of
figures is where a number gets quietly corrupted.

That reasoning was right about the risk and wrong about the conclusion. **The risk was
real, and the fix was to build the check rather than to avoid the work.** A translation
whose numbers can be machine-compared against the original is not a hazard. An
untranslated note is not a safety measure — it is a page about whether this site's
numbers can be trusted, reachable only by readers of one of five languages.

The check is `tools/site/verify-notes.mjs`, and it runs before `astro build`.

## How a note's language is decided

Files are named `<locale>--<slug>.md`. The prefix is the language, and it is the same
thing in three places on purpose:

| Where | What it is | What happens if it disagrees |
|---|---|---|
| filename prefix | `ru--worst-field-not-average.md` | `generateId` throws; the build stops |
| frontmatter `locale:` | `locale: ru` | `generateId` throws; the build stops |
| `<html lang>` and `Article.inLanguage` | `ru` | `verify-site.mjs` fails |

Two sources for one fact is two chances to disagree, and the disagreement is a Russian
note served at a Russian address with an English `<html lang>` — which passes every check
that looks at the address.

The prefix is also what keeps the id clean. The id is what `getStaticPaths` puts in
`params.slug`, so a locale-bearing id produces `/ru/blog/ru--worst-field-not-average/` —
twenty addresses for four notes, and five separate hreflang clusters that a search engine
treats as unrelated pages.

The first version did exactly that. It worked: the addresses were valid, the pages
rendered, the sitemap was complete. Every page was in the wrong language.

## What may not change in a translation

`verify-notes.mjs` compares the **multiset of numeric literals** in each translation
against its English source.

Order may change — a table reordered by a translator is a formatting difference. Count
and value may not. The normalisation it applies, and why each rule is there:

- **thousands separators are stripped** — `3,650`, `3.650`, `3 650` and `3650` are one
  number written four ways, and which way is right depends on the locale. Treating them
  as different is how a *correct* translation gets reported as a changed number.
- **percent signs and unit suffixes are not part of the number** — `13.8%` and `13.8` are
  one figure, and attaching the unit to a word instead of a digit is a translator's
  prerogative.
- **decimal precision is significant** — `1.14` and `1.140` are the same value but not
  the same literal. A translator who rounds `1.140` to `1.14` has changed a stated
  precision, which is a claim about how exactly the figure is known.
- **numerals of 16 digits or more are skipped** — an id or a coordinate pair, not a
  quantity.
- **Arabic uses Latin digits** (0–9), not Eastern Arabic-Indic (٠–٩). This is not a style
  preference: the comparison is on literals, and `٣٦٥٠` does not match `3,650`.

Two further checks that are not about numerals:

- **The body must not be byte-identical to the English.** An untranslated note is
  trivially faithful to every other check, so without this one, forgetting to translate a
  file passes the file it was supposed to be checked by.
- **Spelled-out quantities are reported.** "Three thousand six hundred and fifty" changes
  a number without changing a numeral, and that is the one way around the comparison. It
  is a warning rather than a failure because the English has the same hazard and a strict
  reading would fire on every idiomatic phrase.

## What a reader is told

A note in a language it was not written in carries a notice above the body, in the
reader's language, saying that the figures are the original's and only the wording is a
translation. Where the source is not English, the source language is named in its own
script — `тоҷикӣ`, `Oʻzbekcha`, `русский` — because a reader who cannot read the original
has no use for its English name.

The blog index states the count once above the list rather than badging each item. A
reader who reads the first two titles in English has already concluded the section is
empty, and no amount of inline marking brings that conclusion back.

`Article.inLanguage` carries the language the note was *written* in, not the language of
the address. Those differ by design on a borrowed page, and conflating them would have
the markup claim a translation is an original.

## Which translations exist

`tools/db/sync-notes.mjs` writes one row per note per language into the `notes` table, so
this is a query rather than a directory listing:

```sql
select slug, group_concat(locale) from notes where kind = 'original' group by slug;
select locale, count(*) from notes where kind = 'machine-translation' group by locale;
```

`kind` is one of `original`, `translation`, `machine-translation`, and nothing in a build
can set `translation` — only a person can. Every row in the table is currently
`original` or `machine-translation`, and the column exists so the truth is recorded
rather than implied.

Rows are `status = 'draft'`, not `published`. Nothing has been deployed, and a row marked
published before the first deployment is a claim about the world that is not true yet.

## What the verifier enforces for the claim surface

Two checks, both of which found real problems:

**Coverage.** `strings.mjs` reports per-locale coverage. At present: 25/25 in every
non-English locale.

**Rendered text.** The verifier reads the *built HTML* of sampled place pages per locale
and checks two things:

1. The evidence block contains no English function words — which catches a template that
   was left in English while the rest of the page was translated.
2. The evidence block contains the right script at all. A Russian sentence rendered in
   Latin letters would pass the first check and fail the second, and a translation that
   exists but is in the wrong script is a failure that looks like success.

Neither check is about *quality*. A wrong translation is not detectable by a script, and
the thing that catches it is a person reading the four languages side by side, which is
why the table in `strings.mjs` is one table rather than five files.

## The Arabic gap, stated plainly

GeoNames publishes no Arabic toponym for Kazakhstan, Kyrgyzstan, Uzbekistan or
Tajikistan — the Soviet toponyms of those four were never romanised into Arabic. So
Arabic pages for those places carry the Latin name and say so, in Arabic:

> لا يوجد اسم منشور لهذه البلدة بهذه اللغة، لذا تُعرض الصورة اللاتينية بدلًا من نقل حرفي يُقدَّم بوصفه اسمًا محليًا.

That is a real localisation gap and it is not fixable from this side. Inventing an Arabic
transliteration would produce pages that look localised and are not, which is the failure
this project exists to argue against. An `altnames.json` index built from GeoNames'
`alternateNamesV2.zip` would close it for Russia and for the four countries' own-language
names, and is tracked in the backlog.

## Adding a language

1. Add the code to `LOCALE_CODES` in `site.config.mjs`.
2. Add it to `TAGS`, `PRAYERS`, `WEEKDAYS`, `LABELS` and `TITLES` in `i18n.mjs`.
3. Add it to `STRINGS` in `strings.mjs` — the verifier will report 0% until you do.
4. Add it to `AUTONYM` in `strings.mjs` — a translation notice with no autonym renders as
   `Translated from {language}.`, which is the shape of a bug.
5. Add it to `OG_TERRITORY` in `Base.astro`, or `og:locale` becomes `xx_GB`, which no
   platform resolves.
6. Add it to `notesForLocale` in `notes.mjs` if it has no translations yet. The fallback
   is English, which is correct but should be a decision rather than a default.
7. Add it to `LOCALES` in `sync-notes.mjs` and `verify-notes.mjs`, or neither tool looks at
   it.

Steps 3 and 4 are the ones that matter, and they are deliberately the steps that report
a failure.
