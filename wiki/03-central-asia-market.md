# Central Asia Market

Retrieved 2026-09-27. Note the sourcing caveat at the bottom: the competitive
landscape comes from DuckDuckGo, because scripted Google search was unavailable
to the agent that ran it. The Kazakh-language Google SERP was checked directly
by a browser session and is marked as such.

---

## Shape of the market

**No dominant site in any of the five countries.** Compare that with Russia,
where 20-plus sites fight over the same head terms and none wins. Central Asia
is fragmented, and in Turkmenistan there is no local competitor at all.

| Country | Competitive intensity | Local ccTLD presence | Ad market viable |
|---|---|---|---|
| Kazakhstan | moderate, fragmented | strong, `.kz` wins | yes, Yandex Direct is first-class |
| Uzbekistan | high, four `.uz` sites competing with each other | very strong | yes |
| Kyrgyzstan | low, and the authority owns slot 1 in both languages | strong | not researched |
| Tajikistan | lowest in the region | strong, most locally owned | **no** |
| Turkmenistan | **none** | **zero `.tm` domains rank** | **no** |

Turkmenistan returned Turkish and Iranian-origin sites for a Turkmen-language
query. That is uncontested ground, but with no authority content and no ad
market it is a trap rather than an opportunity.

---

## The authority gap is the opening

In **Kazakhstan**, the official authority `muftyat.kz` appears at position 6 for
the Kazakh-language query and **does not appear at all** for the Russian-language
query. Russians in Almaty search Russian terms and get no authority source.

In **Kyrgyzstan**, `muftiyat.kg` holds slot 1 in both languages.
In **Tajikistan**, `shuroiulamo.tj` holds slot 1 in both languages.

So the pattern is: local-language search surfaces the authority, Russian-language
search does not, and Russian-language search is where the commercial competitors
sit. Every site profiled serves the Russian query and none serves the authority's
data.

**Nobody is shipping the authority's output.** The Kazakhstan API gives 5,694
places with an official method, plus `imsak`, `sunset` and `midnight` as separate
fields. Not one of the 18 sites profiled uses it.

---

## Feature gaps, uncontested

**Iqamah: essentially nobody shows it.** Across 18 sites profiled, only `sajda.com`
returned any iqamah or takbir signal. The Kazakhstan API already carries `imsak`,
the end of suhoor, which is functionally an iqamah. This is the one piece of
data that cannot be synthesised from coordinates, which makes it the only
genuinely defensible moat in the category.

**Structured data: 11 of 18 sites have zero JSON-LD.** Only `namaz.today`,
`namazvakti.ru` and `vaqtinamoz.asia` do it properly. `faqpage` and
`breadcrumblist` are uncontested and directly relevant to "when is Fajr in
Almaty" phrasing.

**Nobody serves Arabic script.** Not one commercial site offers an Arabic-script
UI. The authorities do: `muftyat.kz` has `/ar/`, `muslim.uz` has `/ar/`,
`shuroiulamo.tj` publishes in العربية. Tajikistan has officially reintroduced
Arabic script for the state language. This is free differentiation if Tajik and
Uzbek in Arabic script are in scope, and it is a two-way page with almost no
competitive cost.

---

## Where the archives already are taken

This was the planned differentiator from the Russian audit, and it is **already
occupied** in the two revenue markets:

- `namozvaqti.uz` publishes separate `main`, `oylik` and `yillik` sitemaps, i.e.
  today, month and year as distinct surfaces.
- `5namaz.com` generates `/{country}/{region}/{city}/{year}-{month}/` and has
  **49,998 URLs in one sitemap file**.
- `azan.kz` has dated month URLs and PDF and DOC export.
- `namazvakti.ru` has 134 per-region sitemaps.

`5namaz.com`, the largest by URL count, **monetises not at all** as far as can be
detected. That is worth knowing: URL volume in this market does not imply a
business.

Month and year archives are infrastructure, not differentiation. They are still
the right thing to build, but they will not win.

---

## Language reality

| Country | Official | Script in web use | Notes |
|---|---|---|---|
| Kazakhstan | Kazakh, Russian | **Cyrillic** dominant | Latin transition legally provided for but stalled in practice. Ship Cyrillic Kazakh first |
| Uzbekistan | Uzbek (Latin), Karakalpak | Latin official, **Cyrillic still very widely used** | See the warning below |
| Kyrgyzstan | Kyrgyz, Russian | Cyrillic | |
| Tajikistan | Tajik, Russian | Cyrillic on the open web, **Arabic officially reintroduced** | Both needed |
| Turkmenistan | Turkmen (Latin) | Latin official since 1993, modified Arabic introduced experimentally | |

