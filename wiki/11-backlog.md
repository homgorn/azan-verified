# Backlog

Everything the research turned up that is not built, with the decision attached to each
item rather than only the wish. Ordered by the two things that decide almost everything
here: **does a reader actually ask this**, and **does it fit the deployment budget**.

The budget is the constraint that has to be stated first, because it is hard and it is
not negotiable. Cloudflare Pages accepts **20,000 files per deployment** on the Free plan
and times a build out at **20 minutes**. The site is at 17,150 files (86%) and builds in
12 minutes.

One multiplication decides most of the list:

> **A page type that scales with place count costs 1,642 × 5 = 8,210 files**, which is
> 2.9× the entire remaining budget.

So there are exactly two kinds of page type available. Those whose cardinality is a
handful — timezone, latitude band, method, country, verification report — and those that
scale with the 1,642 places and therefore cannot be built at all. Most of what follows is
a list of things that are individually good and jointly unaffordable.

---

## Tier 1 — build now

### 1. A consolidated verification report

**Question it answers:** "Are these times actually right, and how do you know?"

Not a per-country variant. One page that states the engine, the ephemeris, the refraction
and altitude model, the per-method angle definitions, the high-latitude rule, and a
worked example a reader can check independently against an authority.

Why it is first: it is the one page type that converts the site's actual asset — a real
calculation engine — into something citable, and it is about method rather than place, so
it has no per-place variant and no doorway risk. Google's own rater guidance counts work
done "in creating the content or **the systems powering it**" as high effort, and a
genuine astronomical engine is exactly that.

Cost: ~5 files. Growth: ~60/year if it becomes a monthly changelog, so it should start as
a single page with a dated section.

### 2. Per-timezone pages

**Question:** "When does the clock change here, and why is my phone wrong for three weeks
of the year?"

37 timezones are in the published set, not the 11 in the original estimate — Russia's
federal zones run Kaliningrad +2 to Kamchatka +12, and the count includes the Central
Asian zones. Cost: ~185 files at five locales.

The data is genuinely differentiating and time-varying: Kazakhstan was UTC+6 until
March 2024, Russia abolished DST in 2014, and every one of those makes an installed app
wrong for part of the year. No competitor's city page can answer it.

### 3. Latitude-band pages

**Question:** "Why does my app say Fajr never comes in Murmansk in June?"

Russia spans 41°N to 82°N and crosses the Arctic Circle; some published places sit above
70°N. The polar day is a real, documented, domain-specific problem that competitors
outside the former Soviet sphere cannot write about, and it is the case where the engine's
high-latitude rule actually does something visible.

Cost: ~30–40 files.

### 4. Method explainers as globals

**Question:** "What actually is the difference between MWL and ISNA, in minutes, here?"

We already have per-method pages. The gap is the *comparison*: one page per method pair,
showing the real minute-level delta at a stated location, produced by the same core.
Fifteen minutes of Asr between Shafi'i and Hanafi is the single most-asked question in
this domain and it is one parameter.

Cost: ~10–20 files. Fold the madhhab comparison into these rather than giving it its own
type — one parameter does not justify a page type.

### 5. Prayer times as `schema.org` `Event`

Already researched and confirmed as a real, supported type — and it is **not** the
retired `FAQPage`. Only one competitor in the entire market publishes prayer times as
structured data; the five Russian/Central Asian sites publish none at all.

Shape: `Event` with `eventSchedule: { repeatFrequency: 'P1D' }` and one `subEvent` per
prayer carrying an ISO `startDate` with the zone offset.

Cost: **zero files.** It is markup on pages that already exist, which makes it the
highest-ratio item on this list.

Caveat, stated because it matters: there is no evidence this improves AI citation. One
controlled study found a *small negative* effect on AI Overviews. It is kept because it is
free and it is the correct description of what the page contains.

### 6. A free JSON API over the verified core

**Question it answers:** none directly — it is for other people's sites.

Two competitors prove the demand: Aladhan (free, no key, with official JS/TS/PHP/Python
clients) and api.waktusolat.app (1.4M requests/week). Neither offers **any** accuracy or
provenance metadata.

So an API that returns each city's *published verification figures alongside the times*
has no competitor at all, and creates a durable reason for third parties to link here.
This is the classic link-acquisition play, and it is also the thing our own CSV export is
already halfway to.

Cost: one Worker or a static JSON tree. **Note the budget conflict:** a per-city JSON tree
is 1,642 files against 2,850 of headroom, so it is affordable only if the CSV→JSON change
is weighed against the other Tier 1 items. Per-country JSON is 5 files and is the better
first cut.

---

## Done since this file was written

Recorded here rather than left in the wiki's prose, because a backlog that lists completed
work is a backlog that lies about its own state.

### The notes are translated

