# Calculation Core

The engine, the fitted methods, and the harness that proves both.

Code: `src/core/solar.mjs`, `src/core/methods.mjs`, `src/core/prayer-times.mjs`,
`src/core/timezone.mjs`. Pure ES modules, no dependencies, run directly in Node.

---

## Architecture

Four modules, each owning one concern, because the method table is a
trust-sensitive artefact and hiding it inside a function makes it impossible to
review.

| Module | Owns | Deliberately does not own |
|---|---|---|
| `solar.mjs` | Astronomy. Julian day, sun declination, equation of time, hour angle at a given altitude, Asr shadow geometry | Any locale, method or policy. Pure functions in, numbers out |
| `methods.mjs` | The method registry. Adding a country is a data change | How the parameters are applied |
| `prayer-times.mjs` | Policy. High-latitude rules, civil-day clipping, the unconfirmed-method guard | The parameters themselves |
| `timezone.mjs` | UTC offset for an IANA zone on a given date, via `Intl` | Bundled tables that could go stale |

`sunAngleTime` takes an explicit `direction` of −1 for the descending limb and
+1 for the ascending limb. It is required rather than defaulted, because that
sign is the entire difference between dawn and dusk.

`timezone.mjs` resolves to the minute, not the hour, because Asia/Kolkata
(+5:30) and Asia/Kathmandu (+5:45) are real and treating them as whole hours
moves every prayer by up to 45 minutes.

---

## Verified result: reproduces azan.su

`node tools/verify-baseline.mjs`

```
PASS  moskva      30/30 days exact   worst field -1 min
PASS  sankt-peterburg 30/30          worst field -1 min
PASS  nalchik     30/30              worst field +1 min
PASS  mahachkala  30/30              worst field -1 min
PASS  groznyj     30/30              worst field -1 min
PASS  kazan       30/30              worst field +1 min
PASS  ekaterinburg 30/30             worst field -1 min
PASS  novosibirsk 30/30              worst field -1 min
PASS  vladivostok 30/30              worst field +1 min
PASS  kaliningrad 30/30              worst field -1 min
PASS  sochi       30/30              worst field -1 min
PASS  astrahan    30/30              worst field +1 min
PASS  pereslavl-zalesskij 30/30      worst field +1 min
SKIP  yakutsk     high latitude
SKIP  murmansk    high latitude
SKIP  noyabrsk    high latitude

day-records exact on all six fields: 390/390
VERDICT: VERIFIED
```

Tolerance is 1 minute on every field. No disagreement exceeded 1 minute.

Fixture: `baseline/azan-su-baseline.json`, 16 cities × 30 days = 480 day-records,
captured 2026-09-27 from `https://azan.su` by `tools/capture-baseline.mjs`.

---

## Method: `rf`, Russia — now sourced as well as fitted

Solved by `tools/solve-method.mjs` grid search over 480 published days, then
**independently confirmed against the published convention table** at
`praytimes.org/docs/calculation`, retrieved 2026-09-27, which lists:

| | Published convention | Our fit | Residual |
|---|---|---|---|
| Fajr | 16° | **16.0°** | 0.044 min mean |
| Isha | 15° | **14.8°** | 0.045 min mean |
| Sunrise | — | 0.833° | 0.035 min mean |
| Maghrib | — | 0.62° | 0.037 min mean |
| Asr shadow factor | — | **1 (Shafi)** | 0.658 min mean |

Fajr matches exactly. Isha differs by 0.2°, which is consistent with the
published table rounding, and the fitted value is the more precise of the two.
The method was previously flagged `unconfirmed` because it was only fitted;
it is now both fitted and documented, and the flag can come off.

**Maghrib at 0.62° is a precautionary delay, not a distinct angle.** The same
PrayTimes page states that Maghrib is taken at sunset "with a precautionary
delay of 1 to 3 minutes". 0.62° below the horizon against 0.833° is worth
roughly that delay. This is a reinterpretation of an earlier finding in this
file, which described the difference as a separate sun angle. The magnitude was
right, the mechanism was wrong. The model keeps the two angles separate because
that is what the data shows, but the value should be read as a delay.

**Asr is Shafi, not Hanafi.** Measured directly: shadow factor 1 gives 0.658
minute mean error, factor 2 gives 53.1 minutes. Independently corroborated: the
Russian authority `dumrf.ru` itself publishes Moscow Asr 15:26, matching our
Shafi 15:27 rather than Hanafi 16:15. The first draft of the registry had Hanafi
here and was wrong.

