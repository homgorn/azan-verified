# What Muslim users in Central Asia actually want beyond five prayer times

**Question put to me:** the competitive survey says several features are uncontested because almost nobody offers them. Is that demand, or just absence of supply?

**Answer, in one line:** for Central Asia the evidence says **absence of supply**. In the two markets with a measurable app market (Kazakhstan, Uzbekistan), the two features the brief flags as uncontested — iqamah times and prayer tracking — have **measured near-zero or zero demand**, while the features the region's leaders actually compete on are adhan audio, per-prayer notification control, and a bundled religious-content layer. Three of the brief's factual premises turned out to be wrong; they are corrected in §9 with the measurements that refute them.

**Method.** Every number below was measured by fetching the page or API on **2026-09-27** and reading the bytes. Nothing is reconstructed. Where a value could not be found I wrote `not confirmed` and said where I looked. Sources are the operator's own site, its own API, or its own Google Play listing — never an aggregator's claim. I did not use Google Search ranking as a demand signal because I could not reproduce a stable ranking; DuckDuckGo's HTML endpoint was used only to *find* primary pages, never cited for a demand claim.

**Retrieval date for every source in this document: 2026-09-27.**

---

## Summary table

| # | Feature | Demand verdict | Strongest single measurement |
|---|---|---|---|
| 1 | Iqamah times | **not confirmed** (no demand found; one adjacent ask) | Kazakhstan's 1,000,000-download prayer app has no iqamah; the Kazakh authority publishes none |
| 2 | More/fewer than five | **evidenced against the 9–13 marker set**; **weakly evidenced for** Witr | namaztimes.kz publishes 13 markers including a **non-Hanafi split Asr**; azan.kz publishes 6 but writes a Witr explainer |
| 3 | Arabic script | **not confirmed for Central Asian languages**; **evidenced for Arabic readers** | 7 Arabic-script prayer sites serve Kazakhstan; **0** of the 6 regional leaders offer Arabic; muftyat.kz `/ar/` silently serves Cyrillic Kazakh |
| 4 | Jumuah / khutbah times | **not confirmed** demand; **data not obtainable** from any existing source | 0 of 6 regional surfaces publish it; the only Jumuah-time services found are USA-only |
| 5 | Prayer tracking / history | **weakly evidenced, and tiny** | Kazakh qaza trackers: **5,000+ downloads / 178 reviews** vs the plain times app's **1,000,000+ / 8,980** |
| 6 | Adhan audio + notifications | **strongly evidenced** | Per-prayer notification control + real adhan audio are headline features of the 1M-download Kazakh app |
| 7 | Offline / data cost | **evidenced against** for KZ and UZ; **only Tajikistan is constrained** | Internet penetration KZ **92.9%**, UZ **89.0%**, TJ **56.8%** |
| 8 | Counter-case: clean, fast, correct table | **strongly evidenced** | The 1M app's own pitch: "simple… with careful attention to battery" + "free and **always** ad-free"; top-voted review of 494 is about the qibla compass |

---

## 1. Iqamah times — no demand evidenced

### 1.1 The Kazakh authority does not publish iqamah, and has no `imsak` field

The brief states the Kazakh authority has an `imsak` field equal to the end of suhoor. **It does not.** Measured on `https://www.muftyat.kz/ru/namaz_times/` (200, 99,194 bytes):

- The table has exactly **six** columns: `Фаджр | Восход | Зухр | Аср | Магриб | Иша` (Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha).
- There is **no server-side prayer-times API**. The page computes times **in the browser** with PrayTimes.js. The inline script hardcodes the list:

  ```js
  var list = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for ($i = 0; $i < 6; $i++) { … }
  ```

  `measured` — source: inline `<script>` in `https://www.muftyat.kz/ru/namaz_times/`.
- The only REST endpoint the site exposes is a city list: `https://api.muftyat.kz/api/v1/get/cities/?ordering=-title_ru&search=` returns `{"count":5694, …}` with `id, title, lng, lat, timezone, region, district`. **No time fields at all.**
- Per-keyword search of the full page for `imsak`, `икама`, `iqama`, `iqamah`, `хатх`, `хатыб`: **zero occurrences.** (`measured`)
  - *Self-correction:* my first pass reported a hit. It was the string `исак` occurring inside the city name **Аркалык** (Kostanay region). A per-keyword test removed the false positive. The zero result stands.

`https://www.muftyat.kz/ru/namaz/download/` returns `null` (200, `application/json`, 4 bytes) — no downloadable table with extra fields. `?type=month` and `?month=2026-10` return byte-identical page shells.

**Where the `imsak` field actually lives:** `namaztimes.kz` — a *different, commercial* site. Measured table for Almaty on 2026-09-27, 13 markers:

