# 14 — Competitive landscape: first findings

**Status: partial.** Web access was unavailable for most of 2026-10-05/06 and returned on the
first attempt after it did. This file records what one search actually established, which
includes a finding that weakens this project's central claim. It is not a finished study and
should not be read as one.

Date of the searches: 2026-10-09. All URLs were returned by search; the page bodies were not
re-read in full, so treat each summary as *reported by the search index*, not as verified.

---

## The finding that matters: the differentiation is narrower than assumed

### `ezanim.app` — does the same thing, and says it better

https://ezanim.app/prayer-times/kazakhstan

From the indexed content, verbatim in substance:

- "Kazakhstan's muftiate publishes both a national timetable **and the engine behind it**. The
  app reproduces the engine, not the table."
- "This is **not** a country without an authority… **It is not served here, and these pages say
  so** rather than implying otherwise."
- "In an eight-city sample checked against the muftiate's own annual API the two agreed, **but
  a sample is not a country-wide guarantee**. **No zero-minute claim is therefore made** for
  Kazakhstan."
- "Kazakhstan moved onto a single zone in March 2024… **any table that treats Kazakhstan as one
  horizon will be wrong at the edges**."

**This is the same thesis as ours, executed by someone else, with a smaller scope.** The
"solved not published" disclosure, the refusal to make a zero-minute claim from a sample, the
per-city computation, the naming of the authority as not-served — all of it is here already.

What that means, stated plainly: **"we publish only what we can defend" is not a unique
position.** It is a defensible one, and this project has more of it than that site does — 1,642
places against a handful of Kazakh cities, and a claims-per-country evidence model that
distinguishes "365 days at 10 places" from "one day at one place". But it is a *degree* of
defensibility, not a *category*. Any positioning that implies otherwise is false.

The honest version of the claim: **we hold evidence for five countries and state its density
per country.** The dishonest version, which this project has been implicitly making, is that
we are the only site that bothers to check at all.

### `omarchy-prayer-times` — the same honesty architecture, as a desktop tool

https://github.com/AvazbekNurmatov/omarchy-prayer-times

A desktop prayer-times utility with an explicit tier system per country:

| flag | meaning |
|---|---|
| `authority` | compared against the authority's own published table |
| `default` | the conventional pairing — believed right, **not** verified |
| `fallback` | no mapping; Muslim World League with a standard asr |
| `user` | you set it yourself |

And: "**Only Uzbekistan is `authority` today.** The other 30 countries are informed defaults.
This is deliberately not marketed as globally verified, because it is not."

Two things to take from it:

1. **The tier vocabulary is better than ours.** We express the same idea as prose on a page.
   They express it as a flag a machine can read, and they refuse to upgrade a tier without a
   Tier B adapter that fetches the authority's own table. That is more rigorous than our
   arrangement and cheaper to audit.
2. It also reports the honest negative: **"a sample from eight cities is not a promise about a
   hundred and twenty-five"** — the same reasoning that made us state per-country density
   instead of a single accuracy number.

### `vaqtinamoz.asia` — closer competitor, more languages, weaker claim

https://vaqtinamoz.asia/about

735+ cities across TJ, KG, KZ, UZ, RU. **Six locales**: Russian, Tajik, Kyrgyz, Kazakh,
Uzbek (Latin *and* Cyrillic) — so three locales we do not have (kk, ky, and Uzbek Cyrillic).

Its honesty is real but softer than ours: official schedules for TJ/KG/KZ, astronomical
calculation for UZ/RU, marked "calculated data" where that applies. It states plainly that
"Where the official source does not publish a separate schedule for a small settlement, the
time is calculated astronomically from the city's coordinates." It does **not** appear to
publish a per-country evidence density, and it does not appear to publish the underlying
parameters anywhere a reader can check them.

Its locale coverage is better than ours. Ours is better on: evidence density, the parameters
being published, and the machine-readable layer.

---

## The finding that changes the build: the Kazakh authority has an open API

https://namaz.muftyat.kz/ru/namaz/api/

The Spiritual Administration of Muslims of Kazakhstan publishes:

- a city list at `api.muftyat.kz/cities/` with slug, lat, lng, timezone;
- prayer times at `api.muftyat.kz/prayer-times/{year}/{lat}/{lng}`;
- monthly and annual downloads.

**This is the strongest verification source in the entire project and we are not using it.**

Our current Kazakhstan evidence is 3,650 records over 10 spots, collected from the published
timetable. An API returning a whole year for arbitrary lat/lng would let us verify *every*
Kazakh city rather than ten spots, and it would do so against the authority's own engine
rather than against a transcription of its table — which is the distinction `ezanim.app` makes
and this project currently does not.

**Action, highest value on the site:** replace the Kazakhstan evidence source with the
authority API. Expected effect: the KZ figure in the accuracy claim goes from "10 spots" to
"94 places", which is a categorical change in what the site can honestly say.

Cost: the API's terms, rate limits, and stability are unknown. Check before depending on it,
and cache aggressively so a rate limit never becomes a build failure.

