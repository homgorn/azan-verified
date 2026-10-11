# Cross-source findings, Central Asian prayer-time sites

Companion to `data/competitors-ca.json`. That file is the machine-readable
fixture and holds exactly `retrievedAt` + `sites`. This note holds the
observations that are true across more than one site, which do not belong on
any single record.

Retrieved 2026-09-27. All figures come from the raw captures in
`research/raw/`; the probe log is `research/probe-competitors.json`.

## Retrieval outcome, by target

| Target | Scripted fetch | Read how |
| --- | --- | --- |
| sajda.com | 403 on every `/prayer-times/` path; 200 on root | real browser |
| namaz.day | 200 | plain fetch |
| prayer-times.e-corlu.com | 200 (earlier 403 did not reproduce) | plain fetch |
| namazwaqyti.com | 200 | plain fetch |
| takvim.tj | 200 | plain fetch, then the AJAX fragment |
| namazvakti.com | 200 | plain fetch |
| vremya-namazov.com | 200 | plain fetch |
| vremya-namaza.net | 200 | plain fetch |
| azan.info | 200 after a 35-42 s wait | plain fetch, long timeout |

Nothing was blocked by an access control that a reader could not also pass. The
two earlier "unreadable" verdicts had different causes, and neither was bot
protection in the end:

- **sajda.com** is behind a Cloudflare managed challenge, but only on the
  `/prayer-times/` path prefix. The root returns 200 to the same bare fetch. A
  real browser loads it normally. Recorded as status 403 with
  `cf-mitigated: challenge`.
- **azan.info** was never blocked. It is simply very slow: 42.2 s and then
  35.3 s for the same URL. A 25 s timeout turns a 200 into a false negative.

Three of the earlier 404s were wrong URL shapes rather than missing pages:
namaz.day uses `/city/<slug>` and not `/kazakhstan-almaty`; namazwaqyti
transliterates, so it is `/alma-ata/` and not `/almaty`; sajda needs a language
prefix, `/en/prayer-times/kazakhstan`.

## Findings that hold across sites

### No site publishes a real iqamah time

This is the clearest gap in the market. The three sites that come closest all
stop short of the thing itself:

- **prayer-times.e-corlu.com** has an "Adhan" feature with a dedicated page per
  prayer (`&t=6..10&p=9`). The Adhan-for-Maghrib value on Almaty is `17:49`,
  which is the Maghrib prayer time itself. The Adhan page restates the prayer
  time under a different label.