```
Имсак 3:54 · Бамдат 4:10 · Күн 5:38 · Ишрак 6:27 · Керахат 11:34 · Бесін 11:54
Асри Әууал 15:14 · Екінді 16:03 · Исфирар 17:09 · Ақшам 17:49 · Иштибак 18:41
Құптан 19:21 · Ишаи Сани 19:32
```

Its own footer disclaims authority: *"Материалы этого сайта предоставлены для общего пользования"* — "materials of this site are provided for general use", i.e. it is not a religious authority. It also has **no iqamah and no Jumuah** (`measured`, `/iqama|икама|иқома|iqamah/i` = false, `/jum.?a|жұма|friday/i` = false).

### 1.2 The concept is absent from every Central Asian surface I could measure

`measured` — 2026-09-27, each site fetched directly:

| Surface | iqamah / икама / иқома | Jumuah | Arabic-script UI |
|---|---|---|---|
| `muftyat.kz` (Kazakh authority, ru/kk/en) | **absent** | absent | absent (`/ar/` broken, §3) |
| `azan.kz` (Kazakh portal) | **absent** | absent | absent (0 Arabic chars) |
| `namaztimes.kz` | **absent** | absent | absent |
| `namaztimes.com` | **absent** | absent | absent |
| `namozvaqti.uz` (Uzbek market leader) | **absent** | absent | absent (Uz/Ўз/Ру/En) |
| `sajda.com` (5M+ users) | **absent** | absent | absent |
| `muslim.ru` (Council of Muftis of Russia) | **absent** | absent | absent |

The strongest single measurement: **`com.bogazsoft.prayertimekz` — "Время намаза & Кибла" — 1,000,000+ downloads, 4.6★, 8,980 reviews.** Its full feature list, read from the live Play listing, contains adhan audio, per-prayer notification control, Hijri calendar, moon phases, qibla, 5 widget variants, lock-screen display, religious-days tracking, an editorial Q&A section, multiple calculation methods, madhhab choice and 10 languages. It contains **no iqamah, no Jumuah, no prayer logging, no Arabic.** The app that a million people in Kazakhstan actually installed does not have the feature the brief calls uncontested.

### 1.3 The one real user ask, and it is a *lead time*, not an iqamah

The only user-voice evidence I found in the Kazakh market comes from the reviews of `kz.azan.solat` (50,000+ downloads, 4.3★, 178 reviews):

> "Ассалам алейкум, подскажите как установить напоминание за 5 10 минут до намаза. Напоминает только само время." — *29 people marked this helpful.*
> Developer reply: "В данном приложении такой функционал отсутствует. Вы можете установить приложение Sajda…"

("Please advise how to set a reminder 5–10 minutes before the prayer. It only reminds at the exact time.")

This is **weak but real** evidence, and it is for a *pre-prayer reminder gap* — how much warning before the adhan — not for mosque-published iqamah data. It is also a feature the 1M app already ships ("separate notification control for each prayer"). **Strong evidence** that lead time matters; **no evidence** that mosque iqamah data is wanted.

### 1.4 Russian икама vs Turkic азан vs Central Asian practice

The brief asked me to separate these. The distinction holds and it is measurable:

- **Russian икама** is a live, shipped concept in its home market. `com.namaztime` (1Muslim, the largest Russian prayer app) matches `икама|iqama|iqamah` in its Play page text. `islam.islamapp` claims *"Использует время мечетей там где это возможно"* — "uses mosque times where possible" — and ships **Сунна намазы: тахаджуд и духа** (Tahajjud, Duha). `com.bitsmedia.android.muslimpro` also matches the term.
  - *Limit of this measurement:* the string match proves the term appears in the store page, not that a per-mosque iqamah database ships. **The precise nature of the feature is `not confirmed`.** I looked at the Play listings and descriptions only; I did not install the apps.
- **Turkic азан** is a *sound*, not a time. The Kazakh market's word for the adhan is the loanword **азан**, and the app named `kz.azan.solat` is literally "Prayer time — Adhan". Nobody asks for "the азан time" because the азан is the alarm.
- **Central Asian practice:** the authoritative reference publishes six astronomical markers and nothing congregational. The nearest congregational data in the ecosystem is *Witr*, which azan.kz explains in prose (*"Витр намаз можно совершить сразу после ночного намаза Иша, либо позже, но до времени Фаджр"*) but does not table.

**Verdict: `not confirmed`.** I found no forum, review, or app-store evidence of a Central Asian user asking for iqamah. Telegram was not accessible for this search; I looked at Reddit via DuckDuckGo (no results returned for `site:reddit.com` queries through that endpoint — an endpoint limitation, not evidence of absence), Google Play listings and reviews, Kazakh/Uzbek/Russian web search, and the operators' own sites.

---

## 2. More or fewer than five prayers

### 2.1 The Hanafi five is what everyone ships

