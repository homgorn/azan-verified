# AGENTS.md

Read this before changing anything. It is short because everything here cost a build cycle
or a half hour to learn, and none of it is recoverable by reading the code.

## What this is

A prayer-times site that publishes **only what it can defend**. Every time is computed by a
published solar model and then compared against the timetable the authority itself
publishes; where no authority has published a value, the page says so rather than smoothing
it over. The whole product thesis is verifiability, which has one practical consequence for
anyone editing here:

> **A string in `src/lib/strings.mjs` is a claim.** A bad i18n string is ugly; a bad claim
> string is a falsehood the site cannot check. Translate carefully or not at all.

5 locales: `ru` `en` `tg` `uz` `ar`. Brand is the neutral `Namaz Verified`.

## The one command

```
npm run build
```

which is `data` → `notes:sync` → `verify:notes` → `build:site` → `verify`. It writes into
`site/data/`, then `dist/`.

Measured on this machine (Windows, C: drive):

| stage | time | note |
|---|---|---|
| `data` | ~1 min | rebuilds `site/data/` from the source datasets |
| `verify:notes` | seconds | numeric fidelity of the translations |
| `build:site` | **12–14 min** | 17,121 pages; fails above 15 min on purpose |
| `verify` | **~30 min** | reads all 17,122 built pages |

**Do not interrupt a background `verify` or `build:site`.** Aborting the tool call kills the
child process and throws away the entire run. Start it detached and let it finish:

```powershell
$p = Start-Process -FilePath node -ArgumentList `
  "--no-warnings=ExperimentalWarning","--max-old-space-size=3072","tools/site/verify-site.mjs" `
  -NoNewWindow -RedirectStandardOutput verify.log -RedirectStandardError verify.err.log -PassThru
```

`verify.log` and `verify.err.log` are held open by the child, so `ReadAllText` on them fails
while it runs — copy them first, or read them after the process exits.

Node exiting with `-1` here means `FATAL ERROR: Reached heap limit`, not an OS OOM-kill. Read
`verify.err.log`.

## Preview

```
node tools/site/serve-dist.mjs dist 8918     # then open http://127.0.0.1:8918/
```

`wrangler pages dev` **does not work locally** — SQLITE_BUSY in its own state database. The
preview server does not read `public/_headers` and applies no compression or edge headers, so
it is a rendering check and not a hosting check. `npm run deploy` has never been run.

## Look at it in a browser

Several defects in this project were invisible to every automated check and obvious on sight:
a page that declared `color-scheme: light dark` and then defined no colours (black on black
for every dark-mode reader), a stylesheet served as `application/octet-stream`, a page 899px
wide inside a 390px viewport, and 576 addresses whose answer sentence was in English on a
translated URL.

**Open the built site and look at it** after any change to markup, CSS, or a template's
prose. A verifier that passes means the HTML is well-formed and the links resolve. It does
not mean the page is legible, in the right language, or the right width.

## Environment traps

These are Windows/PowerShell specific and each one has already cost real time.

| trap | what happens | what to do |
|---|---|---|
| PowerShell expandable here-string `@"…"@` | **backtick is its escape character**, so `` `t `` becomes a tab and `` ` `` disappears. It silently corrupted source three times — once an `aria-label` shipped as `aria-label={<TAB>(locale, …)}`, which rendered as the literal string `timesTableLabel` | never edit source from a here-string. Write a `.mjs` file and run it |
| `node -e "…"` with a regex | backslashes get mangled by the shell, so the regex lies to you | write a temp `.mjs` and run it |
| `1> file` in PowerShell | writes UTF-16LE | use `Out-File -Encoding utf8` or, better, do it in Node |
| `Out-File -Encoding utf8` | writes a **BOM** | `[System.IO.File]::WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))` |
| `.Replace($a, $b, $count)` | **that is Python.** .NET has no such overload and returns an empty array, silently | use `-replace` or Node |
| `[System.IO.File]::ReadAllList` | does not exist | `ReadAllLines` |
| C: drive | ~0.5 MB/s and low free space, which is why `verify` takes 30 min | do not run two things against `dist/` at once |

**Do not run the verifier against a `dist/` that a build is rewriting.** It reads 17,122
files; if one disappears mid-pass it dies with `ENOENT` on a file that was never broken.

