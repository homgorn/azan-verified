# The Hijri Discrepancy — RETRACTED AND REWRITTEN

**This file previously claimed the official Kazakh authority was two days behind
every standard calculation. That claim was wrong, and it was wrong because my
verification could not fail. A blind verification pass refuted it. What
follows is the corrected record.**

Retraction date 2026-09-27. What was wrong is listed in the last section, because
the failure is worth more than the finding.

---

## What the sites actually show, for 2026-09-27

Every page fetched directly, all HTTP 200, none blocked, none rolled over.

| Source | Hijri day | What it is |
|---|---|---|
| AlAdhan `gToH` | 16 | **Umm al-Qura only.** See the harness note below |
| azan.su | 16 | computes its own |
| sajda.com | 16 | computes its own |
| namazvakti.com | 16 | computes its own |
| vremya-namazov.com | 16 | computes its own |
| vremya-namaza.net | 16 | computes its own |
| muslim.uz, official Uzbekistan | 16 | |
| azan.kz | 15 | |
| shuroiulamo.tj, official Tajikistan | 15 | |
| **www.muftyat.kz, official Kazakhstan** | **15** | ru, kk and en all agree |
| **namaz.muftyat.kz, same institution** | **14** | one subdomain only |

**Every source agrees on the month and year: Rabi al-Thani 1448.** Only the day
number differs, across 14, 15 and 16.

---

## It is a convention, not an error

The three values are three algorithms, anchored differently:

| Algorithm | Epoch | Day |
|---|---|---|
| Kuwaiti tabular, JD 1948084 | used by www.muftyat.kz's own shipped `convert.js` | **15** |
| Islamic civil tabular, epoch 19 Jul 622 | used by namaz.muftyat.kz | **14** |
| Umm al-Qura | | **16** |

The Kuwaiti value is not a guess by the authority. It was reproduced by
reimplementing `kuwaiticalendar` from muftyat.kz's own
`/static/muftyat/scripts/convert.js` and anchor-checking it against
1 Muharram 1400 = 20 November 1979. It reproduces the site's 15 exactly.

**Kazakhstan's 15 is the median of the three, and the closest to the physical
moon.** The conjunction was 11 September at about 03:28 UTC, independently
confirmed at 05:27 CEST. At the September equinox elongation grows worst-case
slow, about 12.19° per day, so the crescent is invisible on the 11th, marginal
on the 12th, and clearly visible on the 13th at roughly 30°. That puts
1 Rabi al-Thani at 13 September, making 27 September the **15th**.

Umm al-Qura's 16 implies a 12 September start and the civil calendar's 14
implies 14 September. **The neighbours are each one day out; Kazakhstan is not.**

Caveat on that physical argument: the 30° figure is an approximate elongation
estimate, not a topocentric ephemeris with refraction and local sunset. A
careful ephemeris could move the start to 14 September, which would make
Kazakhstan one day late rather than exactly right. The spread stays two days and
15 stays central either way.

---

## Rukuya is policy, not the mechanism

The Kazakh authority describes a hybrid: calculated dates **confirmed by
sighting**, with a tolerance of one day, referencing the OTS Council of Muftis
Fatha Council. The dates it publishes are arithmetically computed, not sighted,
so the discrepancy is a choice of tabular algorithm plus a stated policy, not a
local sighting tradition.

---

## The real defect, and it is smaller

**The authority contradicts itself by one day.** `www.muftyat.kz` says 15 in all
three languages. `namaz.muftyat.kz` says 14. Both are the same institution.

Worse, the inversion runs the wrong way. The main site's Kuwaiti algorithm puts
Eid al-Fitr 1447 on **19 March 2026**, while the authority's **own published 2026
calendar says 20 March** — which `namaz.muftyat.kz`'s civil tabular matches
exactly. So the main site is **one day off the institution's own publication**,
and it is the main site, the one people link to, that is wrong.

That is a real finding. It is one day, it is internal, and it is a
website-maintenance problem rather than a disagreement about physics.

---

## The harness failure, which is the more valuable half

I reported that five independent calculation methods agreed on 16. **They did
not.** `api.aladhan.com/v1/gToH` **ignores its `method` parameter entirely.**

```
HJCoSA, UMALQURA, UAQ, Muslim, EGYPTIAN, KUWAITI, QATARI, KARACHI,
SINGAPORE, JORDAN, ALGERIAN, TURKEY, RUSSIA, MOON_SIGHTING, DUBAI,
MOHAMADYEH, DEFAULT
  -> all return: 16 Rabi al-Thani 1448
  -> all echo "method": "HJCoSA" in the body

TOTALLY_BOGUS_12345  -> HTTP 200, 16 Rabi al-Thani 1448
not-a-method        -> HTTP 200, 16 Rabi al-Thani 1448
(no parameter)      -> HTTP 200, 16 Rabi al-Thani 1448
umalqura (lowercase)-> HTTP 200, 16 Rabi al-Thani 1448
```

One distinct value from twenty inputs, and a deliberately invalid input accepted
without complaint. The endpoint is hard-wired to Umm al-Qura.

So the agreement I reported was **one method repeated five times**, and a
parameter that cannot fail cannot corroborate anything. The number happened to
be right, 16 really is what Umm al-Qura says, but the *evidence* was worthless.

**Rule that follows: every check needs a control that must fail.** Ask what input
would produce a different answer, and verify that it does. A parameter that
accepts `TOTALLY_BOGUS_12345` is not a parameter. This is now written into the
`verifier` agent definition, and the same control is in
`tools/core-guards.mjs` for the parts of the code that have flags.

---

## What this changes for the product

The framing has to change. There is no two-day error to expose and no authority
to correct. What there is, in order of usefulness:

1. **A one-day, intra-authority contradiction in a first-party source.** Naming
   it is honest, checkable, and nobody in the market is naming it. A page that
   shows both subdomains' values with the algorithm each uses is more useful
   than either alone.

2. **The published 2026 calendar says 20 March for Eid al-Fitr while the main
   site computes 19 March.** A month of fasting keyed to the wrong date is the
   most consequential error available in this whole project, and it is inside
   the authority rather than outside it.

3. **The convention genuinely varies, so the product must let the user choose.**
   This is no longer a workaround. Six sites on 16, two on 15, one on 14, and
   the spread is three legitimate algorithms. A visible, labelled choice between
   Umm al-Qura, Kuwaiti tabular and the authority's own published calendar is
   the correct feature, and it is now grounded in measurement rather than in an
   error I thought I had found.

4. **Do not publish a "correction".** There is no two-day error, and claiming one
   would be a factual claim about a religious authority that the evidence does
   not support.

---

## What remains open

Which algorithm the authority intends as authoritative is not established, and
it is a question for the authority rather than a research problem. The physical
crescent-visibility argument above rests on an approximate elongation estimate.
Search volume for Hijri-calendar queries is unmeasured. And the Eid al-Fitr 1447
date conflict is recorded from the published calendar and the main site's
computation, not from a third independent check.