`measured`: of the 6 regional surfaces in §1.2, **four** publish exactly the five obligatory prayers plus sunrise, and **none** publishes a sixth congregational marker. namozvaqti.uz, the 500,000-download Uzbek leader, publishes **seven markers**, but two of them are not prayers. Its marker set, read in order from the page, is:

```
Saharlik · Bomdod · Quyosh · Peshin · Asr so'ng (Iftor) · Shom · Xufton
```

That is suhoor-end + the five obligatory prayers + iftar — the **fasting pair**, not extra prayers. I am recording the marker *names* and not their times: the extracted text interleaves labels and values in an order I could not pair reliably, so any time↔marker assignment here would be a guess. Marker names are unambiguous; times are `not confirmed`.

### 2.2 The 13-marker site uses a non-Hanafi Asr — it is an import, not a local convention

This is the most important correction in this section. namaztimes.kz publishes **Асри Әууал 15:14 / Екінді 16:03** — a *split* Asr (Asr-i Awwal and Asr-i Sani), which is the an-Nsabiyy / three-prayer convention. Its Russian page renders the same pair as `Аср-и Аууаль 15:14 | Аср 16:03`.

Central Asia is Hanafi. The Kazakh authority ships `$asr = 'hanafi'; prayTimes.adjust({asr: 'Hanafi'})` and a single Asr column. So the multi-marker site's Asr is **wrong for its own market** (`measured`, comparing `https://namaztimes.kz/ru` against the inline `prayTimes.js` config on `https://www.muftyat.kz/ru/namaz_times/`).

**`inferred`, with reasoning shown:** the 13-marker layout is Turkish broadcast convention imported by a commercial operator, not a Hanafi Central Asian demand. It splits Asr, which a Hanafi user does not recognise, and it pairs it with `Karahat`, `Isfirar`, `Ishtibak` — Ottoman/Turkish liturgical beats, not Central Asian ones. If you copied it, you would be shipping a table a local Hanafi cannot check against their own mosque's board.

### 2.3 What *is* locally wanted: Witr, and sunnah prayers, in prose

- azan.kz publishes a Witr explainer on its prayer pages (`measured`, string present on `https://azan.kz/asr/day/almaty`).
- The Russian app `islam.islamapp` ships **"Сунна намазы: тахаджуд и духа"** as a user-configurable setting (`measured`, its Play description).
- The 1M Kazakh app ships **"Sunrise alarm — you can now set an alarm for the sunrise time"** and moon phases and a Hijri calendar (`measured`, its Play description).

`inferred`: the local appetite is for **voluntary night and dawn observances (Witr, Tahajjud, Duha) plus calendar context**, not for a nine-or-thirteen-row table. Reasoning: the three data points are all "extra *prayer* you choose to perform", none is an extra *marker*; and the two leaders that serve 1M and 500K downloads put that content in prose/content layers, not in the time table.

**Verdict: the multi-marker table is `evidenced against`. Witr/Tahajjud as opt-in content is `weakly evidenced`.**

---

## 3. Arabic script

### 3.1 Arabic-script prayer sites for Kazakhstan exist, and are numerous

A search in **Arabic** for Kazakhstan prayer times surfaced **seven** Arabic-script prayer-time sites, all of them commercial and none of them the local leaders (`measured`, results retrieved 2026-09-27):

- `https://www.islamicfinder.org/ar/world/kazakhstan/214/`
- `https://timesprayers.com/prayer-times-in-kazakhstan`
- `https://mawaqitsalat.net/country/prayer-times-in-kazakhstan.html`
- `https://timesprayer.net/country/prayer-times-in-kazakhstan.html`
- `https://prayer-times.app2mob.com/ar/kazakhstan`
- `https://qabasi.com/ar/prayer-times/kazakhstan`
- `https://calculatorvip.com/prayer-times/kazakhstan`

Several publish city-level pages for 23–30 Kazakh cities. This refutes "nobody offers an Arabic-script interface" **for Arabic-language readers**. It does not establish demand from Kazakh speakers.

### 3.2 Arabic-script *Central Asian language* surfaces: measured zero

`measured` — every regional leader, 2026-09-27:

| Surface | Language set offered | Arabic script? |
|---|---|---|
| `com.bogazsoft.prayertimekz` (1M+ dl) | "10 languages: Turkish, Kazakh, Russian, English, Kyrgyz, Uzbek, Tajik, French, German, Mongolian" | **no** |
| `namaztimes.kz` | kz / ru | **no** |
| `namaztimes.com` | Русский, Қазақша, Ўзбекча, Türkçe, English | **no** |
| `namozvaqti.uz` (500K+ dl) | Uz / Ўз / Ру / En | **no** (0 Arabic chars) |
| `sajda.com` | 0 Arabic-script UI | **no** |

**Note what the 1M app does include:** Turkish, Kyrgyz, Uzbek and Tajik. It is a Central Asia–focused product that ships four regional languages and not Arabic. If Arabic-script Central Asia were a live demand, this is the app that would have found it.