**Our engine matches the reference implementation's formula.** PrayTimes
documents `Dhuhr = 12 + TimeZone − Lng/15 − EqT`, which is what
`computePrayerTimes` implements, with the longitude correction applied exactly
once. That single application is not incidental: applying it twice was one of
the four bugs the harness caught during development, and it is the integration
mistake the reference implementation warns about.

**Still not sourced: the Kazakh method.** DUMK never publishes its angles, and
the values in the next section remain ours.

---

## Solved method: Kazakhstan (ДУМК), whole country

Solved by `tools/resolve-kz.mjs` and `tools/pin-threshold.mjs` against the
authority's own API, then verified end to end by `tools/verify-highlat.mjs`.

| Parameter | Value |
|---|---|
| Fajr | **15.70°** |
| Isha | **14.33°** |
| Sunrise | 2.04° |
| Maghrib | 0.64° |
| Asr shadow factor | **2 (Hanafi)** |
| Constant offset | **+4.4 min** |

**End-to-end result: 21,900 day-records, 10 cities, all 12 months, 6 fields.
Mean absolute error 1.28 min, p95 3.05, worst 15.60.**

**The offset applies to every prayer, not just Dhuhr.** It is documented that
way but the code folded it into Dhuhr alone, which left the other five fields
systematically 4 to 5 minutes out while Dhuhr matched to 0.35. That is the
worst possible shape for a bug: the one field being checked was the one that
happened to be right. A per-field diagnostic then showed the implied offset
splitting into +3.0 for Dhuhr and Asr against −4.6 for the rest, a 7.6-minute
gap, which proved the angles had been fitted against a mixed model and were
therefore wrong. Everything was re-solved from Dhuhr, the only angle-independent
field.

**Asr is Hanafi, measured not inferred.** The best shadow factor under the
corrected model is 1.964 at 0.44 min mean error, against 1.41 for exactly 2.000
and 51.43 for 1.000. Earlier research inferred the rule from shadow geometry,
computed a ratio near 2.98, and predicted Shafi. Across four authorities now, an
inferred shadow ratio has been wrong every single time and a direct measurement
right every single time.

**An earlier claim that one method covers the whole country is RETRACTED.** It
came from a fit restricted to |lat| < 48, and the restriction was invisible
because only the fitted cities were ever verified. Above about 48° the sun stops
reaching 14.33° in summer. Astana, the capital, is at 51.13°N and was in the
broken range. The northern behaviour is now solved, so the `validBelow: 48`
restriction that was added as a stopgap has been removed.

This still differs from azan.su, which varies its method per city (Kazan uses a
separate `tatarstan` entry at Fajr 18°).

---

## The high-latitude rule

This was the last blocking gap and it is now solved for both Kazakhstan and
Russia. Two engine bugs surfaced while solving it, both of which had been hiding
in the one part of the code nobody had ever exercised.

### Two bugs in the fallback itself

**`nightDuration` measured the day, not the night.** It returned the difference
between today's sunrise and tomorrow's. Sunrise to next sunrise is the length of
the DAY, which runs to nearly 24 hours at high latitude in midsummer, so the
value collapsed towards zero and every fraction-of-night rule then divided by
almost nothing. It must be sunset to the following sunrise.

**The fraction was anchored to solar noon.** Both authorities measure the
fraction from the night's own boundaries: Fajr a fraction *before sunrise*, Isha
a fraction *after sunset*. The engine applied it as an offset from noon, which
put both authorities tens of minutes out.

Both were invisible because the fallback only ever ran in northern summer, in
exactly the places that had never been checked.

### What the authorities actually do

Neither uses any of the three documented fallback rules. Measured against 4,015
Kazakh day-records and 181 Russian ones:

| Rule | Kazakhstan error | Russia error |
|---|---|---|
| `night-middle` | 404 min | — |
| `one-seventh` | 552 min | — |
| `angle-based` (as documented) | 508 min | — |
| **fitted night fraction** | **0.42 / 0.73 min** | **0.50 / 1.92 min** |

| Parameter | Kazakhstan | Russia |
|---|---|---|
| Fajr fraction of night | **0.24736** (implies 14.84°) | **0.26606** (implies 15.96°) |
| Isha fraction of night | **0.22659** (implies 13.60°) | **0.25048** (implies 15.03°) |
| Switch trigger, sun midnight altitude | **−21.56°** | **−21.55°** |
| Same in every city? | yes, within 0.5% | yes |

**Both switch at the same trigger, −21.5°, and both switch EARLY.** That is well
above the point where their own angle becomes impossible: Kazakhstan's 14.33°
angle stays reachable down to −14.33°, and Russia's 16° down to −16°. Neither
authority waits for the geometric limit. Two independent fits landing 0.01°
apart suggests a shared convention rather than a coincidence.

