# 13 — What the browser found, and why each check exists

Everything in this file was invisible to the build, to the verifier, and to a coverage
report reading 100% in four languages. All of it was found by opening the built site and
looking at it.

This page exists because the *checks* are the durable part. The bugs get fixed and forgotten;
the reason a check exists tends to get deleted with them, and then the same class returns.

---

## 1. The page declared a dark theme it did not have

`<meta name="color-scheme" content="light dark">` and `color-scheme: light dark` in the
stylesheet — and **not one colour defined**.

`color-scheme` is not a request. It is a statement to the user agent: *this page supports
both themes*. So in a dark-mode browser the UA painted its own dark canvas behind the
content, and because no `color` was ever set, every element kept the UA default of black.

**Black text on a black page, on all 17,122 addresses, for every reader whose system is in
dark mode.**

Nothing objected. The HTML was valid, the stylesheet parsed, every URL resolved, the sitemap
agreed with the head. It is not a defect any of those can express, because it is a defect in
the *relationship* between a declaration and the absence of the thing it promises.

Fixed by declaring `--bg`/`--fg`/`--muted`/`--line`/`--accent` as tokens and writing a real
dark palette. `--muted` had to be a **different colour** in the dark theme — `#5b6470` is
about 2.6:1 on `#0d1524`, under the 4.5:1 floor. One token serving two themes is how a
palette becomes unreadable in exactly one of them.

**Check:** `verify-site.mjs` computes WCAG contrast for `--fg` and `--muted` against `--bg`
in **both** schemes, and fails if the stylesheet says `light dark` while defining only one.

---

## 2. The stylesheet was served as `application/octet-stream`

`tools/site/serve-dist.mjs` had no `.css` entry in its MIME table, so the stylesheet went out
with a 200 and the wrong content type, and every page rendered unstyled.

The worst class of preview bug: not an error, not a 404 — a page that renders and *looks*
broken in a way that reads as a broken site. No HTTP status check catches it.

**Fix:** the server now prints every extension the build contains that has no type mapped,
at startup, and warns once per unmapped extension as it serves it.

---

## 3. The page was 899px wide inside a 390px viewport

The whole page scrolled sideways, header and footer included, so a reader comparing two days
of times lost the column alignment on every row.

Two wrong guesses came before the right one, and both were measured and refuted rather than
assumed:

- **The prayer table.** Seven columns of `nowrap` is a legitimate suspect. Wrapping it in a
  scrollable region made it tidier and changed nothing.
- **Long method names in the footer.** Plausible. `min-width: 0`, `overflow-wrap: anywhere`
  and one column below 48rem, all in `global.css`, changed nothing.

The real cause was that `global.css` *could not win*. Astro appends `[data-astro-cid-…]` to
every selector in a component's `<style>`, so the scoped `.footer-nav` is two classes and
outranks a global one regardless of order. The media query compiled, shipped inside the
bundle, and the bundle confirmed it was there.

> **A rule that is present, correct and inert is worse than an absent one**, because every
> check that looks for its presence passes.

The fix moved the override inside the scoped block. The lesson is in a comment there, because
the next person to add a global override will not see this page.

**Check:** none, and it should be said plainly — a fixed CSS bug is not a verified invariant.
The `.table-scroll` wrapper it grew carries `tabindex="0"` and `role="region"` because a
scrollable region that cannot be focused is unreachable by keyboard, and a keyboard user who
scrolls the page sideways gets exactly the broken result the wrapper was meant to remove.

---

## 4. `aria-label` shipped as the literal string `timesTableLabel`

```
aria-label={<TAB>(locale, 'timesTableLabel')}
```