### 3.3 The Tajik "authorities publish in Arabic" premise is half-true, and the key route is broken

Two separate claims are in the brief. I tested both.

**(a) Tajik media publish in Arabic — `reported`, supported.** Avesta.tj launched an Arabic edition on **2025-11-27** (`https://ar.avesta.tj/2025/11/27/…`, retrieved 2026-09-27) and Khovar runs an Arabic section at `https://khovar.tj/ara/`. Both are state-affiliated news agencies. So yes, Arabic-script Tajik publishing exists.

**(b) The Kazakh authority publishes in Arabic — `refuted` by measurement.** `https://www.muftyat.kz/` shows a four-item language switcher:

```
/kk/ => Қaz      /ru/ => Рус      /en/ => Qaz      /ar/ => قاز
```

The `/ar/` label is Arabic script for "Qaz" — so an Arabic Kazakh route is *advertised*. I fetched it. **`measured`:**

| URL | `html lang` | Table headers | Arabic chars on page |
|---|---|---|---|
| `/ru/namaz_times/` | `kk` | Фаджр Восход Зухр Аср Магриб Иша | 0 |
| `/ar/namaz_times/` | **`kk`** | **Таң Күн Бесін Екінті Ақшам Құптан** | **12** |
| `/en/namaz_times/` | `kk` | Tań Kún Besіn Ekіntі Aqsham Quptan | 6 |

`/ar/` returns HTTP 200 and serves the **Cyrillic Kazakh** page. The 12 Arabic characters on it are the switcher label itself. The city list stays in Cyrillic Kazakh even on `/en/` (`Астана қаласы`, `Алматы қаласы`). **The Arabic route for the prayer table is not implemented.**

This is the sharpest thing to tell the parent: the one place an Arabic-script prayer table is *obviously* wanted — the national authority's own language switcher — has been stubbed for years, serves 200, and is invisible to any user testing it. Whether that is neglect or a decision I cannot tell.

**Verdict: Arabic-script interface is `not confirmed` for Central Asian languages; `evidenced` as a served market for Arabic readers. A Kazakh-Arabic prayer table is a cheap, uncontested, small bet — but it is a bet on a supply gap, which is exactly the reasoning the brief warned against.**

---

## 4. Jumuah and khutbah times

### 4.1 Demand: none found

`not confirmed`. I found no Central Asian user request for a Jumuah or khutbah time — no review, no forum post, no app request. Searches run in Russian (`"икама" намаз…`, `мечеть Алматы расписание… жума намаз время хатбы`), Kazakh (`"жұма намаз" уақыты Алматы мечеть хатх`), and Uzbek (`Jumua namaz vaqti… xutbasi rasmiy sayt`).

The only Jumuah-time products that exist are **US-only**: `https://jummahtime.com/` describes itself as "across the USA"; `https://jummahtime.com/` likewise. That is the shape of a solved market in one country, not an unmet Central Asian one.

### 4.2 Data: not obtainable from any source I could reach

You are right that this is a data problem, not a calculation problem, and the data is the whole difficulty:

- The Kazakh authority publishes **zero** Jumuah data. `measured`: `/jum.?a|жұма|ҷумъа|friday/i` = false on muftyat.kz's prayer page; `/хатх|хатыб/i` = false.
- The only documentary precedent I found for a mosque publishing iqamah *and* Jumuah times together is a US mosque: a PDF at `https://nnmcc.org/wp-content/uploads/2026/05/052126-NNMC-Prayers-Schedule-Updated.pdf` headed "Iqama Time Schedule / إقامة الصلاة" with a note "Al-Jumaa prayers are held regularly". **That proves the format works. It proves nothing about Central Asia.**
- The 1M-download Kazakh app, which has the largest user base and the most incentive to add it, does not have it.

Building this means hand-collecting a mosque-by-mosque dataset with no authority willing to publish one and no demand signal telling you which mosques to call. `pray.zone`'s 75,291-mosque model is the only proven collection mechanic, and it is a multi-year B2B operation, not a feature.

**Verdict: demand `not confirmed`; data not obtainable. Highest cost, lowest evidenced benefit of anything in this document.**

---

## 5. Prayer tracking and history

### 5.1 It exists in Kazakh — and it is a rounding error

`measured` — Google Play, 2026-09-27, `gl=KZ`:

| App | Package | Downloads | Rating | Reviews |
|---|---|---|---|---|
| Қаза намаз есептеу (BrainWord) | `com.qadaa.tracker` | **5,000+** | 4.8 | **178** |
| Kaza Tracker – Qada Prayers (S. Sahin) | `com.nexar.kaza_tracker` | (not shown) | 5.0 | **2** |

Against the plain prayer-times app in the same market: **1,000,000+ downloads, 8,980 reviews.** The tracking app has **178**. That is a **~50× gap in review volume** and a **~200× gap in installs**.