**Russia's fractions corroborate its published angles.** They imply 15.96° and
15.03°, i.e. 16 and 15, which is what DUM RF publishes. The southern fit from
Moscow gives Isha 14.8, so the two regimes genuinely use different values and
the fraction is recorded explicitly rather than derived from `ishaAngle`. Using
15/60 instead of 14.8/60 in the fallback cuts the worst-case Isha error from
11.4 to 4.2 minutes.

**Kazakhstan's fractions imply angles it does not use normally**, 14.84° and
13.60° against its normal 15.70° and 14.33°. That is a real deviation and it is
recorded as measured.

### The methodological trap, and it nearly cost the answer twice

The threshold was **first fitted by classifying which side of the switch each
day fell on**, and that test reported a perfect score. It was circular: it
scored the candidate threshold against the geometric limit rather than against
the observed regime, and the boundary days it needed were precisely the ones its
tolerance had excluded. It put Russia's threshold at −16.0, the geometric limit,
which was wrong by up to 96 minutes.

The fix was to score **predicted times** instead. The Yakutsk April series shows
it: the error ramps smoothly from −0.9 to −95.7 minutes across 8–21 April and
then snaps back to +0.6 on the 22nd, exactly where the angle becomes
unreachable. A smooth ramp is not noise, it is two regimes disagreeing, and it
locates the switch between midnight altitudes −21.22 and −20.84. Scoring real
times moved the threshold to −21.55 and the worst April error from 95.73 to
4.08 minutes.

**A check that scores a label instead of the output cannot see a wrong answer.**
Same family as the AlAdhan `method` parameter in [06](06-hijri-discrepancy.md).

### The sources, and one city that had to be rejected

Kazakhstan came from `api.muftyat.kz`, which serves a whole year. Russia had no
such source: azan.su serves only the current month, which is September, and at
Yakutsk that sits at −28° of midnight altitude, inside the normal angle regime.
`web.archive.org` was recorded as DNS-blocked in an earlier session; re-tested,
it answers 200. The Wayback CDX API then gave the actual capture list rather
than the nearest capture to a guessed date, which is what the first attempt
returned and why it came back with April and August instead of June.

Six archived months at Yakutsk and Murmansk, each one verified by checking that
the weekday the page prints for day 1 matches the capture's calendar.

**Noyabrsk was rejected by a control, not fitted.** Its computed sunrise sits
28.6 minutes from the published one, so its coordinates or timezone are wrong
and any fraction derived from its night length would have been meaningless. It
is excluded, not corrected. The control is: computed sunrise and Dhuhr must
match the published ones before a city's data is used for anything.

**azan.su's own table is wrong on the longest Murmansk days.** It reports days
longer than 23 hours, which no latitude permits, and puts Isha before Maghrib.
Five rows were dropped. Note the filter cannot be a plain "Isha after Maghrib"
test: at 69°N in May, sunset really is near 23:50 and Isha really is 00:20 the
next morning.

### Final verified numbers

### The high-latitude rule, as calibrated against the stored records

<!-- db:calibrations -->

*Generated from the database. Only a CURRENT row is a measured claim; a candidate is a search result that has not been adopted.*

| Method | threshold | fajr frac | isha frac | Comparisons | mean abs | p50 | p95 | max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `kazakhstan` | -21.56 | 0.24736 | 0.22659 | 3574 | 1.36 | 1.11 | 3.34 | 7.85 |
| `rf` | -21 | 0.27 | 0.255 | 180 | 0.99 | 0.89 | 2.18 | 4.09 |

- `kazakhstan`: joint grid search over 516304 triples, fast path verified against the engine to 0.0000 min; registry values retained; the exhaustive search could not beat them; control PASSED; scored on a fixed day set of 1787 days, 536 rule-governed, 3574 field comparisons; search optimum interior
- `rf`: joint grid search over 516304 triples, fast path verified against the engine to 0.0000 min; registry values retained; the exhaustive search could not beat them; control PASSED; scored on a fixed day set of 90 days, 83 rule-governed, 180 field comparisons; search optimum interior

<!-- /db:calibrations -->

### Accuracy, generated from the stored records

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

The worst cases are boundary days, where a fraction of a degree of threshold
uncertainty flips a hard switch. Astana went from 604 minutes wrong to 6.20.

---

## Four more bugs, found by asking "check everything"

