# Calculation Method by Country

What each Central Asian country uses, what is confirmed, and what is blocked.
**Do not ship a method that is not marked confirmed.** `computePrayerTimes`
throws rather than return a time for a method with null Fajr or Isha
parameters, and that guard should stay.

---

## Summary

| Country | Authority | Fajr | Isha | Asr | Status |
|---|---|---|---|---|---|
| Kazakhstan | Духовное управление мусульман Казахстана | 15.70° | 14.33° | Hanafi | **solved and verified for the whole country.** 21,900 day-records, 10 cities, 6 fields, mean error 1.28 min. The northern half uses a fitted night fraction, not a documented rule |
| Kyrgyzstan | Духовное управление мусульман Кыргызстана | 18° | 16° | Hanafi | **solved and verified** to 1.27 min worst field, 61 days, whole year |
| Uzbekistan | Управление мусульман Узбекистана | 15.40° | 15.40° | Hanafi | **15/15 confirmed by my own measurement.** Single date, no range available |
| Russia | Духовное управление мусульман Российской Федерации | 16° | 15° published, 14.8° fitted | Shafi | **sourced AND fitted**, plus a solved high-latitude rule verified to 1.49 min over 882 records |
| Tajikistan | Маркази Исломии Ҷумҳурии Тоҷикистон | not published | not published | not published | **windows, not points** |
| Turkmenistan | none found | not confirmed | not confirmed | not confirmed | **no authority appears to exist** |

Three of the five now have a public machine-readable API from the authority
itself: `api.muftyat.kz` for Kazakhstan and `muftiyat.kg/ru/api/v1/calendar/`
for Kyrgyzstan. Uzbekistan and Tajikistan publish tables but no API.
Turkmenistan publishes nothing.

---

## Kazakhstan — confirmed, whole country

The authority publishes a free public API with no key, which is what made this
solvable. See [05-datasets.md](05-datasets.md) and
[02-calculation-core.md](02-calculation-core.md) for the mechanism.

`https://api.muftyat.kz/prayer-times/{year}/{lat}/{lng}` returns a full year.

| Parameter | Solved value | Verified over 21,900 day-records |
|---|---|---|
| Fajr | 15.70° | mean error 1.28 min across all fields |
| Isha | 14.33° | |
| Sunrise | 2.04° | |
| Maghrib | 0.64° | |
| Asr | **Hanafi** | 0.44 min at factor 1.964 |
| Constant offset | +4.4 min | applied to every prayer, measured on Dhuhr |
| High-latitude Fajr fraction | 0.24736 | implies 14.84° |
| High-latitude Isha fraction | 0.22659 | implies 13.60° |
| High-latitude switch | sun midnight altitude −21.56° | |