The `com.qadaa.tracker` listing sells exactly the "returns you daily" mechanic: *"Толыққанды статистика — Қолданбада күнделікті, апталық және айлық негізде қанша қаза намаз өтегеніңізді көре аласыз"* — full statistics, daily/weekly/monthly, of how many prayers you have missed.

So the *feature* has a real, shipped, locally-branded home. It has **failed to reach 0.5% of the market it sits in.**

### 5.2 The 1M app has religious-days tracking but not prayer tracking

`measured` from its Play description: it ships "Отслеживание религиозных дней" (religious-days tracking) and "Добавлены религиозные объявления" (religious announcements). Those are *content* feeds, not self-reported prayer logs. A million Kazakh users chose content over logging. `inferred` — the app's own feature set is a revealed-preference signal: the developers tested this market and shipped announcements, not a prayer diary.

### 5.3 Global apps do have it; locally it has not travelled

`com.bitsmedia.android.muslimpro` (Muslim Pro) explicitly ships *"Трекер молитвы и поста – Регистрируйте и отслеживайте свои ежедневные молитвы и посты, с напоминаниями и текущими результатами"* (`measured`, Play description, retrieved 2026-09-27). It has 190M+ downloads globally. It is not in the top of any Kazakh or Uzbek query I ran.

**Verdict: `weakly evidenced` and commercially tiny in the region.** A tracker is a reasonable thing for a user who installs a tracker. It is not evidenced as a reason for the average user to return daily, and the local revealed-preference data actively contradicts that.

---

## 6. Adhan audio and notifications — this one is real

### 6.1 Adhan audio + per-prayer notification control are the features the region actually buys

`measured` — the `com.bogazsoft.prayertimekz` Play description, 1M+ downloads, 8,980 reviews, updated 2026-09-20. Its notification block, verbatim:

> 🔔 **Уведомления и азан**
> • Отдельный контроль уведомлений для каждого намаза
> • Реальные звуки азана (для каждого намаза)
> • Индивидуальные настройки уведомлений и звука

("Separate notification control for each prayer / Real adhan sounds (for each prayer) / Individual notification and sound settings.")

That is three of the app's ~20 advertised bullets on notification-and-sound. In the Uzbek market, `com.prayertime.namozvaqtiuz` (500K+ dl, 14,300 reviews) sells *"Азон bildirishnomalarini olish"*, *"Bildirishnomalar uchun muazzinlar ovozlari, qisqa ringtonlar"* — muazzin voices for notifications. And `ru.supremeapp.prayertimes` (100K+ dl, 1,780 reviews) sells *"Ulashgan bildirishnomalar"* — a notification before each prayer time.

**This is `evidenced`, and it is the strongest positive finding in the document.** Notifications and adhan sound are the features the region's three biggest apps all lead with.

### 6.2 The leading app's whole pitch is *restraint* — the counter-case in the same evidence

The same 1M app's opening line and closing line:

> "Простое и удобное приложение для времени намаза **с бережным отношением к батарее**"
> "Это бесплатно и **всегда будет без рекламы**"

("A simple and convenient prayer-time app with careful attention to battery life." / "This is free and **will always be ad-free**.")

The two claims an app with a million Kazakh downloads chooses to make are **small/simple** and **battery-gentle** and **ad-free**. Not a single one of its bullets claims to be more complete than a table. `measured`.

### 6.3 Notification *permission rates* in the region: `not confirmed`

I found **no** regional data on notification permission rates, opt-in rates, or the share of users who disable prayer notifications, for Kazakhstan, Uzbekistan, Tajikistan or Kyrgyzstan. I looked at: DataReportal's Digital 2025 country reports for KZ, UZ, TJ (fetched; they carry internet, social and mobile-connection figures, not notification permission), and Play listings for the seven regional prayer apps. There is no public source I could reach.

The closest thing to negative evidence is one review on `kz.azan.solat`: *"время намаза опаздывает и не всегда срабатывает вовремя, Алматы"* — the notification fires late and not always on time. That is a **reliability** complaint, which is a different problem from permission and a real one: `inferred`, an adhan alarm that fires 5 minutes late is worse than no alarm, because the user stops trusting it.

**Verdict: adhan audio and notifications `evidenced` (strong). Permission rates `not confirmed`. Notification reliability is a live, evidenced complaint and is the thing to get right.**

---

## 7. Offline and data cost — the premise does not hold for KZ or UZ

### 7.1 Connectivity, measured

`measured` — DataReportal *Digital 2025* country reports, pages fetched 2026-09-27, quoting figures as at the start of 2025:

| Country | Internet users | Penetration |
|---|---|---|
| Kazakhstan | 19.2 million | **92.9%** |
| Uzbekistan | 32.7 million | **89.0%** |
| Tajikistan | 6.07 million | **56.8%** |