A PowerShell expandable here-string: **backtick is its escape character**, so `` `t `` became
a tab and the `t` of `t()` disappeared. Astro rendered the attribute as the string
`timesTableLabel` on every place page — a valid attribute, announcing an unnamed internal key
to any screen reader.

This is the class of problem this project hit four times in two days, and it is worth naming
precisely: **a shell escape character is a hazard to the code, not to the shell.** Every
repair since has been a `.mjs` file rather than a here-string.

---

## 5. `Uncaught ReferenceError: locale is not defined`

On every page. The service-worker registration worked; the cookie write threw, so
`azan_locale` was **never set**, and the offline page reads that cookie. The only symptom was
one line in a console nobody opens.

Cause: an Astro `<script>` is bundled and gets no access to the component's frontmatter.
`${locale}` there was always a `ReferenceError`. It now reads `document.documentElement.lang`,
which is already the locale and is what the offline page's own script reads — coupling the
two is what keeps them from drifting.

---

## 6. The answer sentence was in English on 8,210 addresses

```
октябрь 2026 in Almaty: Фаджр 04:31, … Иша 18:53 on the 01th.
октябрь 2026 г., местное гражданское время in Asia/Almaty
```

Three errors, in order of cost. It is **not Russian**, so a reader concludes the measurement
was made in Russian. It is the **answer sentence** — the one line a reader reads first and
the one line an answer engine is meant to parse. And `01th` is an English ordinal suffix on a
zero-padded number, which is not a date in any language.

**Why every check passed.** `coverage()` asks whether a *key* is translated. These words
were never a key — they were a template literal in the page. `verify:notes` asks whether
numbers survived: they did. The claim-surface check asks which script the evidence block is
in: correct.

> Not one check looks at a **template literal**. That is the hole. Localisation can be 100%
> complete and the page monolingual.

**Check:** `verify-site.mjs` extracts the `.answer` element and the `<caption>` from every
translated page and looks for English function words in them. Deliberately narrow — the whole
visible text cannot be scanned, because Latin is legitimate on every locale (the brand, GeoNames
transliterations, method names). In the answer and the caption the only Latin is a place name
and a timezone identifier, and neither can be a function word. Tokens are split on
non-alphanumerics rather than matched as substrings, because `\bin\b` fires inside
path-like identifiers and a check that cries wolf gets switched off.

### What that check then found

**576 more pages**: five locale homes and 571 region hubs, entirely in English — including
the `<title>`, the meta description and both JSON-LD names. That is Tier 3 from
`12-localisation.md`, and it had never been counted by anything.

The fix added 32 string keys and localised two page types. One decision is worth keeping:

> `regionAnswer` wanted to say *"of which 1 is an administrative seat / of which 7 are
> administrative seats"* — which in Russian is `1 является центром` against
> `7 являются центрами`. Four forms across two counts, each one a chance to ship the wrong
> variant. It was rewritten to a form with **no predicate**: `Административных центров среди
> них: 7.` Grammatical at every count in all five languages, and it cost nothing.

---

## 7. A check that computed and did not speak

`check-hub-templates.mjs` calculated `hasLabel` and printed nothing. The locale home used
`label(locale, 'countries')` without importing `label`, so the build failed **thirteen
minutes in**, after every country page had been written.

Same class as `String.replace` with the result discarded, and as `.Replace(a, b, 1)` — which
is Python syntax, has no such overload in .NET, and returns an empty array silently. It ate a
14-line block along with `coverage()`'s closing brace, and the resulting syntax error was
reported three hundred lines from the damage.

**Fix:** `check:templates` now runs inside `npm run build`, before the long stages. It
verifies every `t()` key exists, that `label()` is imported if used, that `<a>` tags balance,
and that no English prose is left in the template body. It catches in seconds what the build
catches in thirteen minutes.

---

## The generalisable lesson

Each defect above had the same shape:

> A check that asks a different question than the one the defect lives in. Coverage asks
> about the table. The build asks whether it parses. The verifier asks whether links
> resolve and whether the numbers are right. The defect was in the space between them.

The only thing that found all seven was **rendering the page and reading it**. That is not a
substitute for the checks; it is the thing that tells you which check is missing.