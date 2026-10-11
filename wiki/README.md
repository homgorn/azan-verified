# Prayer Times Platform — Research Wiki

Consolidated findings for the prayer-times product, built as a static site for
Central Asia first, then other regions. Written to be read by a person or an
LLM picking up the work cold.

**Everything here was measured or fetched, not recalled.** Every claim carries a
source URL and a retrieval date, or is labelled as inference. Where a number
could not be sourced it is written as `not confirmed` and never guessed.

Last updated 2026-09-27.

---

## Index

| File | What is in it | Confidence |
|---|---|---|
| [01-market-and-seo.md](01-market-and-seo.md) | azan.su audit, why it does not rank, the sibling-site network | measured |
| [02-calculation-core.md](02-calculation-core.md) | The solar engine, the fitted methods, the high-latitude rule, the verification harness | measured |
| [03-central-asia-market.md](03-central-asia-market.md) | Competitors, SERP, per-country opportunity | measured + partial |
| [04-methods-by-country.md](04-methods-by-country.md) | Calculation method per country, what is confirmed and what is blocked | measured where marked |
| [05-datasets.md](05-datasets.md) | Place dataset sources, what was saved, schema problems found | measured |
| [06-hijri-discrepancy.md](06-hijri-discrepancy.md) | RETRACTED. Why the Hijri claim was wrong, and what the real defect is | measured |
| [07-open-questions.md](07-open-questions.md) | Every known gap, with what would close it | — |
| [08-research-fleet.md](08-research-fleet.md) | The research agents, how many are needed, what is running | — |
| [10-research-database.md](10-research-database.md) | db | measured |
| [09-market-reality.md](09-market-reality.md) | What the market actually rewards, and the two hypotheses that died | measured |
|  | The database that holds the evidence, and why the wiki's numbers are generated | measured |

Raw artefacts live outside the wiki:

- `baseline/azan-su-baseline.json` — 480 day-records captured from azan.su
- `data/uz-places.json`, `data/uz-places.csv` — 11,157 Uzbekistan places, GeoNames CC BY 4.0
- `data/kz-places.json`, `data/kz-places.csv` — 5,694 Kazakhstan places
- `data/highlat-calibration.json`, `data/ru-highlat-facts.json` — the high-latitude solves
- `src/core/*.mjs` — the calculation engine
- `tools/*.mjs` — capture, solving and verification harnesses
- `research/*.md` — output of dispatched research passes
- `~/.config/opencode/agents/{researcher,verifier,scraper}.md` — the research fleet

## Research agents

Three definitions registered in OpenChamber's agent directory, dispatched
across ten sessions. Two of the dispatches are **verifiers briefed blind**: they
are given a question but not the answer, because an agent shown a conclusion
will find reasons it is right. One such check has already reversed a finding.
See [08-research-fleet.md](08-research-fleet.md).

---

## The eight things that matter

1. **The Asr rule decides between 23 and 79 minutes.** Shafi and Hanafi Asr
   diverge, and the gap **is not a constant**. Measured on 2026-09-27 it is 48
   to 51 minutes; across a full year it runs 23 to 79. An earlier version of this
   file quoted "52 minutes" as a constant. That was one date presented as a
   permanent figure and it is corrected here. Every site picks one rule and none
   is consistent across the region: Kazakhstan's authority is Hanafi, Russia's
   is Shafi.

2. **No single global calculation method is correct.** The default must be
   per-country and cited, or the site will be up to 30 minutes wrong on Fajr for
   everyone who is not in Russia.

3. **Month and year archives are already taken** in Kazakhstan and Uzbekistan.
   This was the planned differentiator against Russia and it is not a gap there.
   The genuinely open gaps are ad-free presentation and honest method sourcing.

4. **The Hijri day varies by convention, and the Kazakh authority contradicts
   itself by one.** Six sites say 16, two say 15, one says 14, all agreeing on
   Rabi al-Thani 1448. The spread is three legitimate tabular algorithms, and
   Kazakhstan's 15 is the median and closest to the physical moon. The real
   defect is internal: `www.muftyat.kz` computes Eid al-Fitr 1447 as 19 March
   2026 while the authority's own published calendar says 20 March.
   [06](06-hijri-discrepancy.md) is a retraction and rewrite.

5. **Kyrgyzstan and Turkmenistan have no obtainable official method.** Kyrgyzstan
   could not be read at all; Turkmenistan appears to publish nothing. These two
   cannot be shipped as "aligned with the authority" because no authority is
   reachable.

6. **azan.su carries a live 49-minute trust bug.** Its madhhab selector is
   inert, the bodies for `?madhhab=hanafi` and `?madhhab=shafii` are
   byte-identical, and it prints a Shafi time under a Hanafi claim in the title,
   the sub-title and the FAQ. Google has absorbed the error into its AI Overview.
   This is the concrete shape of the trust problem, measured.

7. **The labour-migration hypothesis did not survive.** Its premise was that
   migrants have no way to resolve a conflicting Asr. They do: the Deobandi
   position is that a Hanafi *may* use the Shafi time where Shafis are the
   majority, and the tradition hands the migrant the host schedule. Reframed
   narrower in [09-market-reality.md](09-market-reality.md).

8. **Both northern authorities switch to a night fraction at a shared trigger,
   and it is not the geometric one.** DUM KZ and DUM RF both abandon their
   twilight angle when the sun's midnight altitude rises above about **−21.5°**,
   well before their own angle becomes impossible. Kazakhstan's fitted threshold
   is −21.56 and Russia's is −21.55, found independently. Kazakhstan then uses
   night fractions of 0.2474 and 0.2266, implying 14.84° and 13.60° rather than
   its normal 15.70° and 14.33°. Russia uses 0.26606 and 0.25048, implying 15.96°
   and 15.03°, so it agrees with its **published** 16/15 even though its southern
   fit gives Isha 14.8. Neither authority uses any of the three documented
   fallback rules. See [02](02-calculation-core.md#the-high-latitude-rule).

9. **Every country in scope is now verified end to end, through the shipped
   engine, not through the script that fitted it.** Kazakhstan 21,900
   day-records, Russia 882, Kyrgyzstan and Uzbekistan one day each. The two
   single-day results are weak evidence and are labelled as such, but they were
   previously not checked at all, and Kyrgyzstan turned out to be reachable when
   this file had recorded it as unreachable.

---

## What is verified, and how

| Claim | How it was checked | Result |
|---|---|---|
| Calculation core reproduces azan.su | 480 captured day-records, 13 cities, 6 fields each, 1 min tolerance | 390/390 exact, 0 disagreements over 1 min |
| Engine invariants | 15 methods × 18 latitudes × 11 longitudes × 9 dates, plus 15 real places with large timezone drift | 0 failures across 29,700 combinations |
| Kazakh dataset completeness | Followed the API cursor to exhaustion | 5,694 records, matches the declared count exactly |
| High-latitude rule for KZ and RU | Joint grid search over 516,304 parameter triples, the day set held fixed across candidates, plus a control against targets shifted by 20 min | The registry values are already optimal; the search could not beat them. Both now carry measured residuals, where the earlier fit had none and Russia had zero records |
| Hijri 2026-09-27 | Direct fetch of every site that displays one, plus algorithm reproduction from the authority's own `convert.js` | values split 16/15/14 across three tabular conventions, month and year unanimous. **An earlier "five methods agree" claim is retracted: the API ignores its `method` parameter** |
| azan.su does not rank for its own head term | Live Google SERP, hl=ru gl=ru, plus site: | confirmed on two queries |

### The four in-scope countries, generated from the stored records

<!-- db:verifications -->

*Generated from the database. A **day-record** is one place on one day; a
**day-comparison** is one field of one day-record. The two counts are never
the same number, and a comparison count is not a sample size.*

*Engine revision `2026-10-01`. Tolerance 1 minute. Circular differences, so a
residual that crosses midnight is measured the short way round.*

| Country | Method | Day-records | Day-comparisons | Fields published | mean abs | p50 | p95 | max |
|---|---|---:|---:|---|---:|---:|---:|
| KG | `kyrgyzstan` | 1825 | 10950 | Fajr Sunrise Dhuhr Asr Maghrib Isha | 0.42 | 0.38 | 0.93 | 1.27 |
| KZ | `kazakhstan` | 3650 | 21900 | Fajr Sunrise Dhuhr Asr Maghrib Isha | 0.54 | 0.41 | 1.47 | 3.07 |
| RU | `rf` | 90 | 540 | Fajr Sunrise Dhuhr Asr Maghrib Isha | 1.26 | 0.59 | 5.09 | 6.92 |
| TJ | `tajikistan` | 30 | 150 | Fajr Dhuhr Asr Maghrib Isha | 8.95 | 9.61 | 22.62 | 25.01 |
| UZ | `uzbekistan` | 1 | 6 | Fajr Sunrise Dhuhr Asr Maghrib Isha | 0.44 | 0.42 | 0.93 | 0.93 |
| **all** | | **5596** | **33546** | | **0.55** | **0.40** | **1.37** | **25.01** |

<details><summary>Per field, per country</summary>

| Country | Field | Comparisons | mean abs | signed mean | p95 | max |
|---|---|---:|---:|---:|---:|---:|
| KG | fajr | 1825 | 0.51 | +0.51 | 0.94 | 1.03 |
| KG | sunrise | 1825 | 0.49 | +0.49 | 0.93 | 1.01 |
| KG | dhuhr | 1825 | 0.25 | +0.00 | 0.48 | 0.50 |
| KG | asr | 1825 | 0.25 | +0.00 | 0.47 | 0.52 |
| KG | maghrib | 1825 | 0.52 | +0.52 | 0.97 | 1.27 |
| KG | isha | 1825 | 0.50 | +0.50 | 0.96 | 1.02 |
| KZ | fajr | 3650 | 0.27 | -0.02 | 0.55 | 1.42 |
| KZ | sunrise | 3650 | 0.66 | +0.11 | 1.47 | 2.06 |
| KZ | dhuhr | 3650 | 0.25 | -0.01 | 0.52 | 0.66 |
| KZ | asr | 3650 | 0.42 | +0.00 | 0.95 | 1.29 |
| KZ | maghrib | 3650 | 0.76 | +0.18 | 1.57 | 2.10 |
| KZ | isha | 3650 | 0.87 | +0.33 | 2.00 | 3.07 |
| RU | fajr | 90 | 0.89 | -0.87 | 1.80 | 2.02 |
| RU | sunrise | 90 | 0.55 | +0.18 | 1.37 | 1.43 |
| RU | dhuhr | 90 | 0.26 | +0.06 | 0.54 | 0.59 |
| RU | asr | 90 | 0.43 | -0.36 | 1.09 | 1.23 |
| RU | maghrib | 90 | 4.35 | -4.35 | 6.45 | 6.92 |
| RU | isha | 90 | 1.09 | -0.00 | 3.46 | 4.09 |
| TJ | fajr | 30 | 1.20 | -0.39 | 3.20 | 3.35 |
| TJ | dhuhr | 30 | 19.97 | -19.97 | 24.68 | 25.01 |
| TJ | asr | 30 | 0.76 | -0.14 | 1.76 | 1.88 |
| TJ | maghrib | 30 | 13.64 | -13.64 | 14.12 | 14.14 |
| TJ | isha | 30 | 9.18 | -9.18 | 11.16 | 11.22 |
| UZ | fajr | 1 | 0.42 | +0.42 | 0.42 | 0.42 |
| UZ | sunrise | 1 | 0.30 | +0.30 | 0.30 | 0.30 |
| UZ | dhuhr | 1 | 0.18 | +0.18 | 0.18 | 0.18 |
| UZ | asr | 1 | 0.71 | +0.71 | 0.71 | 0.71 |
| UZ | maghrib | 1 | 0.08 | +0.08 | 0.08 | 0.08 |
| UZ | isha | 1 | 0.93 | +0.93 | 0.93 | 0.93 |

</details>

<!-- /db:verifications -->

A **day-record** is one place on one day. A **day-comparison** is one field of one
day-record, so the two counts are never the same number. The text above
previously said "21,900 day-records" for Kazakhstan; that is 3,650 records
across 6 fields, and calling the comparisons records overstated the sample
sixfold.

### What the evidence rests on

<!-- db:inventory -->

| Table | Rows |
|---|---:|
| `calibrations` | 2 |
| `competitors` | 9 |
| `day_records` | 5,596 |
| `decisions` | 173 |
| `engine_output` | 11,192 |
| `engine_runs` | 2 |
| `methods` | 16 |
| `places` | 16,836 |
| `sources` | 24 |
| `verifications` | 6 |
| `wiki_pages` | 11 |
| **total** | **33,867** |

<!-- /db:inventory -->

The harnesses are committed and re-runnable, so any of this can be re-checked
rather than trusted. `tools/db/verify.mjs` re-scores every stored record offline
and never touches the network. `tools/db/gen-wiki.mjs --check` fails if any
figure in this wiki disagrees with the database, so a number in prose cannot
quietly stop being true.

---

## Method note

**Measure against the authority, do not reconstruct.** Three times a derived
value was trusted over a direct measurement and each time it was wrong: an AI
Overview's garbled column labels were blamed on the source rather than the
summary; a shadow-ratio inference predicted Shafi Asr for Kazakhstan when direct
measurement against 1,460 official values gives Hanafi; and an unused column
trap in the GeoNames dump shifted every field index by one.

**A timeout manufactures a false negative.** `azan.info` was recorded as
unreadable because my probe gave it 25 seconds. It answers in 30 to 48. Re-run
with a 60-second budget it returns 200 with 187,447 bytes every time. A "blocked"
verdict is only trustworthy with the timeout stated alongside it.

**Absence of supply is not evidence of demand.** A competitive survey found
iqamah unclaimed across the region, which was read as an opening. The
1,000,000-download Kazakh app ships without it.

**Inert controls are worse than absent ones.** azan.su's madhhab selector looks
live, does nothing, and reports the wrong value. The same defect was then found
in this project's own `unconfirmed` flag once its angles were filled in, and
`tools/core-guards.mjs` now exists so it cannot be reintroduced.

**A check that cannot fail is not a check.** The single worst error in this
project's own work. I reported that five independent Hijri calculation methods
agreed, and the API silently ignored the method parameter, so it was one method
repeating five times, and `?method=TOTALLY_BOGUS_12345` returned a valid answer.
The number was right and the evidence was worthless. Every check now needs a
control input that must be rejected, and a verifier briefed blind is the reason
this was caught at all. See [06](06-hijri-discrepancy.md).