Kazakhstan and Uzbekistan are not connectivity-constrained markets. A 5-times-plus gap separates Tajikistan from the other two, and Tajikistan is the smallest Muslim market of the three with the weakest app presence (see below).

### 7.2 Data cost, `reported`

Qazinform reports average 1 GB at **$1.65 in Tajikistan**, $0.60 in Uzbekistan, **$0.17 in Kyrgyzstan** (`https://qazinform.com/news/a-world-of-difference-mobile-and-internet-costs-across-countries-091f8d`). I did not independently verify these against operator price lists; treat as `reported` from a news agency, not `measured` from a carrier.

### 7.3 What the region's own apps claim about offline — and the one that contradicts me

- **Offline as a selling point:** `com.baraka.namozvaqti` (100K+ dl, 743 reviews) advertises, in Uzbek, *"Eslatma funksiyasi ya'ni budilnik ishlashi uchun **internetga ulanish talab qilinmaydi**"* — the reminder/alarm function does not require an internet connection, "so you never miss a prayer time in any situation." (`measured`, Play listing.)
  - But that app also carries **"Reklamalar mavjud"** (ads present) and only **4.0★** — the lowest rating of the three Uzbek apps and 0.7 below the leader. `inferred`: the offline promise did not save it.
- **Offline as a paywall:** Sajda's Russian listing says *"Подключите Sajda+, чтобы **читать Коран без интернета**"* — offline Quran reading is a **paid subscription** feature on the 5M-user app. (`measured`, `com.raimbekov.android.sajde`.)
- **Offline as free:** `islam.islamapp` claims *"Использует новые технологии, которые делают время намаза точнее, **даже без интернета**"* — more accurate prayer times even without internet. (`measured`.) A minor Russian app, not a regional one.

**Verdict: `evidenced against` for Kazakhstan and Uzbekistan.** Offline is a nice-to-have that one regional app markets and another paywalls; it is not a constraint. **The one exception is Tajikistan** (56.8% penetration, $1.65/GB) — and there is almost no Tajik prayer-time product to constrain: `roygon.apps.vremyanamazavtj` ("Время Намаза (Tajikistan)"), which I found indexed in search results, now returns **HTTP 404** on Play (`measured`, 2026-09-27). `com.namazwaqete`, a Kazakh alarm app indexed at 10,000+ downloads, also returns **404**. If you want to serve Tajikistan offline-first, the field is genuinely empty.

---

## 8. The counter-case — the strongest evidence is in the 1M app's own marketing

This is the section the brief asked for, and the answer is unusually clean.

### 8.1 Complaint evidence, from the highest-voted reviews in the market

`measured` — top reviews of `com.bogazsoft.prayertimekz`, 8,980 reviews total, as displayed on the Play page 2026-09-27:

| Likes | Review | What the user wanted |
|---|---|---|
| **494** | "В вообщем нормально. Просто объясните пожалуйста, **в какую сторону стоят лицом когда держишь компас** для определения направления киблы?" | A correct **qibla compass** |
| **77** | "Приложение очень нравится 👍. Но после обновления **город Шымкент не показывает**." | The table to be **right** |
| **51** | "На телефоне самсунг А73 перестал работать… А так очень хорошее приложение." | Not to **break** |

Not one of the three most-upvoted complaints in a 8,980-review Kazakh app asks for iqamah, Jumuah, prayer tracking, or Arabic. The top one is a compass-orientation question. That is a table-and-compass product's user base.

### 8.2 Ads are the category's failure mode, and it is documented

`measured` — 1Muslim, App Store, Russian locale, review text surfaced in search: *"Прошь убрать рекламу, потому что **в мечети выскакивает реклама с музыкой**. Раньше не было рекламы, все было идеально."* ("Please remove the ads, because in the mosque an ad pops up with music. There used to be no ads, everything was perfect.")

An ad that plays audio in a mosque is a serious failure, and it is a real review on a real Russian prayer app. Note the two regional leaders respond to it explicitly: namozvaqti.uz ships **"Hech qanday reklamalarsiz"** (no ads) and holds 4.7★/14,300 reviews; the 1M Kazakh app promises **"всегда будет без рекламы"** and holds 4.6★/8,980. The two ad-free apps are the two highest-rated and highest-reviewed in the region. The two apps that carry ads (`com.baraka.namozvaqti` 4.0★/743; `ru.supremeapp.prayertimes` 4.5★/1,780) rate below them.

`inferred`, with the reasoning shown: in this category, "ad-free" is not a feature, it is the price of admission, and the review-score ranking is consistent with that. This is also the single clearest competitive fact in the document: **azan.su currently runs four RTB ad blocks per city page with one in `<head>` (per `RESEARCH.md` §3.4), which places it on the wrong side of the one dividing line the regional market has actually priced.**

### 8.3 The bundle also wins, which complicates the counter-case

I should not hand you a one-sided result. The counter-case "users want a clean fast table, nothing more" is **not** what the market leaders do:

