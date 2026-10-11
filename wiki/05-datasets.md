# Place Datasets

Where the coordinates come from, what has been saved, and the schema problems
that turned up while building it.

---

## Saved: Kazakhstan, 5,694 places

`data/kz-places.json` and `data/kz-places.csv`, built by
`node tools/fetch-kz-dataset.mjs` on 2026-09-27.

| Property | Value |
|---|---|
| Source | `https://api.muftyat.kz/cities/` |
| Source kind | official Islamic authority |
| Declared count | 5,694 |
| Fetched | **5,694** — matches exactly |
| Regions (oblysy) | 18 |
| Districts (aудany) | 174 |
| UTC offsets present | 5 only, uniformly. Consistent with the single-zone Kazakhstan that began 2024-03-01 |
| Bounding box | lat 40.599543 to 55.405802, lng 46.760176 to 86.563673 |
| Pagination | required following the `next` cursor for 200 pages |

This **replaces the gazetteer route for Kazakhstan.** A GeoNames or Overpass
import would give names, coordinates and an admin hierarchy, but this gives the
same fields from the same institution that owns the prayer times, so the
coordinates and the method share an authority. It also reaches railway halts and
single-settlement entries that a city-level gazetteer misses, which is where the
long-tail demand in this market actually lives.

### Schema per record

```
id, name, slug, lat, lng, utcOffsetApi, region, district
```

### Two problems found while building it

**1,792 slug collisions. The rate is the finding, not the raw count.** The
examples are pairs of *identical names* in different districts:

```
atameken:   Атамекен / Атамекен
abay:       Абай / Абай
dostyk:     Достық / Достық
karabulak:  Қарабұлақ / Қарабұлақ
```

**Correction, added 2026-09-27 after the Uzbekistan pass.** An earlier version of
this file presented 1,792 as a property of Kazakhstan. It is not. It is a
property of the DUMK dataset, which is a curated list of 5,694 settlements. A
GeoNames pull of the same country yields 68,875 features, 13,563 of them class P,
and produces **5,217 collisions, 38.5%**, under an identical definition. The two
numbers are not comparable and the raw count should not be quoted.

The *rate* is the durable finding and it replicates well:

| Dataset | Records | Collisions | Rate |
|---|---|---|---|
| DUMK API, Kazakhstan | 5,694 settlements | 1,792 | **31.5%** |
| GeoNames, Uzbekistan | 11,157 all features | 2,644 | **23.7%** |
| GeoNames, Uzbekistan, class P only | 8,010 | 2,448 | **30.6%** |

Roughly a third of settled places share a name with another place, and the
collision is usually *within one country*, not across borders. **`name` is not a
key in this domain. `name + admin1 + featureCode` is.** This must be settled
before any page is generated, because changing URL structure afterwards is a
migration across thousands of pages.

**The API's `limit` and `page` parameters do not behave as a normal paginator.**
An early attempt using `limit=1000&page=N` returned 729 unique titles across 9
pages against a declared count of 5,694. The tool now follows the `next` cursor
to exhaustion and reaches the full 5,694. Any bulk import must do the same.

The `distance` field present in city responses, currently always `null`, implies
the endpoint supports proximity search server-side. Worth using for the
"cities near me" hub rather than computing it in the browser.

---

## Measured source comparison, and the remaining four countries

Coverage counted as P-class features, 2026-09-27. Every count measured, not taken
from documentation.

| Source | Licence | Key? | RU | KZ | UZ | KG | TJ | TM | Total |
|---|---|---|---|---|---|---|---|---|---|
| GeoNames country dumps | CC BY 4.0 | no | 203,205 | 13,563 | 8,010 | 2,555 | 2,801 | 1,462 | **231,592** |
| OSM via Overpass | ODbL 1.0 | no | not measured | 7,305 | 8,074 | 2,481 | 2,325 | 2,228 | — |

`allCountries.zip` is 402 MB and unnecessary. The six country files total under
20 MB.

**`cities500.zip` cannot fill 10,000 places.** Only 5,790 places with population
at or above 500 exist across all six countries. Use the country files and apply
your own quota.

**Uzbekistan has no authority source at all.** 21 candidate API, JSON, CSV and
ICS paths on `muslim.uz` all returned Yii2 404. The timetable is a hardcoded
literal string for Tashkent only, with no city selector and no date parameter.
No bot protection, so this is a genuine absence rather than a block. The saved
`data/uz-places.json` therefore comes from GeoNames.

