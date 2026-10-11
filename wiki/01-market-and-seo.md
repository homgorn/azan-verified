# azan.su — Why It Does Not Rank

Audit of the reference site, done 2026-09-27 with live Google SERPs, direct
requests, and header inspection. Everything marked measured was observed, not
inferred.

---

## Headline

azan.su has 2,153 city pages and does not rank for the head term, or for its own
Moscow page. It ranks for ultra-long-tail villages, where nobody competes.

| Query | azan.su position | Who is on page 1 |
|---|---|---|
| `время намаза` | **absent from page 1** | 5namaz.com, azaneum.ru, vk, azan.today, voshod-solnca.ru, raspisanienamaza.ru, islam.global, ummah.su, vremyanamaz.ru |
| `время намаза в москве` | `/moskva/` **absent from top 10** | 5namaz.com, namazonline.ru, mecca.su, vremya-namaz.ru, vk |
| `site:azan.su` | only small settlements | Khlevnoye, Detchino, Pestretsy, Kataysk, Podstyopki, Bereznik |

The paradox: for `время намаза в москве` the page that ranks from azan.su is
`/babushkin/`, a Moscow **district**, while `/moskva/` itself does not appear.
District pages are low-competition long tail. City pages fight 20+ competitors
and lose.

**Inventory is not the lever.** azaneum.ru and vremya-namaza.su both claim
10,653 places against azan.su's 2,153, and outrank it anyway. The contest for
"most cities" is already lost.

---

## Crawl and indexation

| Finding | Measurement |
|---|---|
| **2,053 of 2,153 pages (95%) are orphaned** | Homepage links 101 cities; city-page footer links 21; sitemap holds 2,153 |
| Sitemap `lastmod` frozen at 2023-01-09 | All three sitemap files |
| All URLs `changefreq=monthly`, `priority=1` | No differentiation between Moscow and a hamlet |
| Search form blocked from indexing | `robots.txt` has `Disallow: /*?` and `Disallow: /*?*` |

The orphan figure is the single most actionable technical defect. 95% of the
inventory receives no internal link and no PageRank; Google reaches it only
through the sitemap.

---

## Social, international and structured data

All of the following are absent from every page, verified in the `<head>` of both
`/` and `/moskva/`:

- **Open Graph and Twitter Card.** None. The page ships VK, Facebook, Twitter,
  Telegram and WhatsApp share buttons, so every share produces an empty preview.
- **`hreflang`.** None, despite four sibling locales in the footer.
- **JSON-LD.** None. Only microdata, partly malformed: `itemtype="schema.org/Table"`
  with `itemprop="about"`, `itemprop="address"` as plain text rather than
  `PostalAddress`, no `openingHoursSpecification` on mosques.
- **`<link rel="sitemap">`, RSS, `ICBM`/`geo.position`/`og:lat`.** None.

---

## Performance and infrastructure

| Finding | Measurement |
|---|---|
| TTFB | **0.80 s** on `/moskva/`, on a warm PHP path with no page cache |
| Cache-Control | `max-age=600` on everything including HTML |
| Brotli | absent, gzip present. `Vary: Accept-Encoding` sent twice |
| HSTS | absent |
| Ad blocks | four RTB blocks per city page, one of them `type: "topAd"` in `<head>`, so ads load before content |
| Metrika | **two counters on one page**: `112843573` with webvisor, and `94824846` |
| Stylesheet | `style.css?ver=1`, a constant version, so browsers and CDNs pin the CSS indefinitely |
| Stack | jQuery + jQuery UI + Leaflet to render a clock and an autocomplete |

The constant `?ver=1` is a latent bug, not an optimisation: any future theme
change will not reach returning users.

---

## Security and trust

- **WordPress REST API is open.** `https://azan.su/wp-json/wp/v2/users` returns
  user id 1, name `Administrator`, and an author archive link. That is username
  enumeration for brute forcing plus an indexable empty page.
- `X-Powered-By: PHP/8.2.33` and `X-Pingback` both leak.
- **No privacy policy, no contacts, no "about".** This matters more than usual
  here because it runs Yandex RTB and Metrika with webvisor and clickmap. It is
  both a legal exposure and an ad-account risk.

Redirects are correct: `http` to `https` and `www` to non-`www`, one hop each.
404s correctly return 404. Those two things are right.

---

## The sibling network

Six domains serve the same WordPress theme, `wp-content/themes/namaz`, with the
same city list in the same order and the same calculation-method dropdown order:

`azan.su` · `vremya-namaza.su` · `vremya-namazov.online` · `azaneum.ru` ·
`moynamaz.ru` · `namaz.pro`

Identical content on six domains means Google picks one and suppresses the rest,
which plausibly explains why none of them wins a city query consistently. The
user has since declared network ownership irrelevant and directed effort at the
product instead, so consolidation is **not** in scope. Recorded here because it
explains the baseline.

---

## What azan.su does that is worth keeping

It gets the **default method and madhhab right per city**, which no competitor
does. Captured from the live pages:

| City | Default method | Default madhhab |
|---|---|---|
| Kazan | `tatarstan` | Hanafi |
| Makhachkala | `rf` | **Shafi** |
| Grozny | `rf` | **Shafi** |
| 13 others | `rf` | Hanafi |

It also has a working service worker and manifest, and a per-city mosque block
with addresses, phone numbers and coordinates. The mosque data is real and is
the foundation of the iqamah differentiator proposed elsewhere.

The service worker is **half built**: it registers and has a cache manifest, but
contains no push handler, so the adhan notification that would justify the
whole PWA is absent. It also has a real bug: when offline, `requestBackend` is
called without `event.respondWith` and without a `return`, so the response is
dropped and the user sees a network error instead of the cached page.