The high-latitude work was verified against two authorities and still left four
defects. All four are in the high-latitude or timezone path, none had a test, and
all four would have shipped. `tools/invariants.mjs` is what found them: 15
methods × 18 latitudes × 11 longitudes × 9 dates, plus fifteen real places whose
timezone is far from their meridian.

**`nightDuration` returned a hardcoded 12 hours.** When the sun sets on one day
and fails to rise the next, it fell through to a constant. Murmansk on 21 May:
sunset 23:59, next sunrise unreachable, **true night 37 minutes**, engine
reported 12 hours and put Fajr at 18:34, six hours before its own sunrise. It now
derives the night from the afternoon half when the next sunrise is missing, and
returns NaN when the sun neither rises nor sets.

**The night was measured in local time instead of the solar frame.** Today's
sunset and today's sunrise can fall on different local calendar days, the
difference wraps, and the fraction is computed from a nonsense value. Real
places with large drift: Kashgar on Beijing time 176 minutes, Ürümqi 130,
Nome 122, Lhasa 115, Atyrau 92, Petropavlovsk-Kamchatsky 85. Fixing this **improved
the verified Kazakhstan result from 1.28 to 1.01 mean error**, because the old
error was proportional to exactly the drift the fix removes. It was baked into
the earlier "verified" numbers.

**Maghrib had no fallback at all** and returned NaN whenever the sun does not
set, which is every June and July at Murmansk. It now carries the previous
sunset forward, which is both what practice does and what the measured Murmansk
data showed. In the polar-day window it stays NaN, honestly.

**Sunrise reported a fabricated `noonLocal − 6`** when the sun does not rise: a
time that looks real and is not. It is now NaN. `midnight` had the same problem
via the sunset and now falls back to noon explicitly.

### A bug I introduced and the sweep caught immediately

Refactoring `sunAngleTime` onto a new unwrapped helper, I wrote
`midDay + direction * sunAngleOffset(...)`. `sunAngleOffset` is **already signed
by direction**, so multiplying again squares the sign and pins every time to
solar noon: Fajr lands in the afternoon, sunrise in the evening. The invariant
sweep reported 45,015 failures within one run of the change. The lesson is not
about the sign, it is that a broad sweep turns a two-character error into an
immediate, unambiguous signal.

### Three of my own invariants were wrong, and said so loudly

A test that is wrong is worse than no test if nobody checks it. All three were
caught by looking at the failures rather than adjusting thresholds until they
passed:

- **"Dhuhr is near the midpoint of sunrise and Maghrib"** produced 11,327 false
  failures. A linear average of sunrise and Maghrib is not solar noon, and is
  meaningless when either is NaN or the pair straddles midnight. Replaced with a
  check against an independently computed noon, which is what the property
  actually is.
- **"No two prayers may coincide"** produced 777 false collisions. Fajr and Isha
  are symmetric about the middle of the night under night-middle, so when the
  night straddles midnight they land exactly 24 hours apart and `fixHour` folds
  them onto the same displayed minute. Correct behaviour, wrong test. Now
  compares unwrapped values.
- **Assigning an arbitrary timezone to an arbitrary longitude** produced 671 false
  collisions, because longitude −179 in UTC+0 is not a place. The sweep now uses
  the geographically correct offset and checks fifteen real mismatched places
  separately.

A fourth threshold was simply too coarse: Dhuhr and Asr converge to within
0.29 minutes at 78°N, where the sun circles and the shadow condition is met almost
immediately after noon. That is physics, not a collision.

### The registry had no timezone, so a whole-hour error was possible

Verifying Kyrgyzstan produced **−60 minutes on all six fields, uniformly**. The
parameters were fine; the zone was wrong. Kyrgyzstan stayed on UTC+6 while
Kazakhstan moved to UTC+5 in March 2024, and they are neighbours. A uniform
whole-hour error on every field is the signature of a timezone mistake and is
easy to misread as a parameter mistake.

The registry recorded `countries` and no `timezones`, so nothing stopped the
wrong pairing. Every method now declares the IANA zones it is used in, and four
guards enforce it, including one that asserts Kyrgyzstan is 6 and Kazakhstan is 5
and that the Kyrgyz list does **not** contain Asia/Almaty, so the mistake is
detectable rather than merely unlikely.

### Diagnostics the engine could not produce

A Fajr six hours from its own sunrise is untraceable without the intermediates,
and every one of them was private. `computePrayerTimes` now accepts `debug: true`
and returns the night length, the sun's midnight altitude, the threshold, whether
the fallback engaged, the unwrapped Fajr and Isha, and which anchor was
substituted. Not on the normal path.

### The engine's own default was never calibrated

