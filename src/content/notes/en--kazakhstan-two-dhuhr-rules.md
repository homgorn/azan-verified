---
title: "Kazakhstan publishes two different Dhuhr rules, and one constant cannot serve both"
description: "The authority adds 3 minutes to solar noon below about 48 north and 5 above it. A single fitted value is the midpoint of two rules, and is an error in both halves."
locale: en
published: 2026-10-01
measuredOn: 2026-09-28
country: KZ
---

Every city page for Kazakhstan used to carry the same sentence: the calculation was
within about two minutes of the published timetable. That number was honest, and it
was also an average of two different mistakes.

## What the split was

Across 3,650 stored day-records at ten cities, the residual did not scatter. It fell
into two bands. For Almaty, Amankeldi, Spataev, Taldykorgan and Atyrau, the published
Dhuhr sat at solar noon plus exactly 3.00 minutes, with a per-city spread of 0.29
across a full year. For Astana, Aktau, Pavlodar, Sarytyubek and Petropavl, exactly
5.00 minutes, with the same spread.

0.29 minutes is not measurement error. It is the rounding to the published minute.

So the authority applies two conventions, and the one in force depends on where the
city is. The registry carried a single offset of 4.4 minutes — the midpoint of 3 and
5 — which is off by 1.4 minutes in the south and 0.6 in the north. Correct nowhere.

## Where the boundary is

The threshold was measured by reading the authority's own API across the whole
country: 936 settlements sampled from the 5,694 in its city list, 765 of which
answered.

- Highest city using 3 minutes: 47.555 north
- Lowest city using 5 minutes: 48.357 north
- No sampled city lies between them

47.956 is the midpoint of that empty gap. A threshold there misclassifies zero of the
765.

Latitude turned out to be the rule and an administrative boundary was not. Six of the
seventeen regions straddle the line, because those regions span it geographically,
and five of the 155 districts do too. A model keyed on region would have failed on
exactly the settlements a latitude rule handles trivially.

## The part that was not a constant at all

Applying the split as one number fixed Dhuhr and made four other prayers worse,
because a single offset in the engine is applied to every prayer.

Measuring the band difference per field showed why:

| field | difference between the two bands |
|---|---|
| Dhuhr | 2.006 |
| Asr | 1.995 |
| Maghrib | 2.265 |
| Fajr | 0.189 |
| Sunrise | −0.314 |
| Isha | 0.432 |

The shift applies to Dhuhr, Asr and Maghrib, which all derive from solar noon or
sunset. It does not apply to Fajr, Sunrise and Isha, which are twilight altitudes.
One global offset cannot express that, and moving the twilight fields with the noon
shift pushed sunrise from 0.74 minutes of error to 1.32.

The engine now takes the offset per field, and every angle was re-solved with that in
place. Re-solving the angles mattered as much as the bands: applying the correct
offset to the old angles would have bought four percent and quietly broken sunrise.

## What it is now

| worst field of a day | before | after |
|---|---|---|
| mean | 2.123 min | **1.140 min** |
| p95 | 3.435 | **2.005** |
| maximum | 7.850 | **3.067** |

Days with any prayer more than one minute out fell from 3,558 to 1,998. Days more
than two minutes out fell from 1,679 to 189.

Kazakhstan is now comparable to Kyrgyzstan, which has been at 0.81 minutes all along,
rather than three times worse.

## What this does not say

It does not say the times are official. The authority publishes a method name and
never the angles. These were solved against its own output, so they describe its
behaviour rather than a convention it has stated, and every Kazakhstan page says so
in the evidence block rather than in a footnote.