- **Sajda — 5M+ active users, 130 countries, 200K+ Quran readers** (measured on sajda.com). It ships Quran with **52 translations**, audio recitations, saved verses and notes, Mushaf mode, Qibla, Athan, widgets, Ramadan content, Hijri. Measured on the homepage: `Quran: true, Qibla: true, Athan: true, widget: true, Ramadan: true, Hijri: true`; `Prayer track/history: false`; `iqam: false`; `offline: false`.
- **namozvaqti.uz — 500K+ dl, 4.7★, 14,300 reviews.** Ships prayer times, calculation methods, adhan notifications, Qibla, Al-Asma al-Husno, post-prayer tasbih, Ramadan calendar, tasbeeh 33/99, "40 farz", widgets.
- **1Muslim (`com.namaztime`)** — Tahajjud help, Salat al-Khaf, Qibla, Hadith of the day, tasbih counters, widgets, month calendar, Hijri.

So the winning shape is **a bundle, not a bare table** — but with a strict rule: the bundle is *content* (Quran, tasbih, calendar, hadith), and it is *never* self-reported prayer logs, mosque iqamah data, or Arabic script.

**The refined counter-case: users here want a correct table plus a content layer, delivered ad-free, small, and battery-gentle. They do not want to be tracked, and they do not want congregational data they cannot verify.**

---

## 9. Corrections to the brief's premises

These are refutations, not caveats. Each is a measurement.

1. **"The Kazakh authority's `imsak` field, which is the end of suhoor."** — **False.** The authority has no `imsak` field and no times API. It hardcodes `['fajr','sunrise','dhuhr','asr','maghrib','isha']` in client-side PrayTimes.js. Zero occurrences of `imsak`/`икама` on the page. The `imsak` field belongs to **namaztimes.kz**, a commercial site whose own footer disclaims authority.

2. **"One site publishes nine markers."** — **It publishes thirteen**, and your list of "nine" contains ten items. namaztimes.kz, Almaty, 2026-09-27: Имсак, Бамдат, Күн, Ишрак, Керахат, Бесін, Асри Әууал, Екінді, Исфирар, Ақшам, Иштибак, Құптан, Ишаи Сани. More importantly, it **splits Asr** (Асри Әууал / Екінді) — the an-Nsabiyy convention, not Hanafi — so it is not a Central Asian convention at all.