- **vremya-namazov.com** has a column headed `Рекомендация` in its
  `Интервалы намазов` table, next to `Начало` and `Конец`. It reads as an
  iqamah column and is not one: it holds prose advice ("Старайтесь не
  откладывать Аср..."), and the time columns give the prayer window.
- **vremya-namaza.net** has `Конец сухура` and `Начало ифтара` as table
  columns. Those are window boundaries, not iqamah.

An actual configurable iqamah offset, per mosque or per city, is unoccupied.

### Extra time markers are the only real differentiation, and they split in two

**Doctrinal markers, Turkish convention.** namazvakti.com publishes twelve,
not the nine the brief expected: Yatsı İmsâk, Sabâh, Güneş, **İşrak**,
**Kerâhet**, Öğle, İkindi, **Asr-ı sânî**, **İsfirâr**, Akşam, **İştibâk**,
Yatsı. vremya-namazov.com has Tahajjud, Witr and Duha windows.

**Night-boundary markers, Kazakh and Russian sites.** namazwaqyti.com has the
widest set outside the Turkish convention: Tahajjud and Witr (00:39-04:09),
Ishraq (06:05-08:44), Ad-Duha (08:44-11:43), Islamic midnight (22:55) and the
last third of the night (00:39), plus sunrise and two window columns.

sajda shows Tahajjud only, alongside sunrise and Qibla bearing and distance.
e-corlu adds Suhur, Iftar and Tarawih, but only on its Ramadan pages. takvim.tj
shows rakaat counts rather than extra times. azan.info shows Suhur and Makruh
forbidden-time markers.

### Arabic script is available but thin

sajda.com, namaz.day, prayer-times.e-corlu.com and namazvakti.com each serve a
real Arabic locale. Only sajda pairs Arabic with the full Central Asian country
set, and even there 15 of the 33 Kazakh city names stay in Latin script on the
`/ar/` page (Astana, Ekibastuz, Zhangaözen, Ayteke Bi, Zharkent, Esik, Sayram,
Aqbay, Maykuduk, Saryagash, Balqash, Zhetysay, Merke, Staryy Beyneu).

namazwaqyti.com, takvim.tj, both vremya domains and azan.info have no Arabic
locale at all. namazwaqyti is the notable case: it answers `/ru/`, `/en/` and
`/ar/` on the Almaty path with HTTP 200, no redirect and a byte-identical
40,833-byte Kazakh body, so those are duplicate-content URLs rather than
translations.

### Archives are rare, and the richest site breaks its own

Only **namazvakti.com** and **azan.info** have both a month and a year archive
as real, crawlable URLs.

- namazvakti: `/Monthly.php?&cityID=N` (69 rows) and `/Yearly.php?&cityID=N`
  (449 rows). Both carry only seven columns. İşrak, Kerâhet, Asr-ı sânî,
  İsfirâr and İştibâk are dropped, so the twelve-marker home page is not
  reproducible from its own archives.
- azan.info: `/asr/month/<city>` and `/asr/year/<city>`, both HTTP 200, plus
  `/asr/day/<city>`.
- namaz.day has a month archive for the **Hijri** calendar at
  `/calendar/<monthname>`, not for prayer times. `/city/alma-ata/2026` and
  `/city/alma-ata/2026/09` both 404.
- sajda, takvim.tj, namazwaqyti and both vremya sites have no crawlable date
  archive. vremya-namazov.com shows twelve month tabs that are JavaScript tabs
  with no href; only `/calendar/` is a real link.

### Structured data is broadly absent, and one site ships broken data

namaz.day, sajda, takvim.tj, both vremya domains and azan.info ship no JSON-LD
at all. e-corlu ships `WebSite` on the root only, and microdata BreadcrumbList
on subpages. namazwaqyti ships no JSON-LD but six microdata types.

namazvakti.com ships a JSON-LD block that **is not valid JSON**: a comma is
missing after `"url": "https://www.namazvakti.com"` inside the `organizer`
object, so `JSON.parse` throws at position 1415 and a consumer discards the
whole block. The intended types were Event, Place, PostalAddress and
Organization; as served, none are readable. Because it is invalid rather than
absent, `jsonLdTypes` is recorded as empty.

The richest markup anywhere in the set is vremya-namazov.com's microdata: 19
types including Mosque, GeoCoordinates, Place, PostalAddress, Organization,
WebPage, FAQPage with Question and Answer, Table and ItemList.

### Declared method, and who gets named

Only e-corlu names a method in prose, and for Kazakhstan it names the
**Presidency of Religious Affairs of Turkey** rather than the local authority.
namazwaqyti and both vremya sites default to Muslim World League. sajda states
nothing. namaz.day offers 21 methods including the Spiritual Administrations of
Kazakhstan and Kyrgyzstan, with MWL selected by default.

**azan.info is the only site that names a national Islamic authority as its
source**, and it names the same two bodies our own dataset is built from:
Kazakhstan times are "рассчитано согласно PrayTimes.org с уточнениями Духовного
управления мусульман Казахстана" linking `muftyat.kz`, and Kyrgyz times are
supplied by the Spiritual Administration of Muslims of Kyrgyzstan linking
`muftiyat.kg`. It carries 26 Kazakh places against our 5,694.

Asr rule is stated explicitly in only three places: namaz.day ("Asr
Calculation: Shafi'i / Hanafi"), namazwaqyti (Hanafi default, switchable to
Shafi'i) and the vremya pair (Hanafi default). namazvakti implies it by
publishing İkindi and Asr-ı sânî as two columns but never states it.

## Contradictions and defects worth acting on

**Hijri date disagreement, 2026-09-27.** sajda, namazwaqyti, namazvakti,
vremya-namazov and vremya-namaza all report **16 Rabi' al-Thani 1448**.
azan.info reports **14 Раби-сани 1448**, two days behind. Five to one,
azan.info is the outlier.

**takvim.tj does not calculate per city.** `var shifts = [0,5,-9,-7,0,-5,-9,-9,
-5,4,-20,-4,5,-7,0,0,-12,-7,5]` with `curr_shift = 0` is one Dushanbe base
table plus a fixed per-city minute offset applied in the browser. Choosing
Khorugh does not recompute anything; it shifts the clock by -7 minutes. The 19
cities share one URL, so none is indexable.

**takvim.tj hand-patches its Hijri date.** `js/hijri_date_tj.js` implements the
Kuwaiti tabular algorithm with a manual fudge constant `day_changer = 1524`,
corrected by hand about twenty times between 2014 and 2025 per the comment log.
It is not Umm al-Qura and will drift.

**namaz.day localisation and template leak.** `/ramadan` and `/calendar` ship
Russian labels on the English path. `/calendar` leaks the Blade view path
`// resources/views/calendar.blade.php` and the untranslated key
`calendar.title`. Its Hijri heading reads "2026 (1447 AH)" while the same page
reports today as 1448 AH. The sitemap index covers 11 languages while the UI
links 14, so fr, es and de have no sitemap coverage.

**namazvakti.com JSON-LD is invalid**, as described above.

**azan.info is a cross-brand.** It titles itself "Исламский сайт Azan.ru" while
being served from azan.info. Its Russia city counter renders as
"Населенных пунктов: 0" while Russian city links are present, so that one
declared figure is broken.

**namazwaqyti.com slugs are lossy.** `taldy-or-an` and `zha-a-or-an` both stand
for Taldyorgan, alongside `zha-a-zen`, `lsary` and `baj-o-yr`. `ar` is both a
plausible locale code and the slug of the city Arkalyk, so `/ar/` resolves to a
city page.

**e-corlu has a content-farm pattern.** Five heavily overlapping Ramadan-2027
pages exist for one city at `p=10,11,12,13,14`, differing mainly in title. Its
`y` parameter is ignored entirely, so there is no year archive behind the
"2026" in the page title.

## The near-duplicate domains, corrected

The brief suspected vremya-namazov.com and vremya-namaza.net are one operator
across TLDs. They are related but are **not** the same deployment:

| | vremya-namazov.com | vremya-namaza.net |
| --- | --- | --- |
| WordPress theme | `template` (style.css ver 50) | `namaz` (style.css ver 9) |
| Yandex Metrica id | 106798014 | 94153578 |
| Declared city URLs | 1,500 (500 cities x 3 paths) | 23,114 across 171 countries |
| Central Asian places | long tail only | 230 (KZ 80, UZ 72, KG 32, TM 24, TJ 22) |
| Microdata types | 19 | 7 |

The stronger link is between **vremya-namaza.net and namazwaqyti.com**, which
share the WordPress theme directory name `namaz`. Only three asset paths
overlap (favicon, `icon.svg`, `style.css`), and the font bundles differ, so this
is shared template lineage rather than proof of one operator.

vremya-namazov.com has a notable inverse profile: it covers Kazakhstan's small
settlements (Esik, Zharkent, Ayaguz, Aralsk, Arkalyk, Kentau, Ridder,
Ekibastuz, Langepas, Taldyorgan, Kulsary, Saryagash, Rudny, Karatau) while
`/almaty/`, `/astana/` and `/shymkent/` all return 404.

## Not determined

- sajda.com: calculation method, Asr rule, and any archive. None were on the
  country page a browser could render; the per-place panel may expose more
  behind a click that was not reachable.
- takvim.tj: calculation method and Asr rule. Neither is stated in the markup.
- azan.info: Asr rule. Not stated.
- vremya-namaza.net and vremya-namazov.com: total city counts. The 23,114
  figure is a URL count across 171 countries, and only the five Central Asian
  countries were counted individually.
- namazvakti.com: total city count. No country segmentation or sitemap total
  was readable by a plain fetch.
