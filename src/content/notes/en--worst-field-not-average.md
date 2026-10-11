---
title: "Averages hide the prayer that is wrong"
description: "A six-field mean of 1.01 minutes corresponded to a Maghrib averaging 4.35 on its own, accounting for two thirds of Kazakhstan's total error."
locale: en
published: 2026-10-01
measuredOn: 2026-09-28
country: KZ
---

The project reported accuracy as a mean over every checked prayer, because that is
the cheapest number to compute and it reads well. On the Kazakh records it was 1.01
minutes.

The same records, scored as the worst of the six fields on a given day and then
averaged over the days, came to 2.12.

Both are arithmetically correct. They answer different questions, and only one of
them answers the question a reader has.

## What a mean of six hides

| country | mean over all checked prayers | mean of the worst field |
|---|---|---|
| Kyrgyzstan | 0.42 | 0.81 |
| Kazakhstan | 1.01 | 2.12 |
| Russia | 1.26 | 4.42 |

Then per field, on Kazakhstan:

| field | mean absolute error |
|---|---|
| Fajr | 0.81 |
| Sunrise | 0.74 |
| Dhuhr | 1.00 |
| Asr | 1.04 |
| **Maghrib** | **1.36** |
| Isha | 1.12 |

And on Russia, the archived records:

| field | mean absolute error | share of the country's total error |
|---|---|---|
| Fajr | 0.89 | 11% |
| Sunrise | 0.55 | 7% |
| Dhuhr | 0.26 | 3% |
| Asr | 0.43 | 6% |
| **Maghrib** | **4.35** | **67%** |
| Isha | 1.09 | 14% |

One field, two thirds of a country's error. Averaged across six numbers it is a
minority term; a reader standing in a mosque asking about Maghrib is looking directly
at the 4.35.

## The number a page should quote

The worst field on a day, averaged over the days. If a page claims "within X
minutes", X is that number.

It is a stricter measure than the one the project had been using, and it made the
country look worse before it made it better. The Kazakhstan figure went from 1.01 to
2.12 the day this was introduced, with no change to the engine at all.

## The same discipline applies to the denominators

Two related habits that make a verification claim unfalsifiable:

**Records are not places.** The project had 5,596 checked records and 20 distinct
places. Quoting the record count as though it were a denominator would have implied
far broader coverage than existed. The site publishes both numbers, and each city page
states how far it is from the nearest place that was actually checked.

**Windows are not times.** Tajikistan prints each prayer as a begin-to-end range.
Scoring a single computed time against the start of that range made a correct engine
look 20 minutes wrong on Dhuhr, because the published start is pinned at 12:40 while
its end moves with Asr. For that authority the site reports how often the computed
time falls inside the window instead, which is 34 of 150 checks, with a mean gap of
11.39 minutes when it does not.