**Uzbekistan's Latin orthography is mid-legislative-change right now.** On
10 September 2026 the Senate approved moving Uzbek to an updated Latin alphabet
of 28 letters plus apostrophe, replacing 26 letters and 3 digraphs, with the
"NG" construction dropped, on a phased basis. It went to the President.

Consequences: the letter inventory for `uz-latn` will shift, and Cyrillic
Uzbek remains a large live indexed surface (`namoz-vaqti.uz/kirill/`). **Both
scripts must be supported, and the Latin one needs to tolerate change.**

**No search-volume data was obtained for any of the five countries.** The
observation, not a measurement: local-language queries surface more local ccTLDs
and the authorities, while Russian-language queries surface more international
competitors. That is directional evidence that local-language search is the
higher-authority-intent segment. It is not a traffic share, and it should not be
planned against as one.

---

## Ad economics

**Yandex Direct dominates**, present on 12 of 18 sites profiled. **Google AdSense**
on 5. An explicit scan for adsterra, hilltopads, propellerads, exoclick, popads,
mgid, taboola, outbrain, criteo, bidvertiver, trafficjunky, clickadu, monetizer,
adcash, revcontent and zedo returned **zero hits across all 18 sites**. This
market runs on Yandex and AdSense and nothing else.

The floor is high and the ceiling is low. Yandex Kazakhstan's official pricing
page states a **minimum order value of 100,000 KZT including VAT**, which locks
small publishers out of the primary network's minimum spend and partly explains
the large no-ads cohort. Reported CPC in Kazakhstan is 50 to 120 KZT in large
cities and 20 to 60 KZT in regions, from a commercial secondary source, so
indicative only.

**Realistic revenue markets are Kazakhstan and Uzbekistan.** They are the only
two with working local ccTLD competition, a Yandex Direct presence, and a
confirmed citable official method. **Do not build a display-ad revenue model on
Tajikistan or Turkmenistan.**

---

## Google is currently serving broken answers

Checked directly in a browser session, `hl=kk gl=KZ`, query
`намаз уақыты Алматы`. The AI Overview reads:

> «Күн шығуы: **11:46** (Күн шыққаннан кейін…)»

11:46 is the **Dhuhr** value from the source the Overview cites. The Overview
relabelled the noon column as sunrise. It also produced
«Құптан намазы: Кестеге сәйкес түн ортасына дейін жалғасады», which is
meaningless.

**The source data is correct.** Solar noon in Almaty on 27 September 2026 computes
to 11:52, day length about 11h50m, giving sunrise about 05:57 and sunset about
17:47, and `azan.kz` publishes 05:42 and 17:44. The data is fine; the summary
garbled the columns.

Two readings. First, a page with unambiguous labels and clean structured data has
a real chance of taking that slot, because the incumbent answer is visibly
wrong. Second, and less comfortable: **do not trust AI Overviews in this vertical.**
Verify against the source. An earlier note in this project blamed this Overview
for bad data when the data was good, which is the same mistake twice.

---

## Competing sites, profiled

Ad tech and structured data from raw HTML, 2026-09-27.

| Site | Languages | Scale | JSON-LD | Ads |
|---|---|---|---|---|
| `azan.kz` | ru, kk | 1,743 sitemap URLs | none | Yandex Direct |
| `5namaz.com` | ru | **49,998 URLs** | none | **none** |
| `namaz.today` | ru | ~1,001 | yes, richest | AdSense |
| `namozvaqti.uz` | uz-latn, uz-cyrl, ru, en | 5 sitemaps | none | Yandex + AdSense |
| `namozim.uz` | uz, uz-cyrl, ru, en, tg, ky | — | yes, incl. MobileApplication | Yandex |
| `azonvaqti.uz` | uz-latn, uz-cyrl, ru, tg, kk, ky | — | none | Yandex + AdSense |
| `namoz-vaqti.uz` | uz-latn, uz-cyrl, ru, en, kk, ky, tg, **tk** | — | yes | none |
| `vaqtinamoz.asia` | ru, tg, ky, kk, uz, uz-cyrl | 10 sitemaps | yes | Yandex |
| `time-namaz.com` | ru | 201 country sitemaps | yes | Yandex + AdSense |
| `namazvakti.ru` | ru | 134 region sitemaps | yes, richest | Yandex |
| `namaz.day` | **13 languages** | — | none | AdSense |
| `takvim.tj` | ru | 19 cities, cites the authority | none | none |

Only `namaz.day` and `namoz-vaqti.uz` go beyond Russian plus one local language,
and only `namoz-vaqti.uz` serves Turkmenistan at all.

