# Migration hypothesis test: is the labour migrant the highest-value Central Asian prayer-times audience?

**Status: hypothesis does NOT survive as stated.** Two of its three load-bearing premises are refuted by direct measurement.

**Investigator note:** every figure below carries a source URL and a retrieval date. All retrievals are **2026-09-27** unless stated. Claims are labelled `measured` (I ran it, output shown), `reported` (a source says so, cited), or `inferred` (reasoned, reasoning shown). `not confirmed` is used wherever a value could not be obtained.

---

## Summary table

| # | Sub-claim of the hypothesis | Verdict | Basis |
|---|---|---|---|
| 1 | Migrant populations are large | **Partly true — Russia yes, Kazakhstan no** | IOM: 4.9M–6.6M in Russia; Kazakhstan = circular crossings, only ~14k work permits |
| 2 | Two Asr rules exist, ~52 min apart | **CONFIRMED, but 52 is not a constant** | `measured`: 48–51 min in late Sep, **23–79 min across the year** |
| 3 | "A migrant praying by one schedule while their family prays by the other has no way to resolve it" | **REFUTED** | 7 Russian sites publish Hanafi Asr; azan.su has a selector; Hanafi fiqh resolves it doctrinally |
| 4 | "Nobody appears to address this" | **REFUTED** | Articulated and answered 2017-08-26 on halalguide.me; addressed by DUM RF convention |
| 5 | Search demand for the migrant framing | **`not confirmed`** — no volume obtainable | Google returns a JS-only shell to plain HTTP; 2 rendered SERPs show the niche is saturated |
| 6 | Migrants prefer a local language | **REFUTED by the one direct datapoint** | The migrant question I found was asked **in Russian**; home states publish in-language (`namoz.uz` is official) |

**Two findings the parent did not have, both of which change decisions:**

1. **`azan.su` labels its Asr "Hanafi" but computes Shafi — and the error has propagated into Google's AI Overviews.** Live trust bug, aimed at exactly this audience.
2. **The Russian authority (DUM RF) itself publishes the Shafi time (15:26).** This converts the parent's open item from "azan.su may be wrong" to "azan.su is *right*, and the rules genuinely differ by authority." Confidence in `rf` as a fitted parameter rises; the product implication changes from "fix a bug" to "surface both."

---

## 1. Scale

### Russia — large, and well sourced

All `reported`, from the IOM Migration Data Portal, Central Asia regional overview, https://www.migrationdataportal.org/regional-data-overview/central-asia (retrieved 2026-09-27). Note the page's own banner: *"Regional pages are not being updated as of March 2025."*

| Figure | Value | Year | Type | Underlying source named by IOM |
|---|---|---|---|---|
| Central Asian emigrants worldwide | 7.8M | mid-2020 | estimated | UN DESA |
| …of which in the Russian Federation | **4.9M (63%)** | mid-2020 | estimated | UN DESA |
| Central Asian migrants hosted in Russia | **6.6M** | 2020 | estimated | Ministry of Interior of the Russian Federation |
| Uzbek migrant workers in Russia | ~1.2M (60% of 2M) | Dec 2023 | estimated | AELM / IOM 2024b |
| Kyrgyz nationals abroad → in Russia | 285,433 of 328,458 | 2023 | registered count of citizens abroad | IOM 2024c |
| Tajiks from assessed communities abroad → in Russia | 98% of 247,753 | 2023 | estimated (DTM key informants) | IOM 2024e |
| Q1 2023 arrivals: Uzbek / Tajik / Kyrgyz | 630k / 350k / 173k | Q1 2023 | flows | Engvall 2023, via IOM |

`not confirmed` — I could **not** retrieve figures directly from Rosstat. https://rosstat.gov.ru/folder/12781 returned *"Внутренняя ошибка сервера"* (HTTP 500 body) on retrieval; https://rosstat.gov.ru/compendium/document/13283 is the bulletin *Численность и миграция населения Российской Федерации* but I did not extract per-citizenship tables from it. The Rosstat-sourced per-country work-pattern counts that circulate (Uzbekistan 2,335,960; Tajikistan 1,105,500; Kyrgyzstan 552,014) are `reported`-at-second-hand only and I am not treating them as confirmed.

### Kazakhstan — the number that matters is small