### The undocumented directory worth knowing about

```
https://download.geonames.org/export/dump/alternatenames/XX.zip
```

Per-country alternate names, absent from the readme but live. KZ 167,140 ·
UZ 19,800 · TJ 13,855 · KG 30,343 · TM 11,281. Same schema as
`alternateNamesV2`, roughly 130× less data for this scope. The `wkdt` value in
`isolanguage` carries the Wikidata Q-id for cross-linking.

**This closes the Uzbek Cyrillic gap** recorded further down, which is otherwise
unfillable from the main dump.

### Local-language name coverage is thin in the two weakest markets

| cc | local | Russian | English |
|---|---|---|---|
| KZ | kk 23,188 | 67,938 | 3,502 |
| KG | ky 8,399 | 8,731 | 442 |
| UZ | uz 5,271 | 1,212 | 983 |
| **TJ** | **tg 818** | 2,854 | 198 |
| **TM** | **tk 611** | 3,094 | 214 |

Tajik covers about 31% of its places and Turkmen about 43%. Fall back to `name`
and `asciiname` for the rest. Credible Tajik and Turkmen pages mean accepting a
transliterated name on a minority of pages.

### Population is unusable as a ranking field

| cc | P-class total | with pop > 0 | ≥ 500 |
|---|---|---|---|
| KZ | 13,382 | **325** | 300 |
| UZ | 7,929 | **149** | 146 |
| KG | 2,487 | **91** | 85 |
| TJ | 2,642 | **91** | 85 |
| TM | 1,421 | **164** | 145 |
| RU | 188,956 | — | 5,029 |

**97% of Russian places carry no population at all**, and in Central Asia the
figure is 92 to 98%. It cannot be used to rank or filter, and must be rendered
as **absent** rather than `0`, because GeoNames uses zero to mean unknown.
Reaching 10,000 places needs a **per-country quota**, not a global population
cut: RU 5,000 · KZ 1,500 · UZ 1,200 · KG 900 · TJ 800 · TM 600, sorted by
population descending within each country.

### Timezone must be validated, not trusted

**Correction to the table below.** It was written by comparing zone NAMES
against the country. That is the wrong test. `Asia/Samarkand` is a real IANA zone
at the same UTC+5 offset as `Asia/Tashkent`, so 6,625 Uzbekistan places carry a
name that looks wrong and is harmless. Only zones that resolve to a different
OFFSET matter, and there are 40 of those, not 122. The generated list below is
read out of the database, so it is the current answer rather than a remembered
one.

<!-- db:hazards -->

These are defects in the data, read out of it rather than remembered.

**Places whose timezone resolves to a different offset than their country** (the zone name is kept as the source gave it):

| Country | Zone as given | Resolves to | Places |
|---|---|---:|---:|
| UZ | `Asia/Bishkek` | UTC+6 | 38 |
| UZ | `Asia/Urumqi` | UTC+6 | 1 |
| UZ | `Europe/Kyiv` | UTC+2 | 1 |

<!-- /db:hazards -->

### What the sources contain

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

The earlier name-based table, for the record:

| Record | Carries | Should be | Error |
|---|---|---|---|
| Mungalovo, Amur | `Asia/Shanghai` +8 | `Asia/Vladivostok` +10 | **2 h** |
| Ust'-Bukukun, Buryatia | `Asia/Ulaanbaatar` +8 | +9 | **1 h** |
| Yepiki, Pskov | `Europe/Riga` +2 | Moscow +3 | 1 h in winter |
| 296 Russian places | *empty* | — | unknown |
| 1 Kazakhstan place | `Asia/Barnaul` +7 | +5 | **2 h** |
| 27 Uzbekistan places | `Asia/Bishkek` +6 | +5 | **1 h** |

**Kyrgyzstan, Tajikistan and Turkmenistan are 100% clean** at 2,555, 2,801 and
1,462 places. Validate by asserting the zone's `rawOffset` is in the country's
allowed set, then override or accept the residue.

### Kazakhstan's single time zone is a product problem

One UTC+5 zone with meridian 75°E spans 46.6°E to 87.0°E, which is **40.5° of
longitude, or 2h42m of solar time**. The within-country Dhuhr span is exactly
**100 minutes on every date**. On 2026-09-23: Almaty 11:45, Astana 12:07,
Kyzylorda 12:32, Aktobe 13:04, Atyrau 13:25.

**Atyrau's Dhuhr is 1h25m after clock noon.** To a user that looks broken. It
is not an error, and a site that leaves it unexplained becomes a support burden.