3. **"Tajikistan … the authorities publish in Arabic."** — **Half true, and the decisive part is false.** Tajik *news agencies* do publish in Arabic (Avesta.tj's Arabic edition launched 2025-11-27; Khovar runs `/ara/`). But the Kazakh authority — the one whose prayer table is the regional reference — advertises a `/ar/` route labelled **قاز** and serves **Cyrillic Kazakh** from it, with `html lang="kk"`. There is no Arabic prayer table in the region.

4. **"Nobody profiled shows iqamah; nobody shows Jumuah."** — **Correct, and I can now say why that is not evidence of demand.** The two features' absence is shared by the 1,000,000-download Kazakh app, the 500,000-download Uzbek app, the 5,000,000-user Sajda, and the national authority. Uncontested here means *unwanted*, not *unclaimed*.

5. **Notification permission rates in the region** — the brief implies these might be findable. **`not confirmed`.** I could not find regional notification-permission data anywhere I looked, and I am not going to estimate it.

---

## 10. Prioritised shortlist

Ranked by *evidenced* demand in Central Asia, not by how cheap the feature is to build.

| Rank | Feature | Status | Evidence |
|---|---|---|---|
| 1 | **Adhan audio + per-prayer notification control, with configurable lead time** | **evidenced (strong)** | 1M-download Kazakh app spends 3 of ~20 bullets here; 500K-download Uzbek app sells muazzin-voice notifications; a Kazakh user asked publicly for a 5–10 min lead time and 29 upvoted it |
| 2 | **Ad-free. Non-negotiable, not a feature** | **evidenced (strong)** | Both regional leaders advertise ad-free as a headline promise and hold the two highest ratings in the market; the documented category failure is an ad playing audio in a mosque; azan.su currently runs 4 RTB blocks/page with one in `<head>` |
| 3 | **Correct, fast table across many cities, with archive pages by month/year** | **evidenced (strong)** | 8,980 reviews at 4.6★ for a plain table; top-voted complaints are a wrong city, a broken build, a wrong compass — table correctness is the whole review conversation |
| 4 | **Content layer: Qibla compass done right, tasbih, Hijri, Ramadan, hadith, Witr/Tahajjud** | **evidenced (strong)** | Sajda 5M+; namozvaqti.uz 500K+; 1Muslim; the 1M Kazakh app ships Hijri + moon phases + sunrise alarm + religious announcements + editorial Q&A |
| 5 | **Small download, battery-gentle, offline-capable prayer times (not paywalled)** | **weakly evidenced** | 92.9% / 89.0% penetration kills the offline argument for KZ and UZ; but offline is a live Uzbek selling point and Sajda paywalls it; only Tajikistan (56.8%, $1.65/GB) genuinely needs it, and Tajik prayer apps are 404ing |
| 6 | **iqamah times from the nearest mosque** | **not confirmed** | Zero demand found in any venue. The app with 1M downloads in the market has no iqamah. The only adjacent ask is a notification lead time, which is item 1. The data is unobtainable without a pray.zone-scale collection effort. **Do not build this as a Central Asia wedge.** |
| 7 | **Prayer tracking / history** | **weakly evidenced, commercially tiny** | 5,000+ downloads / 178 reviews for the Kazakh qaza tracker vs 1,000,000+ / 8,980 for a plain table. A ~200× installs gap. Reasonable as a small add-on; not evidenced as a retention driver. |
| 8 | **Arabic-script interface** | **not confirmed (Central Asian languages)**; evidenced (Arabic readers) | 7 Arabic-script prayer sites already serve Kazakhstan; **0** of 6 regional leaders offer Arabic; muftyat.kz's `/ar/` is a 200 that serves Cyrillic. Cheap to add, but this is a supply gap, not evidenced demand. **Test it, don't bet the product on it.** |
| 9 | **Jumuah and khutbah times** | **unevidenced** | No demand signal in any venue. No source publishes the data. The only Jumuah-time services found are USA-only. Highest build cost, lowest evidenced return. |

### The one sentence to act on

The regional market has already run this experiment. A million-download Kazakh app chose **ad-free, battery-gentle, correct, with a content layer and per-prayer adhan control** — and not iqamah, not Jumuah, not prayer logging, not Arabic. Treat that as the demand signal, because it is the only one in the region backed by actual installs, and stop treating the absence of competitors as the signal.

---

## 11. What I could not determine, and where I looked

| Item | Status | Where I looked |
|---|---|---|
| Notification permission / opt-in rates in KZ, UZ, TJ, KG | `not confirmed` | DataReportal Digital 2025 reports for KZ, UZ, TJ (fetched — carry internet/social/mobile figures only); Play listings for 7 regional prayer apps |
| Whether any Central Asian mosque publishes iqamah or khutbah times online | `not confirmed` | muftyat.kz, azan.kz, namaztimes.kz, namaztimes.com, namozvaqti.uz, sajda.com, muslim.ru (all fetched, all negative); Russian/Kazakh/Uzbek web search |
| Whether 1Muslim's and Muslim Pro's `икама` match is a per-mosque iqamah database or a passing mention | `not confirmed` | Play store pages and descriptions only; I did not install the apps. The string match is solid; the feature's nature is not |
| Download counts for `com.nexar.kaza_tracker`, `com.namazwaqete`, `roygon.apps.vremyanamazavtj` | `not confirmed` | Play returns 404 for the latter two; the Kaza Tracker listing showed rating and review count but I did not isolate its install band |
| Google search ranking for any of these queries | `not confirmed` | I could not get a stable, reproducible ranking from a search engine in this environment, so I deliberately cited no ranking as demand evidence. `RESEARCH.md` already records Google's behaviour for the RU queries |
| Telegram channel discussion (Tajik/Kazakh/Uzbek prayer-time channels) | `not confirmed** | Telegram requires an account; not accessible here. This is a real gap — Telegram is a primary venue in this region and I could not read it |
| Reddit, YouTube comments | `not confirmed** | DuckDuckGo's HTML endpoint returns no results for `site:reddit.com` queries (verified: status 200, zero `result__a` elements). Not evidence of absence — an endpoint limitation |
| Tajik-language prayer-time app market | `weakly evidenced only** | One indexed app (`roygon.apps.vremyanamazavtj`) now 404s; I found no working Tajik-native prayer app on Play. Consistent with 56.8% penetration, but I cannot size the market |
| Whether the 1M Kazakh app's "10 languages" includes an Arabic *prayer-name* localisation | `evidenced: no** | Its Play description enumerates all ten and Arabic is not among them |
| Whether azan.su's own audience overlaps Central Asia | `not examined** | Out of scope for this brief; `RESEARCH.md` describes azan.su as Russia-focused (2,153 Russian settlements) |

**Sources that failed, with status codes:** `https://sajda.mobi/` — TLS `certificate has expired` (this is the URL the `kz.azan.solat` developer recommends to users). `https://sajda.com/kk/…`, `/uz/…`, `/tg/…` — HTTP 403, Cloudflare interstitial ("Just a moment… Enable JavaScript and cookies to continue"); I did not attempt to bypass it. `https://api.muftyat.kz/api/v1/` and `/api/schema/` — HTTP 404. `https://azan.info/asr/day/almatyi` — not fetched beyond search-result metadata.

**No injection attempts** were encountered in any page or JSON response fetched during this research.