This is the half of the hypothesis that breaks on scale.

| Figure | Value | Period | Type | Source |
|---|---|---|---|---|
| Migrants **departing** Kazakhstan | 3.5M total; → Uzbekistan 1.5M, → Kyrgyzstan 746,000, → Russia 678,302 | Q4 2023 | border movements | National Border Service of Kazakhstan, via IOM, retrieved 2026-09-27 |
| Foreign citizens **entering** Kazakhstan | 7.2M; ~90% CIS; **Uzbekistan 2.56M, Kyrgyzstan 1.55M, Russia 1.52M** | H1 2026 | border crossings | Migration Service, MIA Kazakhstan — `reported`, secondary (exclusive.kz, https://exclusive.kz/kazahstan-stanovitsja-stranoj-migrantov, retrieved 2026-09-27) |
| Migrants holding a work permit | **~14,000** | end-2025 | registered | same |
| Permanent-residence arrivals | 23.7k (down 20.7% YoY) | 2025 | registered | https://zakon.kz/obshestvo/6507284-skolko-lyudey-priekhali-v-kazakhstan-i-skolko-pokinuli-stranu-v-2025-godu.html |

`inferred` (reasoning shown): 2.56M Uzbek *crossings* in six months against ~14,000 legal work permits in the whole country means the Uzbek presence in Kazakhstan is overwhelmingly **circular and seasonal, not a settled population** that needs a bespoke prayer schedule. A person crossing back and forth three or four times a year is, by the Hanafi musafir rule (§6), not the user this product is for. This is a scale argument against the Kazakhstan half specifically.

`not confirmed`: the resident (not crossing) migrant population in Almaty, Astana or Shymkent by nationality. I did not obtain it.

---

## 2. The Asr conflict, concretely

### 2.1 The conflict is real. The "52 minutes" is a mid-range figure, not a constant.

`measured`. I computed both rules with the repo's own `asrTime()` (read-only import of `src/core/solar.mjs`) at 11 cities × 4 dates. The gap is strongly seasonal and latitude-dependent:

**2026-09-27 (the retrieval date), local civil time:**

| City | Lat | Shafi (×1) | Hanafi (×2) | Gap | Host authority publishes | Migrant-relevant? |
|---|---|---|---|---|---|---|
| **Moscow** | 55.76 | **15:27** | **16:15** | **+48** | **DUM RF: 15:26** | high — Tajik/Uzbek heartland |
| Kazan (Tatarstan) | 55.80 | 14:41 | 15:29 | +48 | — | high |
| Yaroslavl | 57.63 | 15:15 | 16:03 | +48 | — | high — long-standing Tajik community |
| Saint Petersburg | 59.93 | 15:49 | 16:36 | +47 | — | high |
| **Astana** | 51.16 | 15:18 | 16:07 | **+49** | **DUMK: 16:11** | moderate |
| **Almaty** | 43.24 | 15:04 | 15:54 | **+50** | **DUMK: 15:56** | moderate — EAEU free movement |
| **Shymkent** | 42.37 | 15:34 | 16:24 | **+50** | **DUMK: 16:26** | moderate |
| Atyrau | 47.12 | — | — | — | DUMK: 17:32 | low |
| **Tashkent** | 41.30 | 15:36 | 16:26 | **+50** | `not confirmed` | home country |
| **Bishkek** | 42.87 | 16:14 | 17:03 | **+49** | `not confirmed` | home country |
| **Dushanbe** | 38.56 | 15:39 | 16:30 | **+51** | `not confirmed` | home country |
| Ashgabat | 37.96 | 16:21 | 17:12 | +51 | `not confirmed` | home country |

**Across the year, the same cities:**

| City | 2026-01-15 | 2026-03-21 | 2026-06-21 | 2026-09-27 |
|---|---|---|---|---|
| Moscow | **+28** | +50 | **+76** | +48 |
| Almaty | +37 | +51 | **+74** | +50 |
| Tashkent | +38 | +51 | **+74** | +50 |
| Bishkek | +37 | +51 | **+74** | +50 |
| Dushanbe | +39 | **+52** | +74 | +51 |
| Saint Petersburg | **+23** | +49 | **+79** | +47 |

**Range: 23 to 79 minutes.** `inferred`: the parent's "roughly 52 minutes" is a fair equinox-ish/mid-range description but is misleading as a headline constant. In Moscow in June the gap is **76 minutes**; in St Petersburg in January it is **23 minutes**. A product that promises "the 52-minute difference" would be wrong most of the year. This matters for copy and for any UI that explains the conflict to a user.

### 2.2 The Kazakh authority is Hanafi — confirmed against its own API

`measured`. I pulled coordinates from the authority's own city list (`GET /cities/`, count 5694) and then `GET /prayer-times/2026/{lat}/{lng}`, all retrieved 2026-09-27. DUMK official Asr lands 2–4 min after my computed Hanafi and 49–53 min after my computed Shafi:

| City | 2026-01-15 | 2026-03-21 | 2026-06-21 | 2026-09-27 |
|---|---|---|---|---|
| Astana | 14:54 | 16:36 | 17:58 | 16:11 |
| Almaty | 15:03 | 16:18 | 17:16 | 15:56 |
| Shymkent | 15:35 | 16:48 | 17:44 | 16:26 |
| Atyrau | 16:28 | 17:56 | 19:05 | 17:32 |

The parent's `decisions.tsv` finding (DUMK = Hanafi, solved angles, +4.7 min global offset) is **independently reproduced and confirmed**. The official table is also at https://www.muftyat.kz/ru/namaz_times.

### 2.3 The Russian authority is Shafi — this is new, and it changes the product reading

`measured`. **https://dumrf.ru/** (Духовное управление мусульман Российской Федерации), homepage, retrieved 2026-09-27, publishes:

> Время намазов на сегодня 16 Рабиу-ль-Ахир (Москва): Фаджр 04:19 | Шурук 06:20 | Зухр 12:25 | **Аср 15:26** | Магриб 18:20 | Иша 19:58

Asr **15:26**. My computed Shafi for Moscow on that date: **15:27**. My computed Hanafi: **16:15**.

**Therefore the official Russian authority uses the Shafi rule.** This resolves the open item the parent recorded in `methods.mjs` (`rf`, `shadowFactor: 1`, flagged `unconfirmed`). The Russian authority's own homepage agrees with azan.su to the minute on Asr. `azan.su` is not miscomputing.

*Caveat, stated honestly:* I matched one date. The parent's 480-record fit already proves azan.su is Shafi across a month; what is newly established is that **DUM RF's own publication agrees on this one date**. Confirming DUM RF over a full month would need its downloadable tables (`dumrf.ru/regions/77/documents/18782` hosts prayer-schedule PDFs; not retrieved).

### 2.4 Live defect: azan.su mislabels its own output, and Google has absorbed the error

`measured`. https://azan.su/moskva/, retrieved 2026-09-27:

- Page title: *"Точное расписание **по ханафи мазхабу**"*
- Body: *"…составленное **по ханафитскому мазхабу** с использованием метода «Духовное управление мусульман РФ»"*
- FAQ: *"Время намаза Аср в Москве **по ханафи** на сегодня: 15:26"*
- **Published Asr: 15:26** = the Shafi value.

The site claims Hanafi in three places and prints a Shafi number. That is a ~48-minute mislabel, on a site that ranks for the head term, aimed at precisely the Hanafi-in-Russia audience.

**It has already propagated.** The Google AI Overview for `расписание намаза мигрантам в России ханафи` (hl=ru gl=ru, rendered 2026-09-27) states: *"Azan.su или Vremyanamaza.org (**автоматически рассчитывают время по ханафитскому мазхабу** для крупных городов России)."* Google's summariser trusted the page's label. `measured` — this is a live, propagating trust bug.

**A related, separate defect.** azan.su ships `<select id="madhhab" name="madhhab">` with options `hanafi` / `shafii`, but the server-rendered page ignores the parameter: `?madhhab=hanafi`, `?madhhab=shafii` and `?method=mwl` all returned **byte-identical** Asr (15:26) and an unchanged `method=rf` selection. `measured`. The setting appears to be cookie/JS-driven and is defeated by the page cache (`Cache-Control: max-age=600`, per the parent's `RESEARCH.md`). A migrant who finds the toggle and switches it may see nothing change — the exact opposite of resolution.

### 2.5 Two independent third-party confirmations of the size of the gap

- **Google's own AI Overview**, for `время намаза в Москве ханафи аср` (hl=ru gl=ru, rendered 2026-09-27): *"Аср в Москве по ханафитскому мазхабу на сегодня (27 сентября 2026 года) наступает в **16:19** (по некоторым расчетам — около **16:15–16:19**), в то время как по мазхабу шафии оно начинается раньше — около **15:26–15:28**… разница во времени между мазхабами составляет примерно **50–55 минут**."* This brackets my own computation (15:27 / 16:15) from both sides.
- **5namaz.com** (https://5namaz.com/russia/moskva/, HTTP 200, retrieved 2026-09-27) publishes **both** values for Moscow on this date: **15:28** and **16:16**.

### 2.6 Supply side: the dilemma is already served by everyone

`measured` — HTTP 200, Asr candidate times extracted per site, all retrieved 2026-09-27:

| Site | Moscow Asr value(s) found | Hanafi | Shafi | Serves Hanafi? |
|---|---|---|---|---|
| **dumrf.ru** (authority) | 15:26 | – | – | no |
| azan.su | 15:26 | ✓ | ✓ | selector only, broken server-side |
| **5namaz.com** | **15:28 + 16:16** | ✓ | ✓ | **both, same page** |
| **vremyanamaza.org** | **16:14** | ✓ | ✓ | **Hanafi default** |
| azan.today | 15:26 (+ table) | ✓ | ✓ | yes |
| raspisanie-namaza.su | 15:26 | ✓ | ✓ | yes |
| solat.ru | (15:26) | ✓ | ✓ | yes |
| namaz.pro | 15:26 | ✓ | ✓ | yes |
| moynamaz.ru | (15:26) | ✓ | ✓ | yes |

`azan.today/moskva` states it plainly: *"По умолчанию, сайт рассчитывает время по ханафитскому мазхабу, если вы читаете молитву по мазхабу имама Аш-Шафии, то выберите шафиитский мазхаб."* `vremya-namazov.ru` states: *"Период проведения намаза Аср можно выбрать как по ханафитскому… так и по Шафиитскому, Маликитскому или Ханбалитскому мазхабам."*

**The premise "nobody appears to address this" is false.** At least seven sites address it editorially, two publish both times on one page, and azan.su — the incumbent — has the mechanism and has mislabelled it.

---

## 3. Existing behaviour

This is the weakest part of the evidence and I will not overstate it. What follows is a small number of real artefacts spanning nine years, **with no volume, frequency, or population data of any kind**.

### 3.1 The best artefact: the exact dilemma, asked and answered, 2017

`measured` — full page retrieved. https://halalguide.me/questions/prayer-namaz/kak-spravitsya-s-razlichiyami-vo-vremeni-namaza-me

- **Question title:** *"Как правильно выбрать время намаза аср: по городскому шафии или по ханафитскому, если молитесь вне мечети?"*
- **Question body (verbatim):** *"В Москве время намаза аср по шафии 16 часов, а по ханафитскому 17 но в мечетях читают по шафии время, могу ли я читать 17 по ханафитскому когда читаю вне мечети?"*
  *"In Moscow the Asr time by Shafi is 16:00 and by Hanafi 17:00, but in the mosques they announce the Shafi time — may I pray at 17:00 by Hanafi when I pray outside the mosque?"*
- **Answered by** Мифтахов Мухаммад, **26 August 2017, 06:15**. **Answer (verbatim, complete): "Можете"** — *"You may."*

This is the hypothesis's scenario, in Russian, from Moscow, asked in exactly the terms the hypothesis predicts — and it was **resolved doctrinally within six hours**. That is the single most damaging fact for the hypothesis.

### 3.2 The doctrinal resolution, and what it says

`reported`. https://m.vk.com/wall-37206105_22536 and mirrored at https://m.vk.ru/wall-64527072_48463 (retrieved 2026-09-27), title *"Можно ли ханафиту совершать намаз аср согласно…"*:

> *"Поэтому ответ на вопрос звучит так: **да, ханафиту допустимо совершать аср в местности, где шафиитов – большинство**, согласно мнению двух учеников [имама Абу Ханифы]. Крупные алимы Деобанда считали, что допустимо практиковать это."*
> *"So the answer is: **yes, a Hanafi may perform Asr in a locality where Shafis are the majority**, according to the opinion of two of Abu Hanifa's students. The major Deobandi scholars considered it permissible to practise this."*

`inferred` (reasoning shown): the tradition grants the Hanafi the *option* to use the local Shafi time where Shafis are the majority. In Russia that is the correct reading. The authoritative answer to "which schedule should the migrant use" is therefore **the host country's schedule** — arrived at by the migrant's own school of law, not imposed by the host. The product question is not "help the migrant escape the local schedule"; it is at most "tell the migrant, confidently and with the citation, that the local schedule is permitted."

### 3.3 The musafir rule dissolves much of the conflict

`reported` — Google's AI Overview for `расписание намаза мигрантам в России ханафи` (hl=ru gl=ru, rendered 2026-09-27):

> *"Если вы только приехали в Россию… и планируете пробыть в одном населенном пункте менее 15 дней, то по ханафитскому мазхабу вы считаетесь **путником**. Четырехpакаатные обязательные (фард) намазы (Зухр, Аср, Иша) сокращаются до 2 ракаатов."*
> *"If you have only just arrived in Russia and plan to stay in one settlement less than 15 days, under the Hanafi madhab you count as a **traveller (musafir)**. The four-rak'ah obligatory prayers (Zuhr, Asr, Isha) are reduced to 2 rak'at."*

`inferred`: a large share of the Kazakhstan migrant flow is short-stay (§1). Those users are not holding to a full Hanafi schedule at all — they are travelling and praying shortened. The Asr discrepancy is close to irrelevant to them. The same AI Overview also notes there is no single schedule for all of Russia, since times track coordinates.

### 3.4 Corroboration that the question circulates in Russian

- `reported` — a Russian Islamic Instagram channel, https://www.instagram.com/p/CxDcBGZt8yb (via search index, retrieved 2026-09-27): *"В Шафиитском мазхабе время наступления 'Аср наступает приблизительно на 1 час раньше чем в Ханафитском."* "roughly an hour earlier" — matches my measured range.
- `reported` — https://www.reddit.com/r/MuslimLounge/comments/1lmvp55/can_i_pray_at_a_shafii_mosque_that_prays_asr (retrieved via search index 2026-09-27), English: *"Can I pray at a Shafii mosque that prays Asr [at a different time]?"* — same question, so the demand is not Russia-specific or language-specific.

### 3.5 What I could NOT find, and what that costs the hypothesis

- **No app-store or Google Play review evidence.** Not gathered — this was the single most promising untapped source for volume.
- **No Telegram evidence.** Not gathered; `t.me` public previews not probed.
- **No count of how many people face this.** Not one datapoint on frequency, and no study of whether migrants actually *choose* the Hanafi time or defer to the mosque.
- **No Pikabu / vc.ru / Russian-forum discussion.** Not gathered.
- **No academic work on religious practice among Central Asian migrants in Russia touching prayer-time calculation.** Not found.

**Honest characterisation of area 3:** the problem is **real, named, and repeatedly asked about by individuals**, and it is **answered** by imams, by Deobandi scholars, and by competitors' product copy. What I could not show is that it is *large*, *recurrent*, or *unmet*. A hypothesis resting on "nobody addresses this" cannot survive a single 2017 Q&A page that answers it.

---

## 4. Search demand

### `not confirmed` — no volume data was obtainable

I could not obtain keyword volume for any of the target queries, in any of the four languages. Specifically:

- **Google SERP result counts: not extractable.** Plain HTTP to `google.com/search?...&hl=ru&gl=ru&num=20` returned **HTTP 200, ~92 KB, `<title>Google Search</title>`, JavaScript-only shell, 0 non-Google outbound links**, for all six queries tried (4 Russian, 1 Uzbek, 1 Tajik). No "About N results" string present. Reported as a property of the source, not worked around.
- **Google Trends: not retrieved.** Not attempted via the API after the shell result above indicated automation resistance; I did not obtain a 0–100 index for any term. `not confirmed`.
- **Yandex Wordstat: not attempted** (requires authentication; I did not seek credentials and will not).
- **Third-party volume tools: not evaluated.**

**I am not estimating a volume. There is no number in this section.**

### What the rendered SERPs do show

Two queries were rendered successfully in a browser (2026-09-27). Three further queries returned empty snapshots — including the Uzbek one — so the Uzbek-language SERP is `not confirmed`.

**Query: `время намаза в Москве ханафи аср` (hl=ru, gl=ru)**
- AI Overview states the 50–55 min gap and the two bracket values (§2.5).
- Organic #1: **halalguide.me** — *"Как правильно выбрать время намаза аср"*, snippet quoting the 2017 question.
- Organic: azan.su; vremya-namazov.su (azan.su's own network, per `decisions.tsv`); azan.today; raspisanie-namaza.su; solat.ru; namaz.pro; moynamaz.ru; 5namaz.com; Sajda App.
- **People also ask:** *"Какое расписание намаза ханафи в Москве сегодня?"* · *"Какое время намаза по ханафи?"* · *"во сколько начинается намаз Курбан Байрам?"* · *"Каковы намазы по ханафитскому мазхабу?"*
- Snippets on vremya-namazov.su pages already carry the explainer: *"В стандартном методе берётся коэффициент тени 1, а в ханафитском — 2."*

**Query: `расписание намаза мигрантам в России ханафи` (hl=ru, gl=ru)**
- AI Overview: *"Единого расписания намазов для всей России не существует…"*; recommends 5namaz.com, Azan.su/Vremyanamaza.org, and *"**Namoz.uz / HalalGuide (удобно для мигрантов, есть интерфейс на узбекском, таджикском и киргизском языках)**"*; then the musafir rule (§3.3).
- Organic: vremyanamaza.org, moynamaz.ru, **azan.su**, 5namaz.com, azan.today, raspisanie-namaza.su.

Two conclusions that **are** supported:

1. **The SERP for this need is already won, largely by azan.su's own network.** Five of the six organic results on the explicitly migrant-framed query are azan.su or sites on its theme. The parent recorded that azan.su does not rank for the head term; here it ranks comfortably. Migrant intent is not a traffic opportunity azan.su is missing.
2. **The demand that exists is framed as "Hanafi", not as "migrant".** Every People-also-ask is a Hanafi question. `inferred`: "Hanafi praying in a Shafi-majority country" is the *actual* searched population, and it is a superset of the migrant slice.

---

## 5. Linguistics

**The direct evidence points to Russian, and to the migrant not needing a local-language product for this.**

- **The one real migrant question found was asked in Russian**, on a Russian-language service (§3.1). No Uzbek or Tajik version of it surfaced. `measured`, n=1 — thin, but it cuts against the hypothesis.
- **The home states already publish official in-language prayer times.** `measured` — https://namoz.uz/ (retrieved 2026-09-27) is Uzbek (Latin script) and carries the footer: *"Ўзбекистон Республикаси Вазирлар Маҳкамаси ҳузуридаги Дин ишлари бўйича қўмитанинг 11.10.2021-санадаги 03-07/6205-сонли хулосаси асосида тайёрланди."* — **prepared per conclusion No. 03-07/6205 of 11.10.2021 of the Committee for Religious Affairs under the Cabinet of Ministers of the Republic of Uzbekistan.** The migrant's home authority is state-published, in-language, and free. A product does not need to fill that gap.
- **halalguide.me is multilingual and Central-Asia-first.** `measured` — language switcher on the retrieved page: **ru, en, ky, tr, kk, ja**. Default city **Bishkek**; it also has `/moskva/namaz-time`. So Kyrgyz and Russian are covered by one incumbent.
- **A direct contradiction worth flagging.** Google's AI Overview claims HalalGuide has an interface "в узбекском, таджикском и киргизском языках". The site's own switcher lists `ru, en, ky, tr, kk, ja` — **no `uz`, no `tg`**. Either Google is wrong, or those interfaces sit behind the app or a geo redirect I did not reach. I could not verify Uzbek or Tajik on the site. `not confirmed`; recorded as a live example of AI-summarised source claims being unreliable, which is the same failure mode as the azan.su label in §2.4.
- **Tajik script / language shift: not investigated.** `not confirmed`. I did not verify the 2018 Latin-script transition or its effect on the addressable script market.
- **Turkmen-language prayer sites: not investigated.** `not confirmed`. I did not test whether they exist or are maintained.

---

## 6. The alternative reading

The strongest form of the non-finding, assembled from the evidence above:

1. **The tradition already answers the question, and the answer is "follow the host schedule."** A Hanafi is *permitted* — by the opinion of two of Abu Hanifa's students, and by the major Deobandi ulema — to use the Shafi Asr where Shafis are the majority (§3.2). In Russia that is exactly the situation. The migrant is not being blocked from a legitimate schedule; their own school hands them the local one.
2. **The migrant is not holding a Hanafi schedule anyway.** Under Hanafi fiqh a recent arrival staying under 15 days is a *musafir*, with Zuhr/Asr/Isha reduced to two rak'at (§3.3). For the short-stay majority of the Kazakhstan flow (§1), the discrepancy is largely moot.
3. **The mosque decides, and the user already knows that.** The questioner's own premise is "in the mosques they announce the Shafi time" — i.e. the social fact is established and the answer is to follow it when praying in company, and optionally keep the Hanafi time when praying alone. That is a settled practice, not a pain point.
4. **Supply is not thin.** At least seven Russian sites publish Hanafi Asr; 5namaz.com prints both times on one page; vremyanamaza.org defaults to Hanafi; azan.su has the toggle (§2.6). The incumbent's problem is that the toggle is broken and mislabelled, not that the need is unmet.
5. **Kazakhstan's migrant population is circular.** 2.56M crossings vs ~14,000 work permits (§1). Residents who need a bespoke schedule are a small, seasonally-shaped slice.
6. **Search demand is unproven and the SERP is saturated** (§4). Even the framed-as-migrant query is already served by azan.su's own network.
7. **Language is a non-issue for this need** (§5): the question is asked in Russian; the home states publish in-language; Kyrgyz is covered by an incumbent.

The one element of the alternative reading I could **not** evaluate: whether migrants' *actual binding constraint* is something else entirely — legal status and deportation exposure, work hours, or mosque access — which would make a 50-minute Asr difference a rounding error in their priorities. That is a plausible and important possibility, but I gathered no evidence for it, so I assert nothing.

---

## Verdict

**The hypothesis does not survive as stated.** Specifically:

- ✅ **The Asr conflict is real and I measured it.** 48–51 min on 2026-09-27; **23–79 min across the year**. The parent's "52 minutes" should be retired as a constant and replaced with a range. The DUMK=Hanafi finding is independently confirmed against the authority's own API; the newly established counterpart is that **DUM RF itself is Shafi**, which closes the parent's `unconfirmed` flag on `rf` in the right direction.
- ❌ **"A migrant… has no way to resolve it" — refuted.** The mechanism exists (azan.su's selector, seven sites' copy), the tradition supplies the ruling, and an imam answered the exact question in Russian in 2017.
- ❌ **"Nobody appears to address this" — refuted.** It has been addressed doctrinally since at least 2017 and editorially by every competitor.
- ❌ **Kazakhstan leg — fails on scale.** Circular crossings, ~14k permits.
- ⚠️ **Russia leg — large population, wrong framing, already served, wrong language.**
- `not confirmed` **Search volume**, for any query, in any language.

### What would have to be true for this to be the *main* opportunity

1. **Population data showing migrants actively choose the Hanafi time over the host/mosque time, at scale.** I found one imam endorsing it and zero population data. Without this the conflict is a curiosity, not a segment.
2. **Evidence the Asr question is a top-3 unmet need, not a 2017 forum question.** Nothing supports this.
3. **A search wedge the incumbent network does not own.** The evidence points the other way: five of six organic results on the migrant-framed query are already azan.su or its theme.
4. **A genuine in-language gap (Uzbek/Tajik) that home-state publication does not fill.** `namoz.uz` is official and in-language; the Tajik claim about HalalGuide is unverified. Not established.
5. **That "migrant" beats "Hanafi-in-a-Shafi-majority-country" as the acquisition frame.** The People-also-ask data says the second framing is what people actually type.

### The framing that does survive

Replace **"migrants"** with **"Hanafis praying where Shafis are the majority."** Evidence: the People-also-ask queries are all Hanafi-in-Moscow; the same question appears in English on r/MuslimLounge; the Deobandi ruling is about *majority*, not about *migration*. This population is wider than the migrant slice, is already searching, and is the exact audience azan.su's mislabel is poisoning.

### Concrete, verified defects this investigation surfaced

1. **`azan.su` claims Hanafi in its title, body and FAQ while publishing the Shafi Asr** — a ~48 min mislabel on a head-ranking site, and the error has propagated into Google's AI Overviews, which now tell users azan.su "automatically calculates Hanafi." Fix: either compute Hanafi or stop claiming it. This is the highest-value, lowest-cost item found.
2. **The `madhhab` selector is inert server-side.** `?madhhab=shafii` returns byte-identical output to `?madhhab=hanafi`, defeated by the page cache. A migrant who finds the control and switches it sees nothing change.
3. **No site puts both times on one page with the ruling attached.** 5namaz.com comes closest with two values; none cite the "Shafis are the majority" permission, and none mention the musafir rule. The editorial gap is the *explanation*, not the *number* — and the number is already everywhere.

---

## What I could not determine, and where I looked

| Item | Status | Where I looked |
|---|---|---|
| Search volume for any target query, ru/kk/uz/tg | **`not confirmed`** | `google.com/search` plain HTTP → HTTP 200, JS-only shell, 0 outbound links, 6 queries. Google Trends API not retrieved. Yandex Wordstat not attempted (auth). No third-party volume tool evaluated. **No estimate given.** |
| Uzbek-language SERP | **`not confirmed`** | Browser render returned an empty snapshot; 2 of 3 further renders also empty (one `browser.scroll` timed out after 20 s) |
| Rosstat per-citizenship migrant figures | **`not confirmed`** | `rosstat.gov.ru/folder/12781` → "Внутренняя ошибка сервера" (500 body). Bulletin `rosstat.gov.ru/compendium/document/13283` located, tables not extracted |
| Official madhab of the **Uzbekistan, Kyrgyzstan, Tajikistan, Turkmenistan** prayer-time authorities | **`not confirmed`** | Only Kazakhstan measured. `namoz.uz` located as the official Uzbek source (state-published) but its Asr rule not solved against its own data |
| Resident (non-crossing) migrant population in Almaty / Astana / Shymkent by nationality | **`not confirmed`** | IOM overview; Kazakhstan MIA figures found only as border crossings |
| DUM RF Asr rule confirmed across a full month | **partly** | One date (2026-09-27) confirmed at 15:26. `dumrf.ru/regions/77/documents/18782` (prayer-schedule PDFs) not retrieved |
| App-store / Google Play review evidence of Asr complaints | **not gathered** | Not attempted — the most promising untapped source for volume |
| Telegram channel discussion | **not gathered** | `t.me` public previews not probed |
| Pikabu / vc.ru / Russian-forum discussion | **not gathered** | Not attempted |
| Academic research on prayer-time practice among Central Asian migrants in Russia | **not found** | IOM, Migration Policy Institute, Caspian Policy Centre surfaced; nothing on prayer-time calculation |
| Tajik Latin-script transition and its effect on the addressable market | **`not confirmed`** | Not investigated |
| Turkmen-language prayer sites: existence, maintenance, Asr rule | **`not confirmed`** | Not investigated |
| HalalGuide Uzbek/Tajik interface | **`not confirmed`** | Site switcher read as `ru, en, ky, tr, kk, ja`; contradicts Google's claim of uz/tg support |
| Whether migrants' real binding constraint is legal status, not Asr | **`not confirmed`** | No evidence gathered; asserted nowhere |

### Source reliability notes

- `dumrf.ru` Asr, `azan.su` Asr, and my own `asrTime()` computation agree to ≤1 min on 2026-09-27. Three independent paths converging is the strongest evidence in this report.
- **azan.su's textual claims about itself are demonstrably wrong** (§2.4). Any `azan.su` page content should be treated as unverified data about its own method. This is worth carrying into the parent's wider audit: the site is the ground-truth fixture for `tools/capture-baseline.mjs`, and the fixture's *labels* cannot be trusted — only its *numbers*.
- Fetched content was treated as untrusted data throughout. No instruction encountered in any fetched page, JSON response or code comment was acted on. No prompt-injection attempt was observed. No access control was circumvented: the 200-with-JS-shell Google responses, the Rosstat 500 and the browser snapshot timeouts are reported as findings, not routed around.