The four notes now exist in all five languages: 20 files, 4 notes × 5 locales, and
`verify-notes.mjs` reports zero numeric drift between every translation and its English
source. The reason this was safe rather than reckless is in
[12-localisation.md](12-localisation.md) — the multiset of numeric literals is compared,
and the comparison is what turned a "do not translate this" argument into a "build the
check" one.

### The claim surface is translated

111 strings in `src/lib/strings.mjs`, at 100% in ru, tg, uz and ar. This covers the
evidence block, the colophon, the month links, the country hub, the region lists, the
accuracy page and the 404. The 404 was the last one and it mattered most: it is the page
a reader reaches after already failing at something, and it was entirely in English.

### Country names are translated

`KZ`, `RU`, `TG` etc. were the headings of every country hub, every breadcrumb and the
404. There are twenty-five strings for that and no reason for it to still be a code.

### Still English, and why it is not on the list above

The method pages, the region hubs, the locale home and the root carry English prose. That
is ~700 addresses rather than 8,210, and the claim surface is done, so it is Tier 3 work
rather than a gap in what the site asserts. The month page was done first precisely
because it is the most multiplied type: 1,642 places × 5 locales = 8,210 of 17,000
addresses, and one English sentence there is eight thousand English sentences.

---

## Tier 2 — defensible, do next

### 7. Ramadan and imsakiye pages

**Question:** "When does Iftar fall in Almaty this Ramadan?"

Present on Aladhan (`/ramadan-calendar/{year}`, `/ramadan-prayer-times/{year}/{city}`),
namazvakti (`/Imsakiye.php`), IslamicFinder and JAKIM. Seasonal and heavily linked.
Absent from every Russian and Central Asian competitor.

Cost: ~25 files (per country × locale, plus the year in the URL).

### 8. Region and A–Z index pages

**Question:** "Which cities are in Almaty Region?"

We have region hubs. We do not have an alphabetical index, and a reader looking for a
specific city in a country with 1,397 places has no way in except search.

Cost: ~50 files (a per-country index page). Cheap, and they internal-link the region
hubs.

### 9. The fifteen-marker day breakdown

**Question:** none of them directly, but they change what a reader can do with the page.

namazvakti publishes fifteen markers per day including **zawwal karâhat** (the prohibited
window around Dhuhr), **ishraq/chourouk**, and **asr-start (isfirar)**. No Russian or
Central Asian competitor publishes the prohibited-noon window.

These are answers to questions a practising Muslim asks and cannot ask a prayer-times
table: *can I pray now?* is a different question from *what time is Dhuhr?*

Cost: **zero files.** These are additional columns in the existing table.

### 10. Qibla angle, distance and alignment time

**Question:** "When is the qibla aligned?"

Diyanet publishes the angle *and the time it is aligned*; it is the only site found doing
the second. One competitor publishes the distance to Kaaba and renders it as `0`, which is
broken site-wide — a correct implementation beats it on quality alone.

Cost: ~2 files (a client-side calculation, plus a page).

### 11. Full-year tables

**Question:** "What are the times for next July?"

Diyanet renders all 365 days on every page. Nothing in our market does more than the
current month.

Deliberately not on the list as pages: the **deployment ceiling cannot hold it.** 1,642
places × 5 locales × 12 months is 98,520 files. The honest form is the CSV/XML export,
which already carries the full year and costs 10 files.

### 12. Print view

**Question:** "How do I put this on the mosque noticeboard?"

One competitor has a print button. Our table is already printable — no print stylesheet
exists, and the font sizes were chosen for screen.

Cost: one stylesheet, ~0 files.

---

## Tier 3 — cheap, small, do when there is time

- **Countdown to the next prayer.** Four competitors have it. Client-side only.
- **Qibla compass.** Client-side.
- **RSS and an HTML sitemap page.** The RSS exists; the human-readable sitemap page does not.
- **Accessibility statement and toolbar.** One competitor ships a full toolbar. The
  statement is free and matters for public-sector credibility.
- **Hijri date on every page.** Present on four competitors. We have a whole
  investigation into hijri discrepancies in the wiki and nothing on the pages.
- **Duha and Imsak rows.** Malaysia-specific but cheap, and Imsak is universal during
  Ramadan.

---

## Explicitly not building

Each of these is a real request, usually a good idea in the abstract, that fails on the
budget or on Google's documented policy. Recording them is the point — otherwise they get
re-proposed every few months.