`ezanim.app` also reports that Kazakhstan abolished its two time zones in March 2024 and does
not observe DST, so one clock now spans more than forty degrees of longitude — **Maghrib
arrives nearly two hours apart in Oral and Oskemen on the same evening.** Any table treating
Kazakhstan as one horizon is wrong at the edges. Worth confirming against our own data.

## VERIFIED 2026-10-09: the API is live, and it is larger than this project

`GET https://api.muftyat.kz/cities/` returns **HTTP 200**, Django REST framework, paginated,
and reports:

```json
{ "count": 5694,
  "next": "https://api.muftyat.kz/cities/?page=2",
  "results": [
    { "id": 11256, "title": "Шоқпар (ст.)", "lng": "74.373333", "lat": "43.821389",
      "timezone": "5", "region": "Жамбыл облысы", "district": "Шу ауданы", "distance": null },
    { "id": 3, "title": "Астана қаласы", "lng": "71.433333", "lat": "51.133333",
      "timezone": "5", "region": "Республикалық маңызы бар қалалар", "district": null,
      "distance": null } ] }
```

It exposes field filters (district, city type, region, latitude, longitude, distance) and
ordering including **`title_ru`**, so Russian names are available from the source rather than
transliterated.

### What this means, precisely

| | this project | the authority |
|---|---|---|
| Kazakh places with official coordinates | **94** | **5,694** |
| coordinates from the authority | no — GeoNames | yes |
| region and district | derived, 131 regions | yes, per settlement |
| Russian name from the authority | transliterated | yes |

**We are using GeoNames for a country whose religious authority publishes 5,694 of its own
settlements with coordinates, region, district and Russian name, at no cost, with no rate limit
apparent and no key.** That is the single largest quality gap found in this project, and it
is not a content gap — it is a source-choice error.

### The times endpoint is not yet located

The documented example is `namaz.muftyat.kz/api/times/{year}/{lat}/{lng}` — note the path is
**`/api/times/`**, and the host is `namaz.muftyat.kz`, not `api.muftyat.kz`. The variant this
project first tried, `api.muftyat.kz/prayer-times/2026/43.238949/76.889709`, returns **404**.

So: **the city list is confirmed live; the times endpoint is not.** Before anything is built
on it, the working URL has to be found and one response inspected for field names, date range
and rate-limit behaviour. Guessing at the shape of a verification source is how a false
accuracy claim gets in.

### What changes if it works

The Kazakhstan evidence claim goes from

> 3,650 records over 10 spots · 13 of 94 published places within 25 km of a checked spot

to something on the order of **94 places checked against the authority's own engine**, which
is a categorical change in what the site can honestly say — not an improvement in precision
but in coverage.

### Why this was not found earlier

Nobody looked. The project's evidence layer was assembled from published timetables, and the
assumption that the schedule and the data behind it were the same artefact went unexamined.
`ezanim.app` found it, and said so publicly, and built its Kazakhstan pages around it.

**That is the lesson worth more than the API:** the competitive research was supposed to
happen before the evidence layer, not after. Two days of localisation would have been spent
differently with this known.

---

- `kogdanamaz.ru` — 600 cities across RU/KZ/UZ/UA and others, with year/month archives. Index
  surface looks like ours; quality unexamined.
- `islom.uz` — has **no** prayer-times endpoint; publishes city coordinates and does the
  astronomy in the browser, configured Fajr/Isha 15.5°, Hanafi, Shom +4 min. Per
  `omarchy-prayer-times` this was reproduced exactly for Tashkent on 2026-08-15. **Our UZ
  figure is one day at one place**; if islom.uz's configuration is reproducible it could be
  verified properly rather than sampled once.
- `namozvaqti.uz` — reported as differing from islom.uz by a few minutes on Peshin, Shom and
  Xuftun. Two Uzbek sources that disagree is worth knowing about before we publish a single
  Uzbek figure.
- `api.aladhan.com` — the de facto fallback for the whole world, and the thing
  `omarchy-prayer-times` uses as its Tier A oracle. Not a competitor but a reference standard;
  worth a direct three-way comparison on our own output.

---

## What this changes about positioning

| claim | verdict |
|---|---|
| "We publish only what we can defend" | **true, not unique.** Say it as a standard we meet, not a category we invented |
| "Five countries, with evidence density stated per country" | **true and defensible.** This is the real claim |
| "We publish the parameters so you can check them" | **true**, and shared in spirit with ezan.im. Our version is per-method and machine-linked |
| "Nothing else bothers to check" | **false.** ezanim.app and omarchy-prayer-times both check and both say so |
| "Best prayer times in Central Asia" | **not supportable.** `vaqtinamoz.asia` has 735 cities and six locales |

The defensible position, in one line: *five countries, and for each one an explicit statement
of how much published evidence exists — including where there is almost none.*

---

## Open, and not yet done

- Every competitor page here needs reading in full, not from a search snippet.
- No traffic, revenue or keyword data has been obtained. None is guessed.
- Telegram and app-store distribution are unexamined and may matter more than SEO.
- Monetisation is unexamined. A factual reference page plausibly has near-zero ad value, and
  that is worth confirming rather than assuming.
- The Kazakh API's terms and stability are unknown and gate the highest-value item above.