# NamazVerified

**Prayer times you can check.** For 1,642 places across Russia, Uzbekistan, Kazakhstan, Kyrgyzstan and Tajikistan, in 5 languages: `ru`, `en`, `tg`, `uz`, `ar`. Every time is computed by a published solar model and then compared against the timetable the authority itself publishes; where no authority has published a value for a place, the page says so instead of smoothing it over.

**Keywords:** prayer times, namaz time, namoz vaqti, время намаза, أوقات الصلاة, azan, mosque timetable, verified prayer times, Fajr Sunrise Dhuhr Asr Maghrib Isha, Islamic prayer time calculator, calculation method, authority timetable, accuracy, high latitudes, Russia, Uzbekistan, Kazakhstan, Kyrgyzstan, Tajikistan, Central Asia.

---

## What this is

A **static** Astro site that ships only what it can defend. Not a prayer app; not a mosque; not a religious authority. A verifiable reference layer over official data.

**The core claim, precisely:**

- Every prayer time is computed by a **published solar model**, then compared against the timetable the responsible authority **itself publishes**.
- **Where no authority has published a value, the page says so.** Not estimated, not averaged, not smoothed.
- **Accuracy is stated per country, never as a single cross-country figure.** One country has a full year at ten places; another has one day at one place. That difference is on the page, not in a footnote.
- **The calculation parameters are published** on method pages, with a `methodNotPublished` marker where they were solved against the authority's own published output rather than stated by it.
- Per-place verification is shown: `N km from a checked place`, `N days compared`, and `latin-fallback` where an Arabic toponym is not available.

## SEO + AEO / GEO / LLM optimisation

Everything here is **verifiable in the build output**; nothing is asserted without a check.

### Per-page SEO

- **Self-referencing canonical** + full **hreflang** matrix (5 locales + `x-default`).
- **`og:` + `twitter:`** cards, 1200×630 generated card, `og:locale`.
- **`@context`/`@type` JSON-LD**: `Dataset`, `Article`, `FAQPage` (where real Q&A), `BreadcrumbList`, `WebSite`, `Organization`, `SiteNavigationElement`, `Place`, `City`, `AdministrativeArea`, `Country`, `ImageObject`, `RSS`, plus `sameAs`. Per-city `Dataset` + `CSV`/`XML` downloads.
- **Answer-first**: the single factual answer is in the first ~150–300 characters under `<h1>`.
- **Information density**: exact numbers, km, UTC offset, method, madhhab, evidence; `<table>`, `<dl>`, `<ol>`, tabular-nums.
- **Trust citations**: links to authority timetables and published calculation methods.
- **Entity disambiguation**: stable `@id`, consistent NAP-style names, `sameAs`, no contradictions; `latin-fallback` marked.
- **RAG chunking**: content in 200–500-token-safe chunks; stable facts; no reliance on JS.
- Semantic HTML, landmarks, `aria-label`, `dir=rtl`, `lang`, `lang`-per-locale, `tabindex`+`role` on scroll regions.
- **PWA**, offline page that deliberately prints no prayer times, `robots.txt`, sitemap index, `llms.txt`, `_headers`, `_redirects`.
- Per-month + per-city **immutable** pages, per-locale **notes/blog** with `hreflang`, `dc:language`, `translation notice`, RSS.

### The verification gates (this is the difference)

`npm run verify` reads the built output and checks, among other things:

- **contrast in both colour schemes** (WCAG, `--fg`/`--bg`, `--muted`/`--bg`, 4.5:1);
- **no English inside a translated page's answer or caption** (`EN` proper nouns exempt);
- canonical + hreflang + `x-default`, no orphans, no broken links, no mojibake;
- **notes numeric fidelity**: `verify:notes` proves a translation changed no number;
- `Dataset`, `inLanguage`, translation notice, `latin-fallback`;
- **deploy budget**: 17,154 of 20,000 files; **build time** ceiling.

`npm run check:templates` + `npm run check:types` + `npm run verify:notes` run inside the build chain.

---

## Quick start

