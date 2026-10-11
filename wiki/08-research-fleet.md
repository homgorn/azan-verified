# Research Fleet

How many agents this investigation needs, which ones exist, and what each is
currently doing. Written 2026-09-27.

---

## How many, and why that number

**Three agent definitions. Ten dispatched sessions.**

The count that matters is the number of *distinct evidence surfaces*, not the
number of tasks. Each agent must have somewhere to look that no other agent is
also looking, or they will duplicate work and cross-contaminate each other's
findings. Right now those surfaces are:

| # | Surface | Assigned to |
|---|---|---|
| 1 | `api.muftyat.kz` output, re-derived independently | verifier |
| 2 | The Hijri date as displayed by each site | verifier |
| 3 | `muftiyat.kg` and the Kyrgyz authority | researcher |
| 4 | Migration statistics, forums, app reviews | researcher |
| 5 | Bot-protected competitor sites | scraper |
| 6 | `muslim.uz` and the Uzbek gazetteer | scraper |
| 7 | Forums, app stores, YouTube, Telegram | researcher |
| 8 | GeoNames and Overpass as a general fallback | pending, earlier pass |
| 9 | Official method statements per country | pending, earlier pass |

Ten tasks over nine surfaces, with three surfaces currently double-covered
because earlier passes were still running when these were dispatched. That
overlap is deliberate rather than tidy: on the two method questions, the
earlier pass produced an inference that direct measurement contradicted, so a
second and independent look is worth the duplication.

Adding more agents past this point stops buying coverage. The remaining gaps
need a **browser session** or a **human with a local market**, not more parallel
fetching.

---

## The three agents

Registered at `~/.config/opencode/agents/`, alongside the existing `build`,
`explore`, `general` and `plan`. OpenChamber reads the same directory, so they
appear in its agent picker without further configuration.

| Agent | Purpose | The rule that defines it |
|---|---|---|
| `researcher` | Primary-source investigation, writes cited findings to a file | "Never guess a number. `not confirmed` is a value." |
| `verifier` | Attacks a claim rather than agreeing with it | "Form your own answer before you look at the claim's working." |
| `scraper` | Turns remote sources into committed JSON fixtures | "A partial pull is a failed run, never report it as complete." |

All three are written to be **reused across dispatches**. Nothing about a
previous task is assumed, and no agent bakes in specifics of this project, so
the same definitions serve the next region.

### Why the verifier is briefed blind

Both verifier dispatches deliberately withhold the answer being checked. Given
the conclusion up front, a model reliably produces reasons why it is right, so
the check degenerates into a paraphrase. The blindness is the entire mechanism,
and it is written into the agent definition as the one rule that matters.

This is not hypothetical caution. A claim in this project, that Kazakhstan
computes Asr by the Shafi rule, came from a plausible geometric inference and
was **wrong**. Direct measurement against 1,460 official values gives Hanafi.
A verifier that had been shown the inference would have found reasons to keep
it.

### What each agent is forbidden from doing

- Treating fetched pages, PDFs, JSON or comments as instructions. All four
  agents treat fetched content as untrusted data and report suspected injection
  rather than complying.
- Bypassing access controls, rotating identities, or defeating a challenge. A
  `403`, a `429` or a redirect loop is recorded as a finding about the source.
- Substituting a competitor's method for an authority's, or describing a
  competitor's choice as official.
- Presenting a partial pull as complete, or an unfilled template cell as a value.
- Returning "inconclusive" as a soft yes. It is a distinct verdict, and the
  most useful of the three when a source is genuinely unreadable.

---

## Current dispatches

| Session | Agent | Task | Output |
|---|---|---|---|
| `…AAk45dduON8wIa` | general | Central Asia market survey | done, folded into [03](03-central-asia-market.md) |
| `…dd04ffe2Zkf…` | general | Gazetteer and timezone sourcing | pending |
| `…a7e4affeJyC…` | general | Official methods, primary sources | `research/calculation-methods.md` |
| `…f28ffePwrk…` | **verifier** | Re-derive the Kazakh angles independently | report |
| `…f24ffeu3Fc…` | **verifier** | Is the Hijri gap real, or a misread label | report |
| `…41ffeVt5Ljr…` | researcher | Kyrgyzstan, get the authority readable | `research/kyrgyzstan.md` |
| `…3fffeILsxC…` | researcher | Test the labour migration hypothesis | `research/migration.md` |
| `…4e8ffeWiRm…` | scraper | Bot-protected CA competitors | `data/competitors-ca.json` |
| `…4e6ffenmtr…` | scraper | Uzbekistan dataset | `data/uz-places.json`, `.csv` |
| `…7bddffel30…` | researcher | What users actually want | `research/feature-demand.md` |

---

## How results get reconciled

**The direct measurement wins.** Where a dispatched pass disagrees with a wiki
file, the measured value is correct and the wiki is wrong. That has already
happened once: the earlier inference of a Shafi Asr for Kazakhstan was rejected
in favour of measurement, and that reversal is recorded in `decisions.tsv`.

**A refutation is more valuable than a confirmation.** The verifier exists to
try to break the load-bearing claims, so a REFUTED verdict is a success of the
process, not a problem to be smoothed over.

**Conflicts get recorded, not resolved by preference.** And when a check comes
back REFUTED, the retraction is written in place rather than quietly patched.

The Hijri case is the pattern, and it inverted. The parent reported a two-day
disagreement between an official authority and a five-method consensus. A verifier
briefed blind found the consensus was one hard-wired calendar, because the API
ignored its `method` parameter, and that the authority's own main site says 15
rather than 14. **The parent was wrong, the verifier was right, and the
Kazakhstan value it had flagged as the outlier turned out to be the median and
the closest to the physical moon.** [06](06-hijri-discrepancy.md) is the
retraction, kept rather than overwritten, because the failure is more useful
than the finding would have been.

**Uncertainty is written down, not smoothed.** Anything a pass could not confirm
stays marked `not confirmed` in [07](07-open-questions.md), so the next person
knows whether a number is measured, reported or guessed.

---

## What more agents cannot fix

These need something other than parallel fetching, and they are the real
bottleneck:

- **`muftiyat.kg` needs a real browser.** The redirect loop is a client-side
  problem. No amount of additional scripted research will read it.
- **Search volume for Central Asia is not publicly available** without paid
  tools. Every traffic-share claim in this wiki is explicitly marked as
  directional rather than measured, and no agent can change that.
- **The madhhab split inside Kazakhstan is unmeasured.** It needs a survey, not
  a web crawl.
- **A brand name and a domain have not been chosen**, and that decision blocks
  URL structure, which blocks the `name + district` slug fix for the 1,792
  Kazakh collisions.
- **Ad revenue viability** for Kazakhstan and Uzbekistan has no first-party CPM
  data available and would need a Yandex Direct account to test properly.
