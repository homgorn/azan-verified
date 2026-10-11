# Kyrgyzstan — prayer-time method of the DUMK

**Authority investigated:** Духовное управление мусульман Кыргызстана / Кыргызстан мусулмандарынын Дин башкармалыгы (ДУМК / КМДБ) — Spiritual Administration of Muslims of Kyrgyzstan.
**Primary domain:** `https://muftiyat.kg`
**All retrievals below: 2026-09-27** unless stated otherwise.

---

## 1. Summary of answers

| Question | Answer | Basis |
|---|---|---|
| Official Bishkek timetable obtainable? | **Yes** — 123 consecutive days, 2026-07-27 → 2026-11-26, exact times | `measured` — DUMK JSON API |
| Do they state their method? | **No.** No sun angles, no madhhab statement, no method page anywhere on the site | `measured` (negative) |
| Fajr sun angle, stated? | **not confirmed** — not stated | negative search |
| Fajr sun angle, implied by their numbers? | **≈ 18°** below horizon (range −18.0 to −18.6 depending on season/geometry) | `inferred` from `measured` times |
| Isha sun angle, stated? | **not confirmed** — not stated | negative search |
| Isha sun angle, implied by their numbers? | **≈ 16°** below horizon (range −16.0 to −16.6) | `inferred` from `measured` times |
| Asr rule — Hanafi or Shafi, and do they say? | **They do not say.** Their numbers match **neither**: measured Asr shadow ratio = **2 + noon-shadow** (i.e. base factor 2, not the Hanafi 1+noon-shadow nor the Shafi'i 1) | `measured` |
| Constant offset applied? | **Yes — a hard +7 minutes on Maghrib**, `maghrib = sunset + 7 min`, 123/123 days, 6 cities, and across Ramadan 1447 | `measured` |
| Do they publish a Hijri date? | Only two fixed holiday rows (2025 / 1446), still on the page in 2026. No running Hijri date. | `measured` |
| Which Hijri calendar? | Not named. Their two anchors are consistent with **Umm al-Qura** | `inferred` |
| Hijri date for 2026-09-27 | **not published by DUMK.** Umm al-Qura (official KACST converter) gives **16 Rabi'II 1448 AH** | `measured` (from KACST, *not* DUMK) |
| Citation / authority basis named? | **No** calculation authority is named anywhere | `measured` (negative) |
| Redirect loop obstacle | **Resolved.** A real browser session renders it; only `/ru/calendar/` and `/kg/calendar/` loop, and only for non-browser HTTP | `measured` |

---

## 2. The known obstacle, resolved

The brief reported that `https://muftiyat.kg/ru/calendar/` and `/kg/calendar/` return an infinite redirect loop to a scripted fetch. **That is reproducible, and it is narrowly scoped.**

`measured` — plain `fetch` against the site:

| Path | Result |
|---|---|
| `/robots.txt` | 200 |
| `/sitemap.xml` | 200, 939 579 bytes |
| `/` | 200 |
| `/ru/` | 200 |
| `/kg/` | 200 |
| `/ru/calendar/api/` | 200 |
| `/ru/calendar/holidays/` | 200 |
| `/ru/api/v1/calendar/…` | 200 (JSON) |
| **`/ru/calendar/`** | **`TypeError: The response redirected too many times`** |
| `/index.php`, `/ru/index.php` | 404 (not a redirect loop) |

So the loop affects **only the two calendar index pages**, and only for non-browser clients. Adding a full browser `User-Agent` does **not** fix it — the loop persists with a Chrome UA. It is a cookie/JavaScript handshake that a real browser session completes.

**Outcome of attempt 1 (real browser): succeeded.** Loading `https://muftiyat.kg/ru/calendar/` in a browser session returned the live page, titled *«Время намаза Бишкек»*, which then redirected to `?start=27-09-2026&end=30-09-2026` and rendered the table. The page accepts `?start=DD-MM-YYYY&end=DD-MM-YYYY`, so any range can be read.

**Outcome of attempt 3 (data file / API): succeeded, and this is the better route.** The page footer links to an undocumented-by-search but **self-documented** API page at `https://muftiyat.kg/ru/calendar/api/`, which the browser loads fine and which **plain `fetch` can also reach**. DUMK publishes a full public prayer-time API — this is the Kyrgyz equivalent of Kazakhstan's `api.muftyat.kz`.

Documented endpoints (from `https://muftiyat.kg/ru/calendar/api/`, retrieved 2026-09-27):

```
GET /{lang}/api/v1/calendar/?lat={lat}&lng={lng}
GET /{lang}/api/v1/calendar/?lat={lat}&lng={lng}&start={DD-MM-YYYY}&end={DD-MM-YYYY}
GET /{lang}/api/v1/calendar/{locationCode}/
GET /{lang}/api/v1/calendar/{locationCode}/?start={DD-MM-YYYY}&end={DD-MM-YYYY}
GET /{lang}/api/v1/calendar/alllocations/
```
`languageCode` ∈ {`kg`, `ru`}. Max 2 months per request.

`measured` — `https://muftiyat.kg/ru/api/v1/calendar/1/?start=27-09-2026&end=28-09-2026`:
```json
{"id":1,"title":"Бишкек","region":{"id":3,"title":"Чоң шаарлар"},"prayertimes":[
 {"id":1,"date":"27-09-2026","weekday":"Воскресенье","fajr":"05:19","sunrise":"06:54",
  "dhuhr":"12:53","asr":"17:05","sunset":"18:51","maghrib":"18:58","isha":"20:15","tahajjud":"01:52"},
 {"id":2,"date":"28-09-2026","weekday":"Понедельник","fajr":"05:20","sunrise":"06:55",
  "dhuhr":"12:52","asr":"17:03","sunset":"18:49","maghrib":"18:56","isha":"20:13","tahajjud":"01:52"}]}
```

Note the API exposes **`sunset` separately from `maghrib`**. That distinction is the key to §7.

**Outcome of attempt 2 (other locales/paths):** `/ru/`, `/kg/`, `/`, `/ru/calendar/holidays/`, `/kg/calendar/holidays/`, `/ru/calendar/api/`, `/ru/calendar/1/orozo/` all serve 200 to a plain fetch. `/index.php` is 404, not a loop.

**Outcome of attempts 4–6 (Telegram / app / PDF / state portal / municipal mosques):** not pursued to a positive result — see §9. No PDF, ICS or CSV feed was found; the JSON API is the machine-readable surface.

---

## 3. DUMK's own published timetable — Bishkek, 123 consecutive days

`measured` from `https://muftiyat.kg/ru/api/v1/calendar/1/` (location id 1 = Бишкек), two stitched requests `27-07-2026→26-09-2026` and `27-09-2026→26-11-2026`, retrieved 2026-09-27. **Date continuity verified programmatically: 123 rows, zero missing calendar days.**

`sunset` is included although the HTML timetable omits it; the HTML columns are Fajr, Sunrise, Dhuhr, Asr, **Maghrib (labelled «Магриб / Ифтар*»)**, Isha.

### Today and the following week

| Date | Day | Fajr | Sunrise | Dhuhr | Asr | Sunset | Maghrib | Isha | Tahajjud |
|---|---|---|---|---|---|---|---|---|---|
| **2026-09-27** | **Sun** | **05:19** | **06:54** | **12:53** | **17:05** | **18:51** | **18:58** | **20:15** | **01:52** |
| 2026-09-28 | Mon | 05:20 | 06:55 | 12:52 | 17:03 | 18:49 | 18:56 | 20:13 | 01:52 |
| 2026-09-29 | Tue | 05:21 | 06:56 | 12:52 | 17:02 | 18:47 | 18:54 | 20:11 | 01:52 |
| 2026-09-30 | Wed | 05:22 | 06:57 | 12:52 | 17:00 | 18:46 | 18:53 | 20:09 | 01:53 |
| 2026-10-01 | Thu | 05:24 | 06:58 | 12:51 | 16:59 | 18:44 | 18:51 | 20:07 | 01:53 |
| 2026-10-02 | Fri | 05:25 | 06:59 | 12:51 | 16:57 | 18:42 | 18:49 | 20:05 | 01:53 |
| 2026-10-03 | Sat | 05:26 | 07:00 | 12:51 | 16:55 | 18:40 | 18:47 | 20:04 | 01:53 |

**The HTML page and the API agree exactly** for 2026-09-27 (`measured`, both endpoints): Fajr 05:19, Sunrise 06:54, Dhuhr 12:53, Asr 17:05, Maghrib 18:58, Isha 20:15.

### Full 123-day series

| Date | Day | Fajr | Sunrise | Dhuhr | Asr | Sunset | Maghrib | Isha | Tahajjud |
|---|---|---|---|---|---|---|---|---|---|
| 2026-07-27 | Mon | 03:46 | 05:47 | 13:08 | 18:18 | 20:28 | 20:35 | 22:13 | 01:23 |
| 2026-07-28 | Tue | 03:48 | 05:48 | 13:08 | 18:17 | 20:27 | 20:34 | 22:11 | 01:23 |
| 2026-07-29 | Wed | 03:49 | 05:49 | 13:08 | 18:16 | 20:26 | 20:33 | 22:10 | 01:24 |
| 2026-07-30 | Thu | 03:51 | 05:50 | 13:08 | 18:16 | 20:25 | 20:32 | 22:08 | 01:25 |
| 2026-07-31 | Fri | 03:53 | 05:51 | 13:08 | 18:15 | 20:24 | 20:31 | 22:06 | 01:26 |
| 2026-08-01 | Sat | 03:55 | 05:52 | 13:08 | 18:14 | 20:23 | 20:30 | 22:05 | 01:26 |
| 2026-08-02 | Sun | 03:56 | 05:53 | 13:08 | 18:14 | 20:22 | 20:29 | 22:03 | 01:27 |
| 2026-08-03 | Mon | 03:58 | 05:54 | 13:08 | 18:13 | 20:21 | 20:28 | 22:01 | 01:28 |
| 2026-08-04 | Tue | 04:00 | 05:55 | 13:08 | 18:12 | 20:19 | 20:26 | 22:00 | 01:29 |
| 2026-08-05 | Wed | 04:01 | 05:56 | 13:08 | 18:11 | 20:18 | 20:25 | 21:58 | 01:29 |
| 2026-08-06 | Thu | 04:03 | 05:57 | 13:08 | 18:11 | 20:17 | 20:24 | 21:56 | 01:30 |
| 2026-08-07 | Fri | 04:05 | 05:58 | 13:08 | 18:10 | 20:16 | 20:23 | 21:54 | 01:31 |
| 2026-08-08 | Sat | 04:06 | 05:59 | 13:07 | 18:09 | 20:14 | 20:21 | 21:52 | 01:31 |
| 2026-08-09 | Sun | 04:08 | 06:01 | 13:07 | 18:08 | 20:13 | 20:20 | 21:51 | 01:32 |
| 2026-08-10 | Mon | 04:10 | 06:02 | 13:07 | 18:07 | 20:12 | 20:19 | 21:49 | 01:33 |
| 2026-08-11 | Tue | 04:12 | 06:03 | 13:07 | 18:06 | 20:10 | 20:17 | 21:47 | 01:33 |
| 2026-08-12 | Wed | 04:13 | 06:04 | 13:07 | 18:05 | 20:09 | 20:16 | 21:45 | 01:34 |
| 2026-08-13 | Thu | 04:15 | 06:05 | 13:07 | 18:04 | 20:07 | 20:14 | 21:43 | 01:35 |
| 2026-08-14 | Fri | 04:17 | 06:06 | 13:06 | 18:03 | 20:06 | 20:13 | 21:41 | 01:35 |
| 2026-08-15 | Sat | 04:18 | 06:07 | 13:06 | 18:02 | 20:05 | 20:12 | 21:39 | 01:36 |
| 2026-08-16 | Sun | 04:20 | 06:08 | 13:06 | 18:01 | 20:03 | 20:10 | 21:37 | 01:37 |
| 2026-08-17 | Mon | 04:21 | 06:09 | 13:06 | 18:00 | 20:02 | 20:09 | 21:35 | 01:37 |
| 2026-08-18 | Tue | 04:23 | 06:10 | 13:06 | 17:59 | 20:00 | 20:07 | 21:34 | 01:38 |
| 2026-08-19 | Wed | 04:25 | 06:11 | 13:05 | 17:58 | 19:59 | 20:06 | 21:32 | 01:38 |
| 2026-08-20 | Thu | 04:26 | 06:12 | 13:05 | 17:57 | 19:57 | 20:04 | 21:30 | 01:39 |
| 2026-08-21 | Fri | 04:28 | 06:14 | 13:05 | 17:56 | 19:55 | 20:02 | 21:28 | 01:39 |
| 2026-08-22 | Sat | 04:29 | 06:15 | 13:05 | 17:55 | 19:54 | 20:01 | 21:26 | 01:40 |
| 2026-08-23 | Sun | 04:31 | 06:16 | 13:04 | 17:54 | 19:52 | 19:59 | 21:24 | 01:40 |
| 2026-08-24 | Mon | 04:32 | 06:17 | 13:04 | 17:53 | 19:51 | 19:58 | 21:22 | 01:41 |
| 2026-08-25 | Tue | 04:34 | 06:18 | 13:04 | 17:51 | 19:49 | 19:56 | 21:20 | 01:41 |
| 2026-08-26 | Wed | 04:36 | 06:19 | 13:04 | 17:50 | 19:47 | 19:54 | 21:18 | 01:42 |
| 2026-08-27 | Thu | 04:37 | 06:20 | 13:03 | 17:49 | 19:46 | 19:53 | 21:16 | 01:42 |
| 2026-08-28 | Fri | 04:39 | 06:21 | 13:03 | 17:48 | 19:44 | 19:51 | 21:14 | 01:43 |
| 2026-08-29 | Sat | 04:40 | 06:22 | 13:03 | 17:46 | 19:42 | 19:49 | 21:12 | 01:43 |
| 2026-08-30 | Sun | 04:42 | 06:23 | 13:02 | 17:45 | 19:41 | 19:48 | 21:10 | 01:44 |
| 2026-08-31 | Mon | 04:43 | 06:24 | 13:02 | 17:44 | 19:39 | 19:46 | 21:08 | 01:44 |
| 2026-09-01 | Tue | 04:44 | 06:25 | 13:02 | 17:43 | 19:37 | 19:44 | 21:06 | 01:44 |
| 2026-09-02 | Wed | 04:46 | 06:26 | 13:02 | 17:41 | 19:36 | 19:43 | 21:04 | 01:45 |
| 2026-09-03 | Thu | 04:47 | 06:28 | 13:01 | 17:40 | 19:34 | 19:41 | 21:02 | 01:45 |
| 2026-09-04 | Fri | 04:49 | 06:29 | 13:01 | 17:39 | 19:32 | 19:39 | 21:00 | 01:46 |
| 2026-09-05 | Sat | 04:50 | 06:30 | 13:01 | 17:37 | 19:30 | 19:37 | 20:58 | 01:46 |
| 2026-09-06 | Sun | 04:52 | 06:31 | 13:00 | 17:36 | 19:29 | 19:36 | 20:56 | 01:46 |
| 2026-09-07 | Mon | 04:53 | 06:32 | 13:00 | 17:34 | 19:27 | 19:34 | 20:54 | 01:47 |
| 2026-09-08 | Tue | 04:54 | 06:33 | 13:00 | 17:33 | 19:25 | 19:32 | 20:52 | 01:47 |
| 2026-09-09 | Wed | 04:56 | 06:34 | 12:59 | 17:32 | 19:23 | 19:30 | 20:50 | 01:47 |
| 2026-09-10 | Thu | 04:57 | 06:35 | 12:59 | 17:30 | 19:22 | 19:29 | 20:48 | 01:48 |
| 2026-09-11 | Fri | 04:58 | 06:36 | 12:58 | 17:29 | 19:20 | 19:27 | 20:46 | 01:48 |
| 2026-09-12 | Sat | 05:00 | 06:37 | 12:58 | 17:27 | 19:18 | 19:25 | 20:44 | 01:48 |
| 2026-09-13 | Sun | 05:01 | 06:38 | 12:58 | 17:26 | 19:16 | 19:23 | 20:42 | 01:48 |
| 2026-09-14 | Mon | 05:02 | 06:39 | 12:57 | 17:24 | 19:14 | 19:21 | 20:40 | 01:49 |
| 2026-09-15 | Tue | 05:04 | 06:41 | 12:57 | 17:23 | 19:13 | 19:20 | 20:38 | 01:49 |
| 2026-09-16 | Wed | 05:05 | 06:42 | 12:57 | 17:21 | 19:11 | 19:18 | 20:36 | 01:49 |
| 2026-09-17 | Thu | 05:06 | 06:43 | 12:56 | 17:20 | 19:09 | 19:16 | 20:34 | 01:50 |
| 2026-09-18 | Fri | 05:08 | 06:44 | 12:56 | 17:18 | 19:07 | 19:14 | 20:32 | 01:50 |
| 2026-09-19 | Sat | 05:09 | 06:45 | 12:56 | 17:17 | 19:05 | 19:12 | 20:30 | 01:50 |
| 2026-09-20 | Sun | 05:10 | 06:46 | 12:55 | 17:15 | 19:04 | 19:11 | 20:28 | 01:50 |
| 2026-09-21 | Mon | 05:11 | 06:47 | 12:55 | 17:14 | 19:02 | 19:09 | 20:26 | 01:51 |
| 2026-09-22 | Tue | 05:13 | 06:48 | 12:55 | 17:12 | 19:00 | 19:07 | 20:24 | 01:51 |
| 2026-09-23 | Wed | 05:14 | 06:49 | 12:54 | 17:11 | 18:58 | 19:05 | 20:22 | 01:51 |
| 2026-09-24 | Thu | 05:15 | 06:50 | 12:54 | 17:09 | 18:56 | 19:03 | 20:20 | 01:51 |
| 2026-09-25 | Fri | 05:16 | 06:51 | 12:54 | 17:08 | 18:55 | 19:02 | 20:18 | 01:52 |
| 2026-09-26 | Sat | 05:18 | 06:52 | 12:53 | 17:06 | 18:53 | 19:00 | 20:16 | 01:52 |
| **2026-09-27** | **Sun** | **05:19** | **06:54** | **12:53** | **17:05** | **18:51** | **18:58** | **20:15** | **01:52** |
| 2026-09-28 | Mon | 05:20 | 06:55 | 12:52 | 17:03 | 18:49 | 18:56 | 20:13 | 01:52 |
| 2026-09-29 | Tue | 05:21 | 06:56 | 12:52 | 17:02 | 18:47 | 18:54 | 20:11 | 01:52 |
| 2026-09-30 | Wed | 05:22 | 06:57 | 12:52 | 17:00 | 18:46 | 18:53 | 20:09 | 01:53 |
| 2026-10-01 | Thu | 05:24 | 06:58 | 12:51 | 16:59 | 18:44 | 18:51 | 20:07 | 01:53 |
| 2026-10-02 | Fri | 05:25 | 06:59 | 12:51 | 16:57 | 18:42 | 18:49 | 20:05 | 01:53 |
| 2026-10-03 | Sat | 05:26 | 07:00 | 12:51 | 16:55 | 18:40 | 18:47 | 20:04 | 01:53 |
| 2026-10-04 | Sun | 05:27 | 07:01 | 12:51 | 16:54 | 18:39 | 18:46 | 20:02 | 01:53 |
| 2026-10-05 | Mon | 05:28 | 07:03 | 12:50 | 16:52 | 18:37 | 18:44 | 20:00 | 01:54 |
| 2026-10-06 | Tue | 05:30 | 07:04 | 12:50 | 16:51 | 18:35 | 18:42 | 19:58 | 01:54 |
| 2026-10-07 | Wed | 05:31 | 07:05 | 12:50 | 16:49 | 18:33 | 18:40 | 19:56 | 01:54 |
| 2026-10-08 | Thu | 05:32 | 07:06 | 12:49 | 16:48 | 18:32 | 18:39 | 19:55 | 01:54 |
| 2026-10-09 | Fri | 05:33 | 07:07 | 12:49 | 16:46 | 18:30 | 18:37 | 19:53 | 01:54 |
| 2026-10-10 | Sat | 05:34 | 07:08 | 12:49 | 16:45 | 18:28 | 18:35 | 19:51 | 01:55 |
| 2026-10-11 | Sun | 05:35 | 07:09 | 12:49 | 16:43 | 18:27 | 18:34 | 19:50 | 01:55 |
| 2026-10-12 | Mon | 05:37 | 07:11 | 12:48 | 16:42 | 18:25 | 18:32 | 19:48 | 01:55 |
| 2026-10-13 | Tue | 05:38 | 07:12 | 12:48 | 16:40 | 18:23 | 18:30 | 19:46 | 01:55 |
| 2026-10-14 | Wed | 05:39 | 07:13 | 12:48 | 16:39 | 18:22 | 18:29 | 19:45 | 01:55 |
| 2026-10-15 | Thu | 05:40 | 07:14 | 12:48 | 16:37 | 18:20 | 18:27 | 19:43 | 01:56 |
| 2026-10-16 | Fri | 05:41 | 07:15 | 12:47 | 16:36 | 18:18 | 18:25 | 19:42 | 01:56 |
| 2026-10-17 | Sat | 05:42 | 07:17 | 12:47 | 16:34 | 18:17 | 18:24 | 19:40 | 01:56 |
| 2026-10-18 | Sun | 05:43 | 07:18 | 12:47 | 16:33 | 18:15 | 18:22 | 19:38 | 01:56 |
| 2026-10-19 | Mon | 05:45 | 07:19 | 12:47 | 16:31 | 18:14 | 18:21 | 19:37 | 01:57 |
| 2026-10-20 | Tue | 05:46 | 07:20 | 12:47 | 16:30 | 18:12 | 18:19 | 19:35 | 01:57 |
| 2026-10-21 | Wed | 05:47 | 07:21 | 12:46 | 16:28 | 18:10 | 18:17 | 19:34 | 01:57 |
| 2026-10-22 | Thu | 05:48 | 07:23 | 12:46 | 16:27 | 18:09 | 18:16 | 19:33 | 01:57 |
| 2026-10-23 | Fri | 05:49 | 07:24 | 12:46 | 16:26 | 18:07 | 18:14 | 19:31 | 01:58 |
| 2026-10-24 | Sat | 05:50 | 07:25 | 12:46 | 16:24 | 18:06 | 18:13 | 19:30 | 01:58 |
| 2026-10-25 | Sun | 05:51 | 07:26 | 12:46 | 16:23 | 18:04 | 18:11 | 19:28 | 01:58 |
| 2026-10-26 | Mon | 05:52 | 07:27 | 12:46 | 16:21 | 18:03 | 18:10 | 19:27 | 01:58 |
| 2026-10-27 | Tue | 05:54 | 07:29 | 12:46 | 16:20 | 18:01 | 18:08 | 19:26 | 01:59 |
| 2026-10-28 | Wed | 05:55 | 07:30 | 12:45 | 16:19 | 18:00 | 18:07 | 19:24 | 01:59 |
| 2026-10-29 | Thu | 05:56 | 07:31 | 12:45 | 16:17 | 17:59 | 18:06 | 19:23 | 01:59 |
| 2026-10-30 | Fri | 05:57 | 07:32 | 12:45 | 16:16 | 17:57 | 18:04 | 19:22 | 01:59 |
| 2026-10-31 | Sat | 05:58 | 07:34 | 12:45 | 16:15 | 17:56 | 18:03 | 19:21 | 02:00 |
| 2026-11-01 | Sun | 05:59 | 07:35 | 12:45 | 16:14 | 17:55 | 18:02 | 19:19 | 02:00 |
| 2026-11-02 | Mon | 06:00 | 07:36 | 12:45 | 16:12 | 17:53 | 18:00 | 19:18 | 02:00 |
| 2026-11-03 | Tue | 06:01 | 07:38 | 12:45 | 16:11 | 17:52 | 17:59 | 19:17 | 02:01 |
| 2026-11-04 | Wed | 06:03 | 07:39 | 12:45 | 16:10 | 17:50 | 17:57 | 19:16 | 02:01 |
| 2026-11-05 | Thu | 06:04 | 07:40 | 12:45 | 16:09 | 17:49 | 17:56 | 19:15 | 02:01 |
| 2026-11-06 | Fri | 06:05 | 07:41 | 12:45 | 16:08 | 17:48 | 17:55 | 19:14 | 02:02 |
| 2026-11-07 | Sat | 06:06 | 07:43 | 12:45 | 16:06 | 17:47 | 17:54 | 19:13 | 02:02 |
| 2026-11-08 | Sun | 06:07 | 07:44 | 12:45 | 16:05 | 17:46 | 17:53 | 19:12 | 02:02 |
| 2026-11-09 | Mon | 06:08 | 07:45 | 12:45 | 16:04 | 17:45 | 17:52 | 19:11 | 02:03 |
| 2026-11-10 | Tue | 06:09 | 07:46 | 12:46 | 16:03 | 17:44 | 17:51 | 19:10 | 02:03 |
| 2026-11-11 | Wed | 06:10 | 07:48 | 12:46 | 16:02 | 17:43 | 17:50 | 19:09 | 02:03 |
| 2026-11-12 | Thu | 06:11 | 07:49 | 12:46 | 16:01 | 17:42 | 17:49 | 19:08 | 02:04 |
| 2026-11-13 | Fri | 06:12 | 07:50 | 12:46 | 16:00 | 17:41 | 17:48 | 19:07 | 02:04 |
| 2026-11-14 | Sat | 06:14 | 07:51 | 12:46 | 15:59 | 17:40 | 17:47 | 19:06 | 02:05 |
| 2026-11-15 | Sun | 06:15 | 07:53 | 12:46 | 15:58 | 17:39 | 17:46 | 19:06 | 02:05 |
| 2026-11-16 | Mon | 06:16 | 07:54 | 12:46 | 15:57 | 17:38 | 17:45 | 19:05 | 02:05 |
| 2026-11-17 | Tue | 06:17 | 07:55 | 12:47 | 15:57 | 17:37 | 17:44 | 19:04 | 02:06 |
| 2026-11-18 | Wed | 06:18 | 07:57 | 12:47 | 15:56 | 17:36 | 17:43 | 19:04 | 02:06 |
| 2026-11-19 | Thu | 06:19 | 07:58 | 12:47 | 15:55 | 17:35 | 17:42 | 19:03 | 02:07 |
| 2026-11-20 | Fri | 06:20 | 07:59 | 12:47 | 15:54 | 17:34 | 17:41 | 19:02 | 02:07 |
| 2026-11-21 | Sat | 06:21 | 08:00 | 12:47 | 15:54 | 17:34 | 17:41 | 19:02 | 02:08 |
| 2026-11-22 | Sun | 06:22 | 08:01 | 12:48 | 15:53 | 17:33 | 17:40 | 19:01 | 02:08 |
| 2026-11-23 | Mon | 06:23 | 08:03 | 12:48 | 15:52 | 17:32 | 17:39 | 19:01 | 02:08 |
| 2026-11-24 | Tue | 06:24 | 08:04 | 12:48 | 15:52 | 17:32 | 17:39 | 19:00 | 02:09 |
| 2026-11-25 | Wed | 06:25 | 08:05 | 12:49 | 15:51 | 17:31 | 17:38 | 19:00 | 02:09 |
| 2026-11-26 | Thu | 06:26 | 08:06 | 12:49 | 15:50 | 17:30 | 17:37 | 18:59 | 02:10 |

### Other Kyrgyz cities, today (2026-09-27)

`measured` — same API, location ids from `/ru/api/v1/calendar/alllocations/`.

| City | id | Fajr | Sunrise | Dhuhr | Asr | Sunset | Maghrib | Isha |
|---|---|---|---|---|---|---|---|---|
| Бишкек | 1 | 05:19 | 06:54 | 12:53 | 17:05 | 18:51 | 18:58 | 20:15 |
| Ош | 2 | 05:29 | 07:00 | 13:00 | 17:14 | 18:58 | 19:05 | 20:19 |
| Каракол | 7 | 05:04 | 06:38 | 12:38 | 16:50 | 18:36 | 18:43 | 19:59 |
| Токмок | 22 | 05:16 | 06:51 | 12:50 | 17:02 | 18:48 | 18:55 | 20:12 |
| Нарын | 30 | 05:15 | 06:48 | 12:47 | 17:00 | 18:46 | 18:53 | 20:07 |
| Балыкчы | 6 | 05:13 | 06:47 | 12:46 | 16:59 | 18:45 | 18:52 | 20:08 |

DUMK publishes **115 locations** across 7 regions (Чоң шаарлар, Баткенская, Жалал-Абадская, Иссык-Кульская, Нарынская, Ошская, Таласская, Чуйская).

---

## 4. Do they state their method? — No

`measured` (negative). DUMK publishes **no statement of its calculation method, no sun angles, and no madhhab/Asr declaration** anywhere on its site.

Where I looked:
- `https://muftiyat.kg/ru/calendar/` — timetable only, no method note (`measured`, browser)
- `https://muftiyat.kg/kg/calendar/` — same, Kyrgyz locale (`measured`, browser)
- `https://muftiyat.kg/ru/calendar/api/` — API documentation; describes *endpoint shapes only*, no parameters for angles, no method (`measured`)
- `https://muftiyat.kg/ru/calendar/holidays/` and `/kg/calendar/holidays/` — no method note (`measured`)
- `https://muftiyat.kg/ru/` and `/kg/` homepage + full site menu (НОВОСТИ, МУФТИЯТ, СТАТЬИ, МЕДИА, ХАДЖ, ФЕТВЫ, МЕЧЕТИ, ХАЛАЛ) — no method page (`measured`)
- `https://muftiyat.kg/ru/muftiyat/info/` (Mufti biography / list of past Muftis) — fetched; contains **no** occurrence of "ханафит"/"Hanafi" (`measured`, regex over the full page text)
- `https://muftiyat.kg/sitemap.xml` — **4 272 URLs** enumerated and scanned for `about|method|calc|ugol|angle|kontakt|faq|api|asr|namaz|calendar` shapes. The only non-content pages are `/muftiyat/info/`, `/muftiyat/staff/`, `/muftiyat/kenesh/`, `/muftiyat/regionalstaff/`, `/muftiyat/education/`, `/calendar/`, `/calendar/holidays/`, `/calendar/{N}/orozo/`. **No method/parameters page exists** (`measured`)
- API probes for a settings/method resource: `/ru/api/v1/settings/`, `/ru/api/v1/method/`, `/ru/api/v1/holidays/`, `/ru/api/v1/calendar/holidays/`, `/ru/api/v1/about/`, `/ru/api/v1/contacts/`, `/ru/api/v1/mufti/` — **all 404** (`measured`)
- Site search for «ханафит», «ханафи», «мазхаб» — returned the region-selector chrome; no method page surfaced (`measured`, inconclusive for article text)

**Therefore, per the brief, the stated Fajr/Isha sun angles are `not confirmed`.** What follows is an *inference from their own published times*, not a quotation.

---

## 5. Implied parameters, measured from DUMK's own output

`inferred` — clearly labelled. This is **not** something DUMK states. It is derived by taking DUMK's published times and asking what solar geometry reproduces them.

### Method, and why it is trustworthy

A naive fit of a standard NOAA solar algorithm to DUMK's own sunrise/sunset **fails** (mean error 2.8 min, worst 5.8 min, with a systematic seasonal drift of +0.5 → +3.4 → −5.3 min across Sep–Nov). Reporting an angle from that model would have been unsound.

The fix: **calibrate the clock per day using DUMK's own data.** For each date I took DUMK's own `sunrise`/`sunset` pair and used their midpoint as solar noon. Because solar noon is the symmetry point of the day, this absorbs *all* longitude, timezone and equation-of-time discrepancies between my ephemeris and theirs, without assuming anything. Solar altitudes are then computed from (latitude, true declination, hours-from-their-own-midpoint), which is **longitude-independent**.

Residual validation (`measured`): DUMK's `dhuhr` sits 0, 0.5 or 1 minute from the `sunrise`/`sunset` midpoint on all 123 days — i.e. their sunrise and sunset are symmetric and astronomical, so the midpoint really is their solar noon. A 1-minute timing error corresponds to 0.177° of solar altitude, so minute-rounding alone puts a noise floor of ~0.09° on any angle.

Latitude assumed: **42.87° N** for Bishkek — the value in DUMK's own API documentation example, and confirmed as their working coordinate (§6).

### Results

`inferred`, from 123 consecutive days (declination spanning roughly +19° to −21.5°):

| Quantity | Mean | Min | Max | s.d. |
|---|---|---|---|---|
| Implied Fajr solar altitude | **−18.56°** | −18.85° | −18.18° | 0.166 |
| Implied Isha solar altitude | **−16.57°** | −16.86° | −16.17° | 0.168 |
| Implied Asr solar altitude | +17.56° | +13.42° | +21.71° | 2.587 |

Fajr and Isha are **stable to ~0.17° over four months and a 40° swing of declination**, which rules out any "fraction of the night" rule and is the signature of **fixed sun angles**. Asr varies strongly with season, which is the signature of a **shadow rule**.

Independent confirmation, from §6: probing DUMK's calculator at the **equator at both equinoxes** (where the noon-shadow term is ≈0 and the rules are maximally distinguishable) yields Fajr **−18.0°**, Isha **−16.0°**, exactly.

**Reading: Fajr ≈ 18° and Isha ≈ 16° below the horizon.** The Bishkek-derived values sit about 0.2–0.6° deeper than the round numbers, and there is a small residual declination dependence (~0.15° s.d.), so treat these as **18° and 16° ± ~0.6°, not as exact declared constants.**

---

## 6. DUMK's calculator is live, and it exposes its own parameters

`measured`. `https://muftiyat.kg/ru/api/v1/calendar/?lat=…&lng=…` computes on demand rather than serving stored rows:

- `lat=42.87&lng=74.58` → 2026-09-27 Isha **20:15**
- `lat=42.87&lng=74.60` → 2026-09-27 Isha **20:14**

A 0.02° longitude change moves Isha by a minute, so the endpoint is a genuine solar calculator. The stored Bishkek record (id 1) equals the live computation at **lat 42.87, lng 74.58** — confirming the coordinates DUMK uses for Bishkek.

This gave a clean way to strip out every unknown: query the authority's own engine at geometries where the candidate rules give very different answers.

`measured` — equator probes, where noon-shadow ≈ 0 (altitude back-computed against the response's own sunrise/sunset midpoint):

| Probe | Date | Noon-shadow | Fajr | Asr | Isha | Asr shadow ratio |
|---|---|---|---|---|---|---|
| lat 0, lng 0 | 2026-03-19 | 0.019 | −18.12° | 26.12° | −16.12° | 2.03 |
| lat 0, lng 0 | 2026-03-20 | 0.012 | −18.12° | 26.37° | −15.87° | 2.04 |
| lat 0, lng 0 | 2026-09-21 | 0.004 | −18.00° | 26.25° | −16.00° | 2.03 |
| lat 45 | 2026-09-21 | 1.009 | −18.83° | 17.62° | −16.65° | 3.15 |

At the equator the Asr altitude is **26.1–26.4°**, i.e. shadow ratio ≈ 2.0, and it stays there across a six-month gap between the March and September probes. Fajr and Isha are 18.0° and 16.0° at both equinoxes.

---

## 7. Asr — measured, and it is neither textbook Hanafi nor Shafi'i

**DUMK do not say which rule they use.** What they publish is a shadow rule, and its shape can be measured.

`measured` — implied shadow ratio (shadow length ÷ object height) minus the noon-shadow term, across 123 Bishkek days:

| Statistic | Value |
|---|---|
| Mean | **2.136** |
| Min / Max | 2.06 / 2.20 |
| s.d. | **0.039** |

That is a very tight, essentially constant offset. So DUMK's rule is:

> **`Asr` starts when the shadow length ≈ 2 × the object height, plus the noon shadow**
> `r = 2 + tan(|latitude − declination|)`

(`measured`, with the caveat that a ~0.14 excess over exactly 2 is present and unexplained; possibly a deliberate safety margin or an implementation artefact.)

**Why this rules out the standard rules:**

| Rule | Formula | Predicted Asr altitude, 2026-09-27, Bishkek | DUMK |
|---|---|---|---|
| Shafi'i | `r = 1` | 45.00° | — |
| Hanafi (textbook) | `r = 1 + tan(\|lat−δ\|)` | 26.38° | — |
| **DUMK, measured** | `r = 2 + tan(\|lat−δ\|)` | ≈ 18° | **17.5–18.1°** ✔ |

And at the equator, where the noon-shadow term vanishes, Hanafi and Shafi'i both predict 45° while DUMK's engine returns 26.2°. That single probe separates the hypotheses cleanly and does not depend on my Bishkek latitude assumption.

**What this means for the product:** DUMK's Asr is **roughly 45 minutes later** than a textbook Hanafi Asr at Bishkek latitudes in late September (17:05 vs roughly 16:20), and about 2.4 hours later than a Shafi'i Asr. Shipping a Hanafi-parameterised Asr would make the app disagree with the local mosque by that much. The base factor of 2 is close to the **Ismaili** shadow factor, but the noon shadow is also added, so it is not the standard Ismaili rule either — it appears to be a house convention.

I am **not** asserting that DUMK follows any particular madhhab on this point, because they do not say, and because the numbers do not match the two rules the brief asked about.

---

## 8. Constant offset — yes, a hard +7 minutes on Maghrib

`measured`, and this is the most robust finding in the report.

| Test | Result |
|---|---|
| Bishkek, 123 consecutive days (2026-07-27 → 2026-11-26) | `maghrib − sunset = 7` min on **123/123** days |
| Osh, Karakol, Tokmok, Naryn, Balykchy, 30 days each | `= 7` min on **30/30** days in each of 5 cities |
| Bishkek during Ramadan 1447 (2026-02-18 → 2026-03-20) | `= 7` min on **31/31** days |

**There is no other constant offset.** Fajr, Dhuhr, Asr and Isha are all pure solar-altitude events; `sunrise − fajr` varies from 94 to 100 minutes across the year. The +7 is applied only to Maghrib, and it holds across seasons, across cities, and across the Hijri month.

DUMK label the Maghrib column «Магриб / Ифтар*» and the Fajr column «Фаджр / Сухур*» in both the main timetable and the Ramadan calendar, so **their Iftar is this Maghrib value** (18:58 on 2026-09-27), *not* the astronomical sunset (18:51). Ramadan Suhoor is their Fajr value.

Other measured structural facts:
- **Dhuhr** = their day midpoint + 0–1 min on all 123 days (i.e. solar noon, plus rounding). No visible safety margin beyond rounding.
- **Tahajjud** is published (01:52 on 2026-09-27) but is absent from the HTML timetable; it appears only via the API.

---

## 9. Hijri calendar

**Do they publish one?** Only as two fixed holiday rows. `measured`, from `https://muftiyat.kg/ru/calendar/holidays/` and `https://muftiyat.kg/kg/calendar/holidays/` (retrieved 2026-09-27, both locales identical in content):

> «МУФТИЙАТ ТАРАБЫНАН БЕКИТИЛГЕН 2025-ЖЫЛГА КАРАТА ДИНИЙ МААНИЛҮҮ КҮНДӨР» — *religious days approved by the Muftiyat for the year 2025*

| Muslim calendar | | Gregorian | | Religious day |
|---|---|---|---|---|
| 1 Шаввал 1446 | | 30 Март (Sunday) | | Рамазан майрамы (Eid al-Fitr) |
| 10 Зул-хижжа 1446 | | 6 Июнь (Friday) | | Курман айт (Eid al-Adha) |

**The table is stale — it is still headed 2025 / 1446 in September 2026.** The main prayer timetable carries **Gregorian dates only, with no Hijri column at all**, and the per-location Ramadan calendars (`/ru/calendar/{N}/orozo/`, 115 of them, e.g. `https://muftiyat.kg/ru/calendar/1/orozo/` titled *«Календарь Орозо 2026 Бишкек»*) are also **Gregorian-only** — they run 2026-02-19 → 2026-03-20 with Suhoor/Iftar times but no Hijri dates.

**Which calendar?** They do not name one. `inferred`: the two anchors (1 Shawwal 1446 = 30 Mar 2025, 10 Dhul-Hijjah 1446 = 6 Jun 2025) are the **Umm al-Qura** dates. *I was not able to complete a direct cross-check of those two anchors against the Umm al-Qura converter* — the KACST date-converter input rejected every format I submitted, and the Hijri-calendar month pages 404 — so this identification is inference, not a verified match.

**Hijri date for 2026-09-27: `not confirmed` from DUMK.** DUMK publishes no Hijri date for that day on any page.

For completeness, and **explicitly not a DUMK value**: the official Umm al-Qura calendar (King Abdulaziz City for Science and Technology, KACST) gives

> **27 September 2026 = 16 Rabi'II 1448 AH**

`measured` at `https://www.ummulqura.org.sa/en/converter` (retrieved 2026-09-27), which displayed *«Today (Hijri) 16 Rabi'II 1448 AH / Today (Gregorian) September 27, 2026»*, corroborated by the site header and by the converter's Hijri→Gregorian fields (Day 16, Month Rabi'II, Year 1448). If the product ships a Hijri date for Kyrgyzstan, **Umm al-Qura is the defensible choice** — it is the calendar DUMK's own surviving anchors agree with — but it is an inference, and it should be labelled as such.

---

## 10. Citation or authority basis

**None named.** `measured` (negative). DUMK cite no calculation authority — no fiqh manual, no conference resolution, no astronomical standard, no reference to the Muslim World League or any other body's parameters, on the timetable, the API page, the holidays page, the homepage or the Mufti biography. The homepage carries only a hadith (*«Силер кайда гана болбогула, Алла (ар дайым) силер менен бирге» (Хадид, 4)*), which is devotional, not methodological.

Contact details published by DUMK (for a direct method query): `kg_muftiyat@mail.ru`, `+996312430206`, Bishkek, Жибек-Жолу 264/3, 720011. Religious call centre `+996550557775`; halal line `+996557001525`.

---

## 11. What I could not determine, and where I looked

| Item | Status | Where I looked |
|---|---|---|
| DUMK's **stated** Fajr angle | `not confirmed` | calendar pages (both locales, browser), API docs page, holidays pages, homepage + full menu, `/muftiyat/info/`, all 4 272 sitemap URLs, `?q=` site search, API probes for settings/method (404) |
| DUMK's **stated** Isha angle | `not confirmed` | same as above |
| DUMK's **stated** Asr / madhhab rule | `not confirmed` | same as above, incl. regex for «ханафит» over the Mufti bio |
| DUMK's **stated** sunrise/sunset depression angle | `not confirmed` | same as above; also not recoverable from the API, which exposes no such field |
| DUMK's **stated** Hijri calendar name | `not confirmed` | holidays pages, orozo calendars, homepage, sitemap |
| Direct Umm al-Qura cross-check of DUMK's 1446 anchors | not completed | KACST converter rejected all submitted date formats ("fill in the required information"); `/en/hijri-calendar/1446/10` and `/annual-reference/1446` both 404; the site is a JS SPA whose shell returns identical bytes for every path |
| Official DUMK Telegram channel | not confirmed | web search (returned Kazakh channels, not Kyrgyz); footer social icons on `muftiyat.kg` carry no accessible name, so their targets could not be read without clicking through |
| Official DUMK mobile app | not found | sitemap (4 272 URLs, no app store links), API page |
| DUMK-published PDF schedule | not found | sitemap, `orozo` pages (HTML tables only), API page |
| `.ics` or CSV feed | not found | sitemap, API page (JSON only), `robots.txt` (declares only `sitemap.xml`) |
| Whether the Kyrgyz state portal republishes the timetable | **no** | `https://religion.gov.kg/ru` (HTTP 200, 55 003 bytes) — National Agency for Religious Affairs; homepage carries news/commission material, **no** prayer timetable. A state-portal post about DUMK training exists (`https://religion.gov.kg/ru/post/427`) but is 2020 and unrelated to times |
| Municipal mosque sites in Bishkek/Osh/Tokmok/Karakol/Naryn publishing a DUMK-signed iqamah timetable | not investigated | out of scope after the DUMK API was found to be authoritative and self-consistent; the API covers 115 locations including all five of those cities |
| DUMK's actual source-code algorithm / library | not determined | no source, no parameters, no changelog; the engine is closed behind the API |

**Note on untrusted content:** the pages fetched contained no instruction-like text and no attempted prompt injection. Nothing was followed from page content.

**Sources that failed:** `archive.org` — not attempted, reported as DNS-blocked in the brief. `https://www.moia.gov.sa/` — connection failed ("Unable to connect"), status not returned. `https://muftiyat.kg/ru/calendar/` and `/kg/calendar/` via plain HTTP — `TypeError: The response redirected too many times`, reproduced with and without a browser User-Agent. No access control was bypassed; the calendar pages were read in an ordinary browser session, and the API was read over plain HTTPS as the site intends.

---

## Action required

**Kyrgyzstan can ship — but it must ship as a DUMK-replica, not as a madhhab-parameterised calculation.**

1. **Do not treat the site as blocked.** The redirect loop is real but confined to `/ru/calendar/` and `/kg/calendar/`, and is a browser/JS handshake, not an access control. For production, the correct integration is the **documented JSON API** — `https://muftiyat.kg/ru/api/v1/calendar/{locationCode}/?start=DD-MM-YYYY&end=DD-MM-YYYY` (2-month max per call) or the by-coordinate variant. It is unauthenticated, CORS-free from a browser context, returns 115 locations, and the HTML timetable and the API agree exactly. It also exposes `sunset` and `tahajjud`, which the HTML does not.

2. **The +7 minute Maghrib offset must be reproduced, or deliberately overridden with a stated reason.** It is 123/123 days, 5/5 other cities, 31/31 Ramadan days — a hard +7, not an approximation. Any generic prayer-time library will miss it and put Iftar 7 minutes early against the mosque. Note that DUMK's own Iftar is this Maghrib value, not the astronomical sunset.

3. **Do not ship textbook Hanafi or Shafi'i Asr.** DUMK's measured rule is shadow ratio `2 + noon-shadow` (`r − tan(|lat−δ|) = 2.136 ± 0.039` over 123 days; 2.03 at the equator). At Bishkek in late September that is ≈ 45 minutes later than Hanafi and ≈ 2.4 hours later than Shafi'i. This is the single largest disagreement risk in the whole project.

4. **Angles are inferred, not sourced.** Treat Fajr 18° and Isha 16° (± ~0.6°) as *recovered* parameters, not as declared ones, and keep the uncertainty visible in whatever ships. Do not present them in the product as "the DUMK method" without a note that DUMK publishes no method. If exactness matters, DUMK's API is the tiebreaker, not a chosen angle.

5. **Hijri: no DUMK value exists for any ordinary day.** Their Hijri table is a stale 2025 two-row artefact. If the product shows a Hijri date, use **Umm al-Qura** and label it as such — 2026-09-27 is **16 Rabi'II 1448 AH** per KACST, not a DUMK-published figure. Consider filing this as a correction with DUMK, since their holidays page is two years out of date.

6. **One open question worth an email.** DUMK name no authority and no parameters. Their published contact is `kg_muftiyat@mail.ru` / `+996312430206`. A single question — which Asr shadow rule and which Fajr/Isha angles does the Muftiyat's Council of Ulema approve? — would convert §5 and §7 from `inferred` to `reported` and remove the largest residual risk. Everything else is already measured well enough to ship.