Globals that rank in every country: `sajda.com`, `5namaz.com`, `namaz.today`,
`islamicfinder.org`, `azan.info`, `halalguide.me`, `kogdanamaz.online`.

**Unattributed, with a correction.** An earlier version of this file listed
`azan.info` as ranking with "no visible brand presence" and grouped the
`vremya-namazov.com` / `vremya-namazov.su` / `vremya-namaza.net` /
`vremya-namaza.org` set as one operator running near-duplicate domains. **Both
claims were wrong.**

`azan.info` is not opaque. It states that its Kazakh times are PrayTimes.org
adjusted by the Spiritual Administration of Muslims of Kazakhstan and links
`muftyat.kz`, and that its Kyrgyz times come from `muftiyat.kg`. It cites the
same two authorities this project uses, and covers 26 of Kazakhstan's places
against our 5,694. It was recorded as unreadable because **my probe used a
25-second timeout and the site answers in 30 to 48 seconds.** That is a false
negative created by the measurement, not by the site.

The vremya domains are **not** one operator. Different themes, different Metrika
IDs, 500 cities against 23,114. The actual shared link is
`vremya-namaza.net` and `namazwaqyti.com`, which share the `namaz` theme.

### Coverage, measured against declared counts

| Site | Declared | Observed | Note |
|---|---|---|---|
| namaz.day | — | **19,703** city URLs | 20-part sitemap followed to exhaustion. Paths are `/city/<slug>` |
| vremya-namaza.net | — | **23,114** across 171 countries, **230** in Central Asia | |
| vremya-namazov.com | 1,500 | 500 cities × 3 paths | |
| namazwaqyti.com | **425** | 228 on the homepage | transliterated to `/alma-ata/`, not `/almaty` |
| sajda.com | — | **145** Central Asian places | needs a `/en/` prefix |
| azan.info | — | **33** Central Asian places | sources from muftyat.kz and muftiyat.kg |
| takvim.tj | 19 | 19 | see below |

Two earlier 404s were wrong URL shapes rather than blocks, and one earlier 403
was path-scoped: every `sajda.com/prayer-times/*` path returns
`cf-mitigated: challenge` while the site root answers 200 to the same bare
request. The site is not blocked, its sub-paths are.

### takvim.tj publishes fake precision

`takvim.tj` is ranked first for Dushanbe in both languages, and its nineteen
"cities" are **one Dushanbe table plus a fixed minute offset per city**:
`shifts = [0, 5, -9, -7, ...]`. Selecting Khorugh does not recompute anything, it
moves the clock.

A minute offset cannot reproduce another city. Tajikistan spans 67.4°E to 74.8°E,
which is 30 minutes of solar time, and latitude-dependent quantities do not
shift by a constant at all. **Fajr, Isha and Asr for every city except Dushanbe
are therefore wrong rather than merely approximate.** This is the number one
result for the capital of a country with 2.8 million people.

Its Hijri date is the Kuwaiti algorithm hand-patched with a `day_changer` of
1524, corrected by hand roughly twenty times since 2014. That is why its Hijri
drifts.

`namazvakti.com`'s JSON-LD is **syntactically invalid**, missing a comma after
`organizer.url`, so its structured data is worth nothing as served. Its archive
pages also carry 7 columns while its own homepage shows 12, so the archive is
thinner than the front page.

### iqamah: no supply, still no evidenced demand

Worth stating precisely, because the two halves are easy to conflate. **No
site in the region publishes a real iqamah time.** The three that come closest
all stop short: e-corlu's "Adhan" page for Almaty Maghrib is `17:49`, which is
the prayer time itself relabelled; vremya-namazov's `Рекомендация` column reads
like an iqamah field but holds prose advice; vremya-namaza.net has end-of-suhur
and start-of-iftar, which are window boundaries rather than an iqamah.

So the field is genuinely unclaimed. That is **supply** being absent, and
[09-market-reality.md](09-market-reality.md) establishes **demand** is unevidenced,
with the 1,000,000-download Kazakh app shipping without it. Both can be true at
once and the conclusion is unchanged: unclaimed is not wanted.

---

## Sourcing caveat

The competitor lists and SERP tables above were gathered via DuckDuckGo HTML
search, because the agent running that pass had no working Google search tool.
**That is not Google SERP data and ranking sets will differ materially.** Treat
the domain lists as "who competes here", not as Google rank order. Only the
Kazakh-language AI Overview block was verified in a real Google session.

`archive.org` is DNS-blocked in this environment, and `muftiyat.kg` returns an
infinite redirect loop to scripted requests, so no archived snapshot could be
retrieved for it.