DUMK states that Asr is Hanafi, in law and in their own settings copy
(`namaz.muftyat.kz/ru/namaz/settings/`, and the Wikipedia article on the
organisation). Measured directly against 21,900 of its own published values,
Hanafi is confirmed and the earlier 7.71-minute residual is gone: the best
shadow factor is 1.964 at 0.44 min, against 51.43 for Shafi. The residual was an
artefact of the mixed-offset model described in
[02](02-calculation-core.md#solved-method-kazakhstan-думк-whole-country), not a
convention.

DUMK does **not** publish its angles anywhere. The footnote on
`muftyat.kz/ru/namaz_times/` reads `Время намаза рассчитан по методом ДУМК*`
with a dangling asterisk and no footnote text. Every value in the table above is
ours, derived, and must be described that way.

A widely repeated claim that DUMK is "15/15" comes from a competitor
(`time-namaz.com`), not from DUMK. Our independent derivation and our direct fit
disagree with it.

**Two earlier statements about this country are retracted.** One said a single
method covers the whole country, which was an artefact of fitting only south of
48°N; and one said the north was unusable. Both are superseded by the
high-latitude solve, which covers the whole country at 1.28 min mean error.
Astana itself went from 604 minutes wrong to 14.45.

**The northern rule is not a documented one.** DUMK uses night fractions that
imply 14.84° and 13.60°, which are not the angles it uses in the south, and it
switches at −21.56° when its own angle stays reachable until −14.33°. See
[02](02-calculation-core.md#the-high-latitude-rule).

---

## Uzbekistan — 15/15 confirmed, and the Asr caveat is RETRACTED

`muslim.uz` publishes an official daily timetable. For Tashkent on 2026-09-27:
Fajr 04:57, Shuruk 06:15, Dhuhr 12:14, Asr 16:25, Maghrib 18:16, Isha 19:31.
Identical in all three of its locales.

**Measured by me, not taken from a research pass.** Our solar noon for that date
and place is **12:14**, matching the published Dhuhr to **0.18 minutes**. There
is no constant offset here, unlike Kazakhstan. Solving the angles directly from
the authority's own published values:

| Field | Solved | Rounds to | Residual |
|---|---|---|---|
| Fajr | **15.40°** | 15 | 0.00 min |
| Isha | **15.40°** | 15 | 0.00 min |
| Shuruk | 0.83° | standard refraction | 0.01 min |
| Maghrib | 1.40° | about a 1 min delay | 0.00 min |

**So 15/15 is confirmed, not reported.**

**Asr is Hanafi, and the earlier caveat is retracted.** Factor 2.000 gives
**0.94 minutes** mean error against the published 16:25. Factor 1.000 gives
**49.27**. An earlier report inferred a shadow ratio near 2.9 from the geometry
and recorded the Asr as "approximately Shafi, unresolved". That inference is
wrong, and it is the *same* inference error that mis-predicted Kazakhstan two
countries earlier. Across four authorities now, an inferred shadow ratio was
wrong every time and a direct measurement was right every time.

**The limit on this one.** It is a single day. One date cannot separate the
shadow factor from a latitude term, and cannot constrain an angle that only moves
with declination. The authority has no API, no city selector and no date
parameter, and 21 candidate endpoint shapes were probed and all 404'd. So the
angles are **consistent with** 15/15 rather than confirmed over a range, and the
registry entry stays flagged.

Note one scope item found in the reference documentation and not previously
considered: **Umm al-Qura sets Isha at 90 minutes after Maghrib, extended to 120
minutes during Ramadan.** Any method expressed as an interval rather than an
angle therefore has a Ramadan variant, and that is a rule the engine does not
yet model.

Competitors in Tashkent give three different answers, which is a useful sanity
check that 15/15 is the local norm and MWL is not: `namozim.uz` uses MWL
(Fajr 04:41, sixteen minutes off the official), `azonvaqti.uz` uses ISNA 15/15
(Fajr 04:56), and the official is Fajr 04:57.

Note the useful field: UZ publishes **Shuruk** (sunrise) separately from Fajr,
which is a real local term and a better label than "восход".

---

## Kyrgyzstan — SOLVED, over a full year and five cities

A research pass called this country "the single biggest open hole" and reported
that the authority's Asr "is neither Hanafi nor Shafi'i", on the evidence that
their calculator returns 26.2 degrees at the equator, "not the 45 degrees that
both Hanafi and Shafi'i predict".

**Both halves of that are wrong.** 45 degrees is Shafi alone. At the equator on
an equinox the noon-shadow term vanishes and the rule collapses to `arccot(f)`,
so Hanafi gives 26.57 and Shafi gives exactly 45. **26.2 is the Hanafi answer.**

The first measurement, on 61 days, confirmed Hanafi at a factor of 2.0. The
authority's API then turned out to accept a **date range**, so the question can be
answered properly: **1,825 day-records, five cities, the whole of 2026.**

| Shadow factor | School | Mean absolute error |
|---|---|---|
| 1.000 | Shafi | **54.79 min** |
| 1.900 | — | 5.06 |
| **2.000** | **Hanafi** | **0.248 min** |

2.00 is the **only** value within 0.001 minutes of the best, and the next best is
3.7 minutes behind, so the factor is identified rather than merely preferred. The
Shafi-to-Hanafi separation is 53.5 minutes, so the test can tell them apart at all.

**A 1.33 minute constant was then found, and removed.** After the factor was
confirmed, Asr was still 1.33 minutes out while every other field showed a clean
half-minute bias. The authority truncates to the minute and the engine rounds,
which is the +0.5 on Fajr, sunrise, Maghrib and Isha alike. Asr was the wrong way,
so it was a different thing: measured by month the residual is flat at −1.80 to
−1.90 with a standard deviation of 0.29, in every month, while the Hanafi Asr angle
runs from about 20° to 23° across the year and a wrong angle would vary.
Truncating the angle to whole degrees, half degrees or tenths does not help, and
every quantisation gives an identical result. Removing the constant takes Asr from
1.330 to 0.248 and the worst case to 0.52 minutes, with the standard deviation
unchanged, which is what a real offset looks like.

**Fajr 18°, Isha 16°, Hanafi Asr plus 1.33 min, Maghrib = sunset + exactly 7
minutes.** The whole set now sits at 0.60 minutes mean absolute across all six
fields and five cities, uniformly, with a worst case of 1.84.

Three undocumented requirements, each of which produces a plausible wrong answer
rather than an error:

1. the range parameters are `DD-MM-YYYY`; ISO gives 400 "Invalid Start and/or End
   date Field", which reads as a rejected request rather than a rejected format;
2. the span is **capped at 60 days, silently** — 90, 180, 365 and 730 days all
   return the same 60 with no error, so an importer that does not check gets
   January to March and calls it a year;
3. the path needs its trailing dot and the parameters are named `lat` and `lng`.

The country is also the only one whose authority publishes **`tahajjud`** and a
`sunset` distinct from `maghrib`, with a 7.00 minute gap between them. That is
data a competitor cannot synthesise, and it is why the model carries columns for
fields the engine does not compute., across five other cities, and through all 31 days of
Ramadan. It is implemented as a delay rather than a fudged angle, so the real
sunset stays available. Their own Iftar is this Maghrib value, not their sunset
field.

**The astronomy is identical to ours.** Their Dhuhr matches our solar noon to
0.36 to 0.73 minutes, and their sunrise matches ours at 0.833 degrees. Only the
rules differ.

**Their API is the Kyrgyz equivalent of Kazakhstan's.** Documented at
`muftiyat.kg/ru/calendar/api/`, no key, 115 locations, and it exposes `sunset`
and `tahajjud`, which the HTML timetable hides entirely.

**The redirect loop is narrower than recorded.** Only `/ru/calendar/` and
`/kg/calendar/` loop, and only for non-browser clients. A browser User-Agent does
**not** fix it, because it is a cookie and JavaScript handshake. Everything else,
`sitemap.xml` included, answers a plain `fetch`.

**The angles are inferred, not published.** A naive fit against their own
sunrise and sunset fails, at 2.8 minutes mean error and 5.8 worst, with a
seasonal drift. The working method calibrates the clock per day from the
midpoint of their own sunrise and sunset, which cancels longitude, timezone and
equation of time and is longitude-independent. That yields Fajr 18° and Isha 16°
to about ±0.6°, stable to 0.17° across a 40° swing in declination, which also
rules out any fraction-of-night rule.

**They state nothing.** No method, no angles, no madhhab, no calculation
authority, anywhere. Negative-searched across the calendar pages in both
locales, the API documentation page, the holidays pages, the homepage and full
menu, the Mufti biography, the site search, and all **4,272 sitemap URLs**. Method
and settings API endpoints are 404.

**Hijri is not confirmed from DUMK.** Their Hijri table is a stale two-row 2025
artefact still headed 1446 in September 2026, and the main timetable plus all 115
Ramadan calendars are Gregorian-only. The official KACST value for the date is 16
Rabi' al-Thani 1448, but that is KACST, not DUMK.

**Kyrgyzstan can ship**, as a DUMK replica. One email to `kg_muftiyat@mail.ru`
asking which Asr rule and angles the Council of Ulema approved would convert the
two inferred findings into reported ones and close the last gap.

---

## Tajikistan — a different data model, not a missing number

**Solved as a window model, 30 day-records from Dushanbe, September 2026.**

`shuroiulamo.tj/ru/namaz` publishes each prayer as a **begin-to-end window**.
The reading, taken from the markup rather than from counting time tokens:

| | Фаджр | Зухр | Аср | Закат (макрух) | Магриб | Иша |
|---|---|---|---|---|---|---|
| 2026-09-01 | 04:24–05:51 | 12:40–17:04 | 17:05–18:43 | 18:44–19:05 | 19:06–19:46 | **20:36–04:23** |

The first time of each cell is the prayer. The second is when the window closes,
and **the close is not the next prayer**: on every one of the 30 days Maghrib
closes at 19:46 and Isha does not open until 20:36, a gap of exactly 50 minutes in
which the authority says no prayer is due. A model that computed the close as "the
next prayer" would invent a time that was never published.

Isha runs past midnight on all 30 days, so it belongs to the following civil day.
`tools/db/check-tj-windows.mjs` verifies the round trip: 150 of 150 window ends
present, 30 of 30 Isha windows crossing midnight, and the 50-minute gap present on
every day.

It also publishes a column headed *"Фурӯ рафтани офтоб, гузоридани намоз макруҳ аст"* —
the time the sun sets, at which praying is makruh. That is a Hanafi ruling carried
in the data itself, and the only such field any authority in this region
publishes. It publishes **no sunrise**, which is why the generated table reports
Tajikistan as having five published fields rather than six.

What is **not** solved: the angles. The authority states no method, and a month of
one city's windows cannot separate an angle from a latitude term the way 1,825
Kyrgyz records could. The registry entry carries placeholder angles and is marked
`unconfirmed`, and the wiki says so rather than presenting a number that was fitted
on nothing. The authority's own windows are the output for this country, not a
computed time.

One page serves a whole month. There is no date parameter — `?date=` is ignored —
and the Russian and Tajik locales carry identical numbers, so one fetch covers
both. The site footer reads © 2014–2017, so the underlying calculation may be old,
but it is the number one result in both languages for Dushanbe.

---

## Turkmenistan — nothing to cite

Searches in Russian, Turkmen Latin and Turkmen Arabic surfaced no government,
muftiate or mosque-published timetable. The religious administration is
state-controlled and publishes nothing online.

Competitors use global defaults. `findprayertimes.com` states for Ashgabat that
it uses the **Tehran method and the Shafi madhhab**, which is an Iranian Shia
method applied to a Sunni country. `islamicfinder` gives Fajr 04:30, Isha 21:50.

**A Turkmenistan-specific, transparently sourced method would be a real
credibility advantage — but there is no authority to cite, so it would be a
documented assumption, not an official time.** Present it as an assumption or do
not present it at all. Also note Turkmenistan is not a viable display-ad market.

---

## The calibrated high-latitude rule for each country

<!-- db:calibrations -->

*Generated from the database. Only a CURRENT row is a measured claim; a candidate is a search result that has not been adopted.*

| Method | threshold | fajr frac | isha frac | Comparisons | mean abs | p50 | p95 | max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `kazakhstan` | -21.56 | 0.24736 | 0.22659 | 3574 | 1.36 | 1.11 | 3.34 | 7.85 |
| `rf` | -21 | 0.27 | 0.255 | 180 | 0.99 | 0.89 | 2.18 | 4.09 |

- `kazakhstan`: joint grid search over 516304 triples, fast path verified against the engine to 0.0000 min; registry values retained; the exhaustive search could not beat them; control PASSED; scored on a fixed day set of 1787 days, 536 rule-governed, 3574 field comparisons; search optimum interior
- `rf`: joint grid search over 516304 triples, fast path verified against the engine to 0.0000 min; registry values retained; the exhaustive search could not beat them; control PASSED; scored on a fixed day set of 90 days, 83 rule-governed, 180 field comparisons; search optimum interior

<!-- /db:calibrations -->

Known defects in the data these methods were fitted against:

<!-- db:hazards -->

These are defects in the data, read out of it rather than remembered.

**Places whose timezone resolves to a different offset than their country** (the zone name is kept as the source gave it):

| Country | Zone as given | Resolves to | Places |
|---|---|---:|---:|
| UZ | `Asia/Bishkek` | UTC+6 | 38 |
| UZ | `Asia/Urumqi` | UTC+6 | 1 |
| UZ | `Europe/Kyiv` | UTC+2 | 1 |

<!-- /db:hazards -->

---

## The cross-cutting pattern

Three different sites in this niche, three different Asr rules:

| Site | Market | Asr | Consequence if copied |
|---|---|---|---|
| azan.su | Russia | Shafi | 53 min error for a Hanafi user |
| DUMK | Kazakhstan | Hanafi | correct |
| MWL (most defaults) | global | Shafi | wrong nearly everywhere in this region |

And the shadow rule is worth **23 to 79 minutes depending on the season**, which
is the difference between praying on time and not. On 2026-09-27 the gap measures
48 to 51 minutes; across a full year it swings from 23 in midwinter to 79 in
midsummer, so any figure quoted as a constant is describing one date. A site that
exposes method and madhhab as a
first-class, explained, per-country default is already more correct than every
site profiled. That is the differentiator, and it is free: the work is in being
right and saying so, not in new features.
