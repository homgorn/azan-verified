---
title: "Accuracy that cannot be checked is marketing"
description: "Why this site publishes per-country figures with their denominators, states what is unverified, and shows the worst case rather than the average."
locale: en
published: 2026-10-01
---

Every city page on this site carries a block of figures: how many published times
were compared, at how many places, over what dates, and what the worst single day
came to. That block is not decoration and it is not a trust badge. It is the product.

## The figures, as they stand

| country | published times compared | distinct places | period | worst field, mean | worst single day |
|---|---|---|---|---|---|
| Kazakhstan | 3,650 | 10 | full 2026 | 1.14 min | 3.07 min |
| Kyrgyzstan | 1,825 | 5 | full 2026 | 0.81 min | 1.27 min |
| Russia | 480 | 16 | September 2026 | 1.10 min | 6.75 min |
| Uzbekistan | 1 | 1 | one day | 0.93 min | 0.93 min |
| Tajikistan | 30 intervals | 1 | September 2026 | inside 34 of 150 windows | — |

Five rows, wildly unequal, and that inequality is the point.

## Why there is no single cross-country number

The temptation is to quote the best one, or the mean of them. Both would be
meaningless.

Kyrgyzstan and Kazakhstan have a full year of published timetables at ten and five
places. Uzbekistan has one day at one place, which cannot separate a shadow factor
from a latitude term and therefore does not confirm the parameters behind its
figures. Averaging those would let the thinnest evidence borrow credibility from the
thickest.

So the site publishes the table and lets the reader weigh it. The method page for each
country says whether the authority published its parameters or whether they were
solved against its output, because those are different claims and only one of them is
official.

## What is not verified

Most of the 1,642 places on this site have no published timetable held for them.
Their times are computed for their own coordinates and timezone by the same method,
and they are not individually verified. A city page says so, and names the distance
to the nearest place that was checked:

> No published timetable was held within 25 km. The times here are computed for this
> settlement's own coordinates and timezone, and have not been checked against a
> published figure for this specific place.

That sentence costs a sale and is worth it. A user who discovers on their own that a
number was unchecked stops believing the whole site, including the numbers that were.

## Why worst-case rather than average

Covered in [Averages hide the prayer that is wrong](/ru/blog/worst-field-not-average/).
The short version: a mean over six prayers is a minority term when one of them is
badly wrong, and the reader is asking about one prayer.

## A claim that cannot fail is not a verification

The project keeps a control in every measurement: a step that asserts the harness
would notice if it were wrong. In the Kazakh fit, the control on five untouched
fields passed at four decimal places and the change was still rejected, because a
control proves nothing about the range the change was meant to cover. It was checked
against 480 records at thirteen ordinary-latitude cities and moved their error from
0.30 to 1.83 minutes.

That rejection is why the Kazakh page can be trusted on the southern cities: the
improvement was measured where it was claimed, and refused where it would have cost
something else.