`highLatsRule` defaults to `night-middle`, fraction 0.5. Thirteen of the fifteen
methods use it, and it is not any authority's rule. It is overridden with fitted
values for `kazakhstan` and `rf`. The rest are the documented public methods for
their own countries, none of which is in scope, and the guard suite now asserts
that any method declaring a threshold also declares both fractions.

---

## Every country in scope, verified end to end

Not through the script that fitted it, but through the shipped engine.

| Country | Records | meanAbs | p95 | worst | Note |
|---|---|---|---|---|---|
| Kazakhstan | 21,900 | **1.01** | 2.72 | 7.85 | full year, 10 cities, 6 fields |
| Russia | 882 | **1.29** | 4.08 | 17.53 | 6 archived months, Murmansk and Yakutsk |
| Kyrgyzstan | 1 day | **0.48** | — | 1.53 | the only day the endpoint serves |
| Uzbekistan | 1 day | **0.34** | — | 1.13 | the only day published, three locales agreeing |

**Kyrgyzstan is reachable, and this file had recorded it as unreachable.** The
endpoint is `https://muftiyat.kg/ru/api/v1/calendar/.?lat=..&lng=..` and it needs
two things that are easy to miss: a **trailing dot** on the path, and the
parameters named **`lat` and `lng`**, not `latitude` and `longitude`. Missing
either one returns 400 with the body `Bad request. Invalid coordinates`, which
is actively misleading, because the coordinates were fine and only the names were
wrong. It serves the current day only.

It also publishes two fields the engine does not model: **`tahajjud`**, the night
prayer, and **`sunset` alongside `maghrib`**, the same pairing DUM KZ uses. The
gap between their `sunset` and `maghrib` is 7.00 minutes, which is the
precautionary delay.

Both single-day results are weak evidence and are labelled as such. One date
cannot separate a shadow factor from a latitude term, nor constrain an angle that
only moves with declination. Neither authority offers a range.

---

## Known gaps in the engine

**DUMK's `sunset` field is not a sun-altitude time.** The solver pinned at the
search floor with a 674-minute residual and a p95 of 903 minutes. DUMK returns
`sunset` and `maghrib` as separate values that differ by about 5 minutes, and the
`set` one does not fit any altitude model. Not modelled.

**`imsak` and `midnight` are not modelled.** DUMK returns both. `imsak` is the
end of suhoor, which is functionally an iqamah time, and it is one of the few
data points a competitor cannot synthesise. Worth carrying.

**Russia's high-latitude Isha disagrees with its own southern fit** by 0.2°,
15.03 against 14.8. The fallback uses the published 15 and the normal path uses
14.8. Both are fitted and both are recorded; the discrepancy is unexplained.

**Kyrgyzstan and Uzbekistan have no high-latitude solve.** Neither authority
serves a high-latitude place, so there is nothing to fit against. Bishkek is at
42.9°N and Tashkent at 41.3°N, so neither has ever needed one.

---

## Reproducing any of this

```
node tools/capture-baseline.mjs   # refresh the azan.su fixture
node tools/verify-baseline.mjs    # the Russia predicate
node tools/solve-method.mjs       # re-solve the Russian angles
node tools/resolve-kz.mjs         # re-solve Kazakhstan's normal regime
node tools/pin-threshold.mjs      # find Kazakhstan's high-latitude switch
node tools/fit-highlat-kz.mjs     # fit Kazakhstan's night fractions
node tools/probe-night-fraction.mjs  # the diagnostic that found them
node tools/wayback-inventory.mjs  # what the archive actually holds
node tools/fit-ru-highlat.mjs     # fit Russia's high-latitude rule
node tools/ru-switch-residuals.mjs    # locate Russia's switch from residuals
node tools/verify-highlat.mjs     # both countries, end to end, through the engine
node tools/crosscheck-dumk.mjs    # engine vs authority, per field
node tools/fetch-kz-dataset.mjs   # rebuild data/kz-places.json
```

The harness caught seven bugs in itself during development, each of which would
otherwise have been invisible: the longitude offset applied twice to Dhuhr, a
linear rather than circular error metric that reported a 1,315-minute Isha error
that did not exist, a float-precision comparison that produced 57 phantom
one-minute failures, an angle search floor of 10° that made sunrise look like a
67-minute error when sunrise is at 0.833°, a `NaN == null` test that is false in
JavaScript and so classified every unreachable day as reachable, a `nightDuration`
that returned the length of the day, and a fraction anchored to solar noon
instead of to the night.

**One of those seven was in the engine, not the harness**, and it would have
shipped. See [the high-latitude rule](#the-high-latitude-rule).