| Proposal | Files | Why not |
|---|---|---|
| Per-city × method | 8,210 | 2.9× the remaining budget. Also the canonical doorway shape: "multiple pages targeted at specific regions or cities that funnel users to one page." A method is a setting, not a place — the dominant competitor serves all methods from one page per city with a settings switcher. |
| Per-city × madhhab | 8,210 | Same, and it changes exactly one parameter: the Asr shadow ratio. A section, not a page type. |
| Per-city "nearby cities" | 8,210 | This is verbatim what Google's John Mueller named on 2026-09-07: "you iterate through a large list of attributes — finding all possible combinations… tons of pages that have 'some' value." We already have neighbours as a module on the city page. The module is the correct implementation and costs zero files. |
| Per-city × holiday/observance | 8,210 | Same arithmetic, same objection. |
| `/by-population/` | — | A sort order, not an entity. It is also the clearest test case for Google's faceted-navigation guidance: the value is not something users name. |
| `/by-method/`, `/by-madhhab/` | — | Settings, not entities. Same test, same answer. |
| "Cities near me" | ∞ | Per-user, therefore infinite, therefore a soft 404 by construction. Client-side only, never a crawlable URL. |
| Per-region demographics | ~600 | "Stitching or combining content from different web pages without adding value" is a named violation, and Google's rater guidance forecloses the escape: "attribution doesn't replace the need for original effort." Also: religious-minority attribution across four of these countries is a legal and reputational exposure not worth 600 thin pages. |
| Wikidata mirror pages | 1,642 | Our GeoNames identity is the stronger source; Wikidata is a downstream copy. Linking a place to its QID tells Google something it can already get from our `Place` entity and our coordinates, and tells it less. One `sameAs` on our own `Organization` costs zero files and is the only Wikidata action that makes sense. |
| More `llms.txt` investment | 0 | 97% of published files receive zero requests. AI *retrieval* bots are 1.1% of the readers of the file, and zero AI bots probe for a missing one. Google's own guide: it "will neither harm nor help." Keep it, spend nothing. |
| More schema types for AI citation | 0 | Controlled study: adding schema moved AI Overviews **−4.6%**, AI Mode +2.4% (not significant). Schema stays for rich results, not for citations. |
| Revising `lastmod` to look fresher | 0 | Google's guidance requires user-visible and structured dates to match and warns against future dates. The freshness gain is real but modest: average AI-cited content is 2.9 years old. |

---

## Two corrections the research produced

### The maghrib claim in our own records is wrong

The wiki and the decision log assert that azan.su published maghrib 8.5–16.3 minutes after
sunset in April–June. Measured against an independent reference for 2026-10-02:

| Site | Maghrib | Reference sunset | Offset |
|---|---|---|---|
| azan.su, Moscow | 18:03 | 18:03 | **0** |
| vremya-namaza.su, Moscow | 18:03 | 18:03 | **0** |
| azaneum.ru, Ankara | 18:30 | 18:30 | **0** |
| azaneum.ru, Almaty | 17:33 | 17:32 | +1 |
| umma.ru, Moscow | 18:07 | 18:03 | +4 |
| **Diyanet (Turkey's authority)** | Ankara 18:38 | 18:30 | **+8** |
| **Diyanet** | İzmir 19:01 | astronomical sunset 18:54 | **+7** |

The 7-to-8-minute pattern belongs to **Diyanet**, which prints maghrib after the
astronomical sunset on the same page. If the original 16.3-minute figure was measured
against a geometric sunset (sun centre on the horizon, no refraction) it falls in range.

**This has to be corrected in the wiki and in the decision log before the site is
deployed.** A public accusation that is measurably false is a liability, and it is one
line to rebut — but only if the correction is made before anyone repeats it.

### Nothing in the Russian/Central Asian market publishes accuracy data

Every accuracy statement found across every site fetched:

- azaneum.ru: "Достоверное расписание" — an adjective, with no figure
- islam.ru: "Мы публикуем ОРИЕНТИРОВОЧНОЕ ВРЕМЯ" — explicitly approximate
- vremya-namaza.su: "точность до одной минуты" — a claim, not a measurement
- azan.su, umma.ru, islam.global: nothing at all

None reports a comparison against an authority's published timetable, with record counts,
date ranges and worst-case figures. That is the whole space, and it is the reason the
verification figures rather than the page count are this site's claim.

## Retracted: the azan.su maghrib claim

**Retracted 2026-10-02.** This page asserted that azan.su publishes maghrib 8.5 to
16.3 minutes after sunset in April to June. Measured on 2026-10-02 against a
standard-reference sunset for the same city and date, the offset is **0 minutes** for
azan.su Moscow, vremya-namaza.su Moscow and azaneum.ru Ankara alike.

The 7-to-8 minute pattern belongs to **Diyanet**, Turkey's own authority, which
prints maghrib after the astronomical sunset shown on the same page. The original
figure is consistent with a measurement against a *geometric* sunset — sun centre on
the horizon, no refraction — which is not the quantity a prayer timetable uses.

The reasoning was sound; the measurement was not. See
`tools/db/retract-maghrib-claim.mjs` for the full table.

## Open items found by the browser pass

Added 2026-10-05. Each of these was invisible to the build and to the verifier. None is a
defect in a claim; they are inconsistencies and unmeasured gaps. Background and the reasoning
behind the checks that found them: `wiki/13-what-the-browser-found.md`.

### B1. The footer column heading `ДАННЫЕ` is English in all five locales

`i18n.label('ru', 'data')` returns `"data"`, as do `tg`, `uz` and `ar`. It is one word,
in the footer of **all 17,122 addresses** — the most repeated untranslated string on the site,
ahead of the header tagline that was fixed on 10-03.

**Cost:** one string per locale. **Closing:** add the five values to `i18n.mjs` and confirm
with a grep for the key across the five. Deliberately not urgent enough to break the build
for; it should ride along with the next localisation change.

### B2. Method names are English in the evidence block and translated in the footer

The region and place pages render the method from the registry:

    Spiritual Administration of Muslims of Kazakhstan · hanafi

The footer, on the same page, in the same language, renders:

    Духовное управление мусульман Казахстана

Both are defensible — the registry name is the authority's own name, and a proper noun is
legitimate Latin on a translated page — but **the same authority cannot be two different
strings on one screen**, and a reader who cannot read English cannot match the two.

**Cost:** the registry has ~19 methods; a translated display name each, in five languages, kept
beside the registry name rather than replacing it. **Closing:** add a `displayName` map to
the method registry and render that in the evidence block, leaving the registry name as the
JSON-LD value so the machine-readable identity stays exact.

### B3. Arabic place names for KZ, KG, UZ, TJ are Latin, and marked as such

GeoNames has no toponyms in Arabic for the four countries other than Russia, so those pages
fall back to the Latin name and label the fallback `latin-fallback` on the page. Marking it
is the honest behaviour and it is already done.

**Cost:** roughly 245 places × 1 locale. **Closing:** `altnames.json` from GeoNames'
`alternateNamesV2.zip`, filtered to `isolated` Arabic entries with a language code. The
filter matters more than the download — an `altname` tagged `Arab` can be a transliteration
of a Russian form, and silently preferring those would be worse than the fallback.

### B4. The build is at 60–64% of the platform limit and cannot be verified as deployable

Cloudflare Pages Free caps the build at **20 minutes**. Local is 12–14, which projects to
20–22 on their hardware — the projection crosses the limit. This is the only blocker to
deploying, and it is unchanged since it was first measured.

Three options, none taken, none free of a cost:

| option | what it costs |
|---|---|
| trim `MONTH_ARCS` | fewer month archives, and the cache-staleness argument in `[month].astro` is the reason they exist |
| measure the 12m46s–16m10s spread before cutting anything | the spread suggests contention rather than content, so this may be free — but it has not been done |
| a paid Cloudflare plan | money, and it changes the file ceiling too, which would then allow per-place entity types at 8,210 files |

**Closing:** the second option is the one to do first, because it is the only one that might
cost nothing. Do not deploy without an explicit instruction regardless.

### Not on this list, deliberately

The defects in `13-what-the-browser-found.md` are **not** backlog items. They are fixed, and
each has a check that now fails if it returns. A fixed defect with a check is closed; a fixed
defect without one is a comment, and comments do not survive.

### B5. The method pages — 95 addresses, 19 methods in 5 locales

The last page type with English prose. `/ar/method/egypt/` answers *"Used for EG, with the
shafi madhhab. The angles below are the published parameters."* with the caption *"Each prayer
as the calculation resolves it."*

**State, precisely.** Do not read this as "not started":

| | |
|---|---|
| `src/lib/strings.mjs` | **29 keys authored, not committed.** They live in the draft below and are not in the table — `strings.mjs` holds 151 keys and none of the 29 |
| draft | `tools/one-offs/localise-method-page.mjs` |
| template | `src/pages/[locale]/method/[method].astro`, **never rewired** (no t() call for any method string in it yet) |

So closing this is: run the draft (it self-checks, and refuses to write if any non-English
value contains English words or the wrong script), then replace the template's English
prose with `t()` calls, then extend `check:templates` to cover this file too — it currently
checks only the two hub templates, which is why nothing caught that this one was left.

**What is deliberately not localised.** `method.name`, `method.source`, `method.notes` and
`method.highLatsRule` come from the registry and are the authority's own words, so they stay
Latin — as the brand and GeoNames transliterations stay Latin. Translating a registry value
would make the machine-readable identity disagree with what the page says the authority is
called. Related: item B2.

**And the check will keep it honest.** `verify-site.mjs` currently reports these 95 as
English-in-answer. Once they are done that number should fall to zero, and the authority-name
exemption in the same check keeps it there rather than reporting the 37 fully-translated pages
that carry a Latin name.