Requires **Node ≥ 22**. Source datasets in `data/` are **not** in git; see `data/README.md`. Site works offline after first load.

```bash
npm ci
npm run data          # rebuild site/data from data/
npm run build         # data → notes:sync → verify:notes → check:templates → check:types → build:site → verify
node tools/site/serve-dist.mjs dist 8918   # preview http://127.0.0.1:8918/
```

**One command:** `npm run build`. **Deploy:** `npm run deploy` (Cloudflare Pages; set `SITE_ORIGIN` to your URL). **17,121 pages.**

## Structure

```
src/pages/[locale]/...   5-locale routing
src/lib/strings.mjs      every sentence + claim, 203 keys, 100% in ru/tg/uz/ar
src/lib/i18n.mjs         short labels + month/weekday names
src/content/notes/       4 notes × 5 locales, numeric-checked
src/styles/global.css    contrast-safe tokens + structure + blocks (see DESIGN.md)
tools/site/              build + verification (read tools/site/README.md)
tools/db/                entity graph, triples, predicates
tools/one-offs/          spent ammunition; NOT to be run
wiki/                    design rationale + research; wiki/INDEX.md generated
data/                    raw inputs, NOT in git; data/README.md
site/data/               generated, committed
dist/                    build output, ignored
```

## Docs

- **`AGENTS.md`** — read first. Commands, timings, Windows/PowerShell traps, 3 rules, what must not change.
- **`DESIGN.md`** — token-driven structure, blocks, WCAG 2.2 AA, what is not taken.
- **`wiki/`** — 17 documents; `wiki/11-backlog.md`, `wiki/12-localisation.md`, `wiki/13`, `wiki/14`, `wiki/INDEX.md`.
- **`decisions.tsv`** — decision record incl. retractions.
- **`RESEARCH.md`**.

## Honest state

- Build passes; `npm run verify` passed previously (0 failures, 0 warnings, 17,122 pages).
- 203 strings, 100% translated in `ru`, `tg`, `uz`, `ar`.
- `AGENTS.md` records what is **not** verified. Remaining known gaps (backlog): no golden-vector test of the calculation core yet; Arabic toponyms fall back to Latin for KZ/KG/UZ/TJ; build-time ceiling vs Cloudflare 20-min; `data` label key.
- **Nothing here asserts more than it can prove.** Where a claim cannot be verified, the site says so.

---

# NamazVerified — на русском

**Время намаза, которое можно проверить.** Для 1 642 мест в России, Узбекистане, Казахстане, Кыргызстане и Таджикистане, на 5 языках: `ru`, `en`, `tg`, `uz`, `ar`. Каждое время рассчитывается по опубликованной солнечной модели и сверяется с расписанием, которое сам публикует орган власти; где орган не опубликовал значение для места, страница говорит об этом, а не сглаживает.

**Ключи:** время намаза, намаз, намоз вақти, namoz vaqti, азан, расписание мечети, проверенное время намаза, Фаджр Восход Зухр Аср Магриб Иша, метод расчёта, опубликованное расписание, точность, высокие широты, Россия, Узбекистан, Казахстан, Кыргызстан, Таджикистан, Центральная Азия.

## Главное отличие

- Время считается по опубликованной модели **и** сверяется с расписанием самого органа власти.
- **Где орган не опубликовал — так и написано.** Не оценка, не усреднение, не сглаживание.
- **Точность по странам, не одним числом.** В одной стране год опубликованных времён в 10 местах, в другой один день в одном месте — это на странице.
- Параметры расчёта опубликованы на страницах методов; если углы **подобраны** по опубликованным данным органа, а не заявлены им — помечено `methodNotPublished`.
- Проверка по месту: `N км от проверенного места`, `сверено N дней`, `latin-fallback` где нет арабского топонима.

## SEO + AEO / GEO / оптимизация под нейросети