## Three rules, each learned by breaking it

**1. A check that computes and does not speak is a silent failure.**
`check-hub-templates.mjs` calculated `hasLabel` and printed nothing. The template used
`label()` without importing it, and the build failed thirteen minutes in, after every country
page had been written. Same class as `String.replace` with the result discarded, and as
`.Replace(a,b,1)`. If a script computes something, it must print it and exit non-zero when it
fails.

**2. A rule that is present, correct and inert is worse than an absent one.**
`@media (max-width: 48rem) { .footer-nav { grid-template-columns: 1fr } }` lived in
`global.css` and did nothing: Astro appends `[data-astro-cid-…]` to every selector in a
component's `<style>`, so `.footer-nav[data-astro-cid-x]` outranks `.footer-nav` regardless
of order. It compiled, it shipped inside the bundle, the bundle confirmed it was there — and
every check that looks for its presence passes. Override a scoped rule from inside the scoped
block, or raise specificity deliberately.

**3. Measure the rendered page, not the table it was built from.**
The locale home and 571 region hubs were entirely in English for the life of the project, and
the coverage report read 100% in four languages the whole time — because their sentences were
template literals and never entries in the strings table. `verify-site.mjs` now extracts the
`.answer` element and the `<caption>` and looks for English function words in them on
translated pages. That is the check that found 576 pages in one run.

## Where things live

| | |
|---|---|
| `site.config.mjs` | single source of truth: locales, countries, `MONTH_ARCS`, deploy budget |
| `src/lib/strings.mjs` | **the localisation surface.** Every sentence and every claim, five languages, all five at 100%. Placeholders are `{name}`. `coverage()` reports per-locale completeness |
| `src/lib/i18n.mjs` | short closed labels (`home`, `countries`, `accuracy`, `localTime`) and month/weekday names. `label()` has **no** placeholder substitution — a sentence needing `{x}` goes in `strings.mjs` |
| `src/content/notes/` | 20 files, `<locale>--<slug>.md`. One address per note per language; the URL carries only the slug, so the five languages share one hreflang cluster |
| `tools/site/verify-notes.mjs` | runs **before** the build. Compares the multiset of numeric literals between the English note and each translation. 0 failures is a release gate, not a nicety |
| `tools/site/verify-site.mjs` | reads the built HTML. Contrast in both schemes, English-in-answer, canonical/hreflang/orphans, mojibake, budget, notes. **Add to it when you find a defect it cannot see** |
| `tools/site/timed-build.mjs` | wraps `astro build`, resolves Astro's CLI from its own `package.json`, fails above 15 min, writes `site/data/build-timing.json` |
| `tools/site/` | **read `tools/site/README.md` first.** 52 files, and roughly twenty of them are one-off repair scripts from a single debugging session. They are not part of the pipeline |
| `wiki/` | design rationale and research. `wiki/INDEX.md` is generated by `tools/wiki-index.mjs` |
| `decisions.tsv` | 211 rows, `what` / `why` / `evidence` / `result`, including retractions. A change that reverses an earlier decision belongs here, not in a commit message |
| `dist/` | build output, 17,121 pages, 17,154 files against Cloudflare Pages' **20,000 file limit** |

## Things that must not change

- **A number in a translation.** `verify:notes` enforces the multiset of numeric literals.
  Separators are normalised, `%` and units excluded, decimal precision is significant, Arabic
  must use Latin digits.
- **A claim.** If a string asserts what was verified, the string is the claim.
- **Arabic place names.** GeoNames has no toponyms for KZ/KG/UZ/TJ, so Latin falls back and
  is marked `latin-fallback` on the page. Closing this needs `altnames.json` from
  `alternateNamesV2.zip`. Do not "fix" the fallback by transliterating silently.
- **The file budget.** 86% of the Cloudflare Pages Free limit. Page count is a liability, not
  an asset; the rejected per-place-entity-type variants and their costs are in
  `wiki/11-backlog.md`.

## Deploy

Not launched. Cloudflare Pages Free caps the build at **20 minutes**; local is 12–14, which
projects to ~20–22 on their hardware. That is the one open blocker, and the options are in
`wiki/11-backlog.md`. Do not deploy without an explicit instruction.