### Other measured traps

- **Russia crosses the antimeridian**, so a single bounding box does not work.
  Use two, or an area query.
- **The five Central Asian bounding boxes overlap heavily.** A bbox query
  returns neighbours, so filter by country afterwards.
- **A country-wide Overpass query for Russia or Uzbekistan returns 504** even
  with `out count` and a raised `maxsize`. Partition by admin-1 with `foreach`.
  The public instance reports a rate limit of 4 slots.
- **ADM1 is a FIPS code, not ISO 3166-2.** The join needs no crosswalk:
  `admin1CodesASCII.txt` is keyed `cc.ADM1` and the country row's field 10 is
  the ADM1 part. Expect `00`, meaning "no specific adm1", on 7% to 50% of
  records depending on country. A hand-built ADM1 to ISO table is about 60 rows
  if ISO codes are ever needed.
- **No country in scope observes DST**, and Russia has not since 2011. A numeric
  offset can be hardcoded at runtime, but **keep the IANA identifier in the
  data**: it is the documented field, it is what users recognise, and it is the
  only thing that survives a future reintroduction.

---

## Fields every dataset needs

Local-language name, Russian name, country, admin1, latitude, longitude, IANA
timezone, population. Which source is authoritative for which field: GeoNames
for population and the admin code, the authority for the local-language name,
and the IANA zone from `Intl` rather than from a file.

**Timezone must be resolved per date, not stored once.** Countries in this region
change their rules, and Kazakhstan changed to a single UTC+5 zone in March 2024.
`src/core/timezone.mjs` already does this correctly; a stored offset string in
the dataset is a convenience for cross-checking, not the source of truth.

---

## The nearest-cities problem — recommendation reversed

The hub crawler needs the nearest N places for each of roughly 10,000 places at
build time, and it must finish in about a minute.

**An earlier version of this file recommended a uniform grid index.** That was
wrong, and it was wrong on the criterion that matters. Benchmarks on the real
data, Node 22, k=10, equirectangular projection about the dataset's mean
latitude, verified against a full-sort reference:

| Places | Brute + full sort | **Brute + O(N·k) selection** | k-d tree total | Grid |
|---|---|---|---|---|
| 10,000 | 33,159 ms | **1,187 ms** | 827 ms | 42–177 ms, **approximate** |
| 50,000 | — | 33,879 ms | 14,983 ms | — |
| 216,817 | — | 694,171 ms | 233,165 ms | — |

**Use brute force with O(N·k) partial selection. Build no index.**

```js
const d = new Float64Array(N)
for (let i = 0; i < N; i++) {
  for (let j = 0; j < N; j++) d[j] = sq(X[j] - X[i]) + sq(Y[j] - Y[i])
  d[i] = Infinity                              // exclude self
  for (let k = 0; k < NEAR; k++) {
    let bi = -1, bv = Infinity
    for (let j = 0; j < N; j++) if (d[j] < bv) { bv = d[j]; bi = j }
    out[i * NEAR + k] = bi; d[bi] = Infinity
  }
}
```

Why the earlier recommendation failed:

1. **The constraint is not binding.** The naive version people actually write is
   the full sort, at 33 seconds. Replacing the sort with O(N·k) selection removes
   a factor of 17 and the problem stops existing. 1.19 seconds against a
   60-second budget is a 50× margin.
2. **It is exact**, verified against a full-sort reference with zero mismatches.
3. **It is about twelve lines**, with no index to build, serialise, keep in
   sync with the data, or test.
4. **The k-d tree buys 1.4× at 10,000 places** for roughly 60 lines. Even at
   216,817 places, 22× the target, it only reaches 3.0×, because building it is
   O(N log²N) with array sorts and its constant factor is high.
5. **The grid is fastest and was rejected for being approximate.** It returned a
   different neighbour set for 29 to 47 of 2,710 sampled queries even with a
   cell-boundary exactness guard, and the version that *proves* exactness is
   slower than the k-d tree, at up to 2,033 ms. "Nearest city" is shown to users
   on the page, so approximate is the wrong trade.

Revisit only above roughly 50,000 places. Precompute once at build time, store
the neighbour list, never compute it per request. Use exact haversine for the
distances you display; equirectangular is fine for ordering.

This solves two problems at once. It builds the "cities near me" link block
that every city page needs, **and it is the direct fix for the 2,053-orphan
problem found on azan.su**, where 95% of pages had no internal link at all.