- **Self-referencing canonical** + полная матрица **hreflang** (5 локалей + `x-default`).
- **`og:` + `twitter:`**, карточка 1200×630, `og:locale`.
- **JSON-LD**: `Dataset`, `Article`, `FAQPage`, `BreadcrumbList`, `WebSite`, `Organization`, `SiteNavigationElement`, `Place`, `City`, `AdministrativeArea`, `Country`, `ImageObject`, `RSS`, `sameAs`. На каждый город `Dataset` + выгрузка CSV/XML.
- **Answer-first**: фактологический ответ в первых ~150–300 символах под `<h1>`.
- **Плотность фактов**: точные числа, км, UTC+, метод, мазхаб, доказательства; `<table>`, `<dl>`, `<ol>`, tabular-nums.
- **Trust citations**: ссылки на расписания органов власти и опубликованные методы расчёта.
- **Дезамбигуация сущностей**: стабильный `@id`, единые имена, `sameAs`, без противоречий; `latin-fallback`.
- **RAG-чанки** 200–500 токенов; стабильные факты; **ничего не требует JS**.
- Семантический HTML, лендмарки, `aria-label`, `dir=rtl`, `lang`, прокручиваемые области с `tabindex`+`role`.
- **PWA**, офлайн-страница без времён намаза, `robots.txt`, sitemap, **`llms.txt`**, `_headers`, `_redirects`.
- Неизменяемые страницы **по месяцу + городу**, переведённые заметки с `hreflang`, `dc:language`, пометкой о переводе, RSS.

### Гейты проверки (в этом и отличие)

`npm run verify` читает собранный вывод и проверяет, в частности:

- **контраст в обеих схемах** (WCAG, 4.5:1);
- **нет английского в ответе/подписи переведённой страницы** (имена собственные исключены);
- canonical + hreflang + `x-default`, нет сирот, битых ссылок, mojibake;
- **числовая точность переводов** (`verify:notes`);
- `Dataset`, `inLanguage`, пометка о переводе, `latin-fallback`;
- **бюджет деплоя**: 17 154 из 20 000 файлов; **потолок времени сборки**.

`npm run check:templates` + `npm run check:types` + `npm run verify:notes` внутри цепочки сборки.

## Быстрый старт

Node ≥ 22. Сырые датасеты в `data/` **не в git**; см. `data/README.md`. Сайт работает офлайн после первой загрузки.

```bash
npm ci
npm run data
npm run build         # data → notes:sync → verify:notes → check:templates → check:types → build:site → verify
node tools/site/serve-dist.mjs dist 8918
```

**Одна команда:** `npm run build`. **Деплой:** `npm run deploy` (Cloudflare Pages; задай `SITE_ORIGIN` на свой URL). **17 121 страница.**

## Документация

- **`AGENTS.md`** — читать первым.
- **`DESIGN.md`** — токены, блоки, WCAG 2.2 AA, что не взято.
- **`wiki/`** — 17 документов; `wiki/INDEX.md` генерируется.
- **`decisions.tsv`** — запись решений с отзывами.
- **`tools/one-offs/`** — потраченные скрипты; **не запускать.**

## Честное состояние

- Сборка проходит; `npm run verify` проходил (0 ошибок, 17 122 страницы).
- 203 строки, 100% на `ru`, `tg`, `uz`, `ar`.
- **Что НЕ проверено** — в `AGENTS.md`. Остаток: нет голден-векторного теста расчётного ядра; арабские топонимы KZ/KG/UZ/TJ — латиница `latin-fallback`; потолок времени сборки vs Cloudflare 20 мин; ключ `data`.
- **Ничего не заявляется сильнее, чем можно доказать.**

## Имя

**`NamazVerified`** — коротко, без дефисов, латиницей, работает во всех 5 локалях. Ключи: `namaz`, `namaz verified`, `verified prayer times`, `время намаза`, `namoz vaqti`, `azan`, `namaz`, `أوقات الصلاة`, `Central Asia`, `Russia`, `Uzbekistan`, `Kazakhstan`, `Kyrgyzstan`, `Tajikistan`. `SITE_NAME` в `site.config.mjs`. `SITE_ORIGIN` задаётся под твой Cloudflare URL.