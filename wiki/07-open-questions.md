# Open Questions and Gaps

Everything not closed, and what would close it. Ordered by how much damage the
gap does if left alone.

---

## Closed since this list was written

- **The evidence is now reproducible offline.** Everything measured lives in
  `data/research.db`: 3,799 day-records, 22,794 field comparisons, 16,836 places,
  152 decisions. `tools/db/all.mjs` rebuilds and re-verifies the whole thing and
  exits non-zero if any check fails. Verification no longer touches the network, so
  a claim cannot become unreproducible because an archive rate-limited.
- **The wiki's numbers are generated** and `gen-wiki.mjs --check` exits 1 if any
  of them disagrees with the database.
- **The high-latitude rule is scored, not asserted.** Both methods had every
  statistic NULL and Russia had zero records; both now have measured residuals.
- **The day-boundary offset is correct** and guarded, as above.
- **Kyrgyzstan is a range, not a single day.** The API accepts `start` and `end` as
  `DD-MM-YYYY`, capped at 60 days silently. 1,825 day-records across five cities,
  all six fields at 0.60 minutes mean absolute.
- **The Asr rule is measured for three authorities.** Kyrgyzstan and Kazakhstan are
  Hanafi, Russia is Shafi, each uniquely identified against a 50 to 72 minute
  separation. Kyrgyzstan also carries a measured 1.33 minute constant on Asr.
- **Noyabrsk is verified at 63.19 N**, and the earlier finding against azan.su is
  retracted.
- **Tajikistan is modelled as windows**, which is what the authority publishes,
  including a 50 minute gap between the close of Maghrib and the open of Isha that
  no computed time would produce.

## Blocking

### Turkmenistan has no authority at all
No muftiate, government or mosque timetable found in Russian, Turkmen Latin or
Turkmen Arabic. Any method would be a documented assumption, and Turkmenistan is
also not a viable ad market.
**To close it:** probably not worth it. If attempted, the honest framing is "we
publish our parameters and the reasoning", never "official".

### The Hijri decision — the framing was wrong, the decision is not
Two days of disagreement with the official Kazakh calendar, against a five-way
method consensus. **Both halves of that were wrong and the claim is retracted.**
The API I called for the consensus ignores its own `method` parameter, so the
five methods were one; and `www.muftyat.kz` says 15, not 14, in all three of its
languages. The real spread is 14/15/16 across three legitimate tabular
conventions, with the Kazakh 15 being the median and the closest to the physical
moon. See [06](06-hijri-discrepancy.md), which is a retraction.

The decision survives the correction and is now better grounded: the convention
genuinely varies, so the product must let the user choose, visibly, between
Umm al-Qura, Kuwaiti tabular and the authority's own published calendar. That is
no longer a workaround for an error someone else made, it is the honest
representation of the field.
**Still open:** which algorithm the authority intends as authoritative, and a
third independent check of the Eid al-Fitr 1447 date conflict, where the main
site computes 19 March 2026 and the authority's own published calendar says
20 March.

### High-latitude rule — CLOSED

**Was:** Murmansk, Noyabrsk and Yakutsk diverged by up to 131 minutes from any
tuned angle, and the fallback was `night-middle`, which fits no authority.

**Now solved for both Kazakhstan and Russia.** Neither authority uses any of the
three documented fallback rules; both place Fajr and Isha at a constant fraction
of the night measured from the night's own boundaries, and both switch when the
sun's midnight altitude rises above about −21.5°, which is earlier than their own
angle becomes impossible.

| | Kazakhstan | Russia |
|---|---|---|
| Fajr night fraction | 0.24736 | 0.26606 |
| Isha night fraction | 0.22659 | 0.25048 |
| Switch trigger | −21.56° | −21.55° |
| Verified | 3,574 comparisons, 1.36 min mean | 294 comparisons, 1.48 min mean |

An exhaustive joint search over 516,304 parameter triples, scored on a day set
held fixed across all candidates, could not beat these values. They are unchanged
and are now measured rather than asserted. The figures above are generated into
[02-calculation-core.md](02-calculation-core.md) and
[10-research-database.md](10-research-database.md) from the database.

Full working, including the two engine bugs this uncovered, is in
[02-calculation-core.md](02-calculation-core.md#the-high-latitude-rule).

**Residual, not a blocker:** the worst cases are boundary days where a fraction
of a degree of threshold uncertainty flips a hard switch, and the corrupt
Murmansk rows that azan.su itself gets wrong. **What would tighten it:** a
smooth blend across the switch instead of a step would remove the boundary
discontinuity, but the authorities appear to step, so matching them means
stepping too.

### The day-boundary offset was wrong, and the cache hid it
**Now fixed and guarded.** A prayer can legitimately fall on the next civil day:
Isha at Murmansk in late summer is placed after local midnight, and the authority
prints it on the row for that same nominal day. Both are right, so the engine
carries a `*_day_offset` for each prayer and the residuals are differenced the
short way round the clock.

The offset was computed by comparing the folded time against noon and looking for
a 23-hour gap, which can never happen. It returned **0 on every prayer on every
day** across all 3,799 records, while 11 of the Russian ones genuinely roll over.
The schema had four columns that were always zero, which is worse than having
none, because it asserted the case was handled.

What made it survive a fix is the more interesting part. `verify.mjs` skipped
re-scoring because a row already existed for the current revision, so after the
one-line correction the database went on serving the old answer with complete
confidence. **A stale cache that reads as fresh is the same defect as a stale
view**, and it is the third time that has cost time here.

**Now closed.** The offset is read off the unwrapped value,
`tools/db/check-dayoffset.mjs` proves it on named dates and across every stored
record, and every cache key carries a sha256 fingerprint of `src/core`, so a code
change is visible to whatever reads the cache. `tools/db/control-fingerprint.mjs`
edits a comment in the engine and asserts the fingerprint moves, then restores the
file and asserts it moves back.

### Kyrgyzstan has no obtainable official method — RETRACTED
**This was wrong. The endpoint exists and answers 200.** It needs a trailing dot
on the path and the parameters named `lat` and `lng`:

```
https://muftiyat.kg/ru/api/v1/calendar/.?lat=42.8746&lng=74.5698
```

Missing either detail returns 400 with the body `Bad request. Invalid
coordinates`, which is misleading enough to be worth recording: the coordinates
were correct and only the parameter names were wrong. The two calendar *index*
pages, `/ru/calendar/` and `/kg/calendar/`, do loop infinitely for non-browser
clients, and that part of the original report was accurate — it just described the
wrong URL.

Verified for Bishkek on 2026-09-27 through the engine: mean error 0.48 min,
worst 1.53, all six fields.

**What is still open:** the endpoint serves **today only**, so there is no range
and the parameters cannot be solved as precisely as Kazakhstan's were. One day
cannot separate the shadow factor from a latitude term. **To close it:** a
browser session against the calendar index page, which does render, and which
would show a month at a time.

### The Kyrgyz timezone is UTC+6 and Kazakhstan's is UTC+5
Kyrgyzstan kept UTC+6 while Kazakhstan unified on UTC+5 in March 2024. Pairing
the wrong one puts every prayer exactly 60 minutes out, uniformly, which reads
as a parameter error and is not. The registry now records the IANA zones per
method and four guards enforce it, including one asserting Kyrgyz 6 / Kazakh 5
and that the Kyrgyz list does not contain Asia/Almaty.

### The engine's default high-latitude rule is `night-middle` and is uncalibrated
Thirteen of the fifteen methods use it. It is not any authority's rule. It is
overridden with fitted values for `kazakhstan` and `rf`, the only two in scope.
The remaining thirteen are public methods for other countries.
**To close it:** nothing to do unless a non-Central-Asian country enters scope.

### Noyabrsk — CLOSED, and the earlier finding was wrong

**This was retracted.** The entry read that azan.su's Noyabrsk page was 28.6
minutes off, then that no month of any year reproduced its sunrise, and concluded
the city was being served with the wrong coordinates. The coordinates in this
project were the problem: they were 65.9706 N, 86.8472 E, a figure that had never
been checked against anything.

The real city is at **63.19309 N, 75.43728 E** — GeoNames geonameid 1496503, and
both the Russian and the English Wikipedia agree. Solving for the coordinates that
actually reproduce the page returned 63.20 N, 75.40 E, two kilometres from the
gazetteer entry, and at the gazetteer coordinates the engine matches:

| | mean abs | max |
|---|---:|---:|
| All six fields, 30 days | **0.94 min** | 4.78 |
| The real Noyabrsk, as it was recorded before | 48.72 min | 145.21 |

azan.su is faithful to the gazetteer. Noyabrsk is now a verified city at 63.19 N,
and **the high-latitude rule is verified at 63°N**, which was a stated blocker.

The lesson is the one this project keeps meeting. A number I introduced without a
source produced a false finding about a competitor, and the finding was
self-consistent enough to read as measured. The error was only caught because the
question "what is the real city" was answered from GeoNames rather than from
memory.

---

## Not yet investigated, and each one could change the product

### Labour migration — hypothesis REFUTED, keep only the narrow residue
Central Asia has very large labour migration into Russia and Kazakhstan, and the
premise was that migrants face an unresolvable Asr conflict between their home
authority's Hanafi rule and their host country's Shafi rule. **Measured and
refuted.** The Asr gap is real, 48 to 51 minutes on 2026-09-27 and 23 to 79
across the year, but the conflict is not unresolvable:

- The Russian authority `dumrf.ru` itself publishes Shafi Asr, so this is
  authority-versus-authority, not a bug.
- The tradition already resolves it. A Hanafi *may* use the Shafi time where
  Shafis are the majority. An imam answered exactly this in six hours on
  `halalguide.me`, 2017-08-26, Moscow: "Можете."
- Seven Russian sites publish Hanafi Asr, and `5namaz.com` prints both times on
  one page.

What survives is narrower and better: **Hanafis praying where Shafis are the
majority**, which is a bigger population than migrants, is already searching,
and is exactly the audience azan.su's mislabel poisons. See
[09-market-reality.md](09-market-reality.md).

Caveat on the refutation itself: DUM RF was matched on **one date** only.
Confirming it monthly needs the PDFs at `dumrf.ru/regions/77/documents/18782`.

### Nobody has established what fraction of users are Hanafi versus Shafi
Every site picks one default per country. If the actual practice is mixed within
Kazakhstan, a per-city or per-user default is more correct than anything currently
shipped. The Kazakh authority is legally Hanafi, and Makhachkala and Grozny on
azan.su default to Shafi, so the variation demonstrably exists at least regionally.

### More than five prayers
`namazvakti.com` publishes nine markers, including İmsak, İşrak, Karahat and
İsfirar, following the an-Nsabiyy / Turkish convention. The Kazakh API likewise
carries `imsak` and `midnight`. Nobody has established whether the Kazakh and
Uzbek market wants five prayers or a richer set. This is a scope question, and
the data is already in hand.

### The app decision was made for Russia
PWA over native was chosen when the target was Russia, on the reasoning that the
audience opens a browser, the service worker already existed, and the adhan
notification is the whole point. Mobile penetration, app-store behaviour and
notification permission rates in Central Asia were never checked. If notification
delivery is weak on Android across the region, the PWA-only plan has a hole in it.

### Jumuah and mosque-specific times
Nobody profiled shows Jumuah or khutbah times. These vary per mosque and are
therefore mosque-directory data, not astronomical data, which puts them in the
same bucket as iqamah and out of reach of any competitor that only computes from
coordinates.

### Brand and domain
There is no brand. Everything above is written against `azan.su` as a reference
site, not as a target. Naming, and which ccTLD or whether a single domain with
locale paths is used, is undecided and affects URL structure, which in turn
affects the `name + district` slug decision in [05-datasets.md](05-datasets.md).
That decision is cheap now and expensive later.

### Scale of the build
Kazakhstan alone is 5,694 places. Adding Uzbekistan, Kyrgyzstan, Tajikistan and
Turkmenistan plausibly reaches 20,000 to 30,000, and month and year archives
multiply that by 12 or more. Nobody has estimated what a full static build costs
in time and whether it fits a normal deploy pipeline.

### Audio licensing
An adhan feature needs actual recordings, which are religious content with
sensitivities around authenticity and licensing. Never discussed.

---

## Known gaps in the engine and the data

| Gap | State | Fix |
|---|---|---|
| DUMK `sunset` field | Solver pinned at the search floor, p95 residual 903 min. Not a sun-altitude time | Investigate the convention, or drop the field |
| `imsak` and `midnight` | Returned by the API, not modelled | `imsak` is an iqamah, carry it |
| Asr residual on Kazakhstan | 7.71 min after the constant offset, versus 0.658 min on Russia | Unresolved, may be an Asr-specific convention |
| Constant offset is not constant | Range −2.4 to −5.6 min over 4,015 records | A small solar-model difference, absorbed by fitted angles |
| Datasets for UZ, KG, TJ, TM | Not built | Official API first, GeoNames second |
| Nazvanje KZ name collisions | 1,792, resolved by appending record id | Decide `name + district` before generating pages |
| Reverse geocoding | Absent | Needed to map a GPS fix to the nearest page |
| Search | Absent | `sajda.com` and `takvim.tj` both have one, ours does not |

---

## Research still running at the time of writing

Two background passes had not reported when this wiki was written:

1. A gazetteer and timezone sourcing pass covering GeoNames, Overpass, Wikidata
   and Natural Earth for Central Asia plus Russia, including exact download URLs
   and the nearest-neighbour approach.
2. A primary-source pass on official calculation methods per country, instructed
   to write to `research/calculation-methods.md`.

Both overlap with [04-methods-by-country.md](04-methods-by-country.md) and
[05-datasets.md](05-datasets.md). Where they disagree with what is written here,
**the direct measurement wins.** In particular, one inference in the earlier
research pass predicted a Shafi Asr for Kazakhstan, and direct measurement
against 1,460 official values gives Hanafi. That inference was rejected here, and
any new inference in those reports should be treated the same way until measured.
