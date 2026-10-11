# `tools/site/`

Two different kinds of file live here and confusing them is expensive.

## The pipeline

These are the build. Called from `package.json`, and nothing else.

| file | npm script | what it does |
|---|---|---|
| `build-places.mjs` | `npm run data` | rebuilds `site/data/` from the source datasets |
| `verify-notes.mjs` | `npm run verify:notes` | numeric fidelity of the note translations. **Runs before the build** — a failure here must stop the build, not follow it |
| `timed-build.mjs` | `npm run build:site` | wraps `astro build`. Resolves Astro's CLI from its own `package.json` rather than a hardcoded path, fails above 15 minutes, writes `site/data/build-timing.json` |
| `verify-site.mjs` | `npm run verify` | reads all 17,122 built pages. Contrast in both colour schemes, English inside a translated page's answer, canonical/hreflang/orphans, mojibake, deploy budget, notes |
| `check-hub-templates.mjs` | `npm run check:templates` | static check on the templates that had to be localised: every `t()` key exists, `label()` is imported if used, `<a>` tags balance, no English prose left. Catches in seconds what the build catches in thirteen minutes |
| `serve-dist.mjs` | — | preview server on `:8918`. Not a hosting check: no compression, no edge headers, no `public/_headers` |

Also here and also real: `build-og.mjs`, `build-icons.mjs`, `fix-mojibake.mjs` (the last is
referenced by `build-places.mjs`, so it is part of the data step despite the name).

## The spent ammunition

`../one-offs/` holds twenty-one repair scripts written while tracking down one browser
session's worth of defects. **They are spent. Do not run them.** Most operate on keys that no
longer exist, and four of them are successive attempts at the same one-line edit.

They are kept rather than deleted because the header comment on each records *which failure
mode it hit*, and those failure modes are the actual lesson:

- `add-tagline.mjs`, `move-tagline.mjs`, `remove-tagline.mjs`, `fix-tagline.mjs` — four
  attempts at adding one string, each failing in a different way: a PowerShell string index
  off by one, a here-string that ate the backticks in a doc comment, `.Replace(a,b,1)` (Python
  syntax, returns an empty array in .NET), and a brace counter that counted `{` inside string
  literals.
- `localise-month-page.mjs` and `localise-month-page-2.mjs` — two attempts at the same change;
  the first missed because its search strings carried the wrong indentation.
- `diag-strings.mjs`, `diag-depth.mjs`, `show-month-lines.mjs`, `why-missed.mjs` — diagnostics
  written to answer "why did that edit not match", each of which is a worked example of
  measuring instead of guessing.

The distilled versions of all of that are the three rules in `AGENTS.md`.

## Adding a check

When a defect is found that `verify-site.mjs` cannot see — and there have been five, all found
by opening the site in a browser — the fix is not only to repair it. It is:

1. repair it, and
2. add the check that would have caught it, and
3. say in the comment **why the old checks could not**, because the interesting part is
   always the gap rather than the bug.

`verify-site.mjs`'s contrast check and its English-in-answer check both exist for exactly this
reason, and both carry that note at the top.