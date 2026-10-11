# Market Reality

What the Central Asian market actually rewards, measured 2026-09-27. Two of this
project's hypotheses died here, and one of its load-bearing numbers was wrong.

---

## The headline

**The features this project called uncontested are absent because they are
unwanted, not because they are unclaimed. The market has already run the
experiment.**

The decisive measurement is a single app:

> `com.bogazsoft.prayertimekz` — "Время намаза & Кибла" — **1,000,000+ downloads,
> 4.6★, 8,980 reviews.**

Its complete shipped feature set: adhan audio, per-prayer notification control,
Hijri dates and moon phases, qibla, five widget variants, religious
announcements, an editorial Q&A, madhhab choice, ten languages.

It has **no iqamah, no Jumuah, no prayer logging, no Arabic.**

The app a million people in Kazakhstan installed does not contain the feature
this project nominated as the cornerstone of its positioning. Absence of
competition is not evidence of demand, and treating it as such is the mistake
this file exists to correct.

---

## Three claims that were refuted

### 1. iqamah demand: not confirmed, and probably negative

Zero evidence of iqamah demand was found in any venue. Meanwhile the one
million-download app omits it. The Kazakh authority's API does carry `imsak`,
the end of suhoor, which is functionally an iqamah, and **nobody displays it**,
including the authority's own website. The API is richer than the site that
serves it.

That is a real unclaimed asset, but "unclaimed" is not "wanted". Status:
**not confirmed**. Do not build the product around it.

### 2. The multi-marker site is a wrong import, not a template

This project noted a competitor publishing nine time markers and considered
copying the shape. Two corrections:

- It publishes **thirteen**, not nine. The earlier list of nine contained ten
  items.
- It **splits Asr** into `Асри Әууал` and `Екінді`, which is the an-Nsabiyy
  convention, not Hanafi. It is a Turkish broadcast import that is wrong for its
  own market.

**Do not copy it.** This is the second time in this project that a competitor's
visible output turned out to be either mislabelled or simply wrong, and both
times it would have been expensive to imitate.

### 3. The authority's Arabic route is not Arabic

`muftyat.kz` `/ar/` returns 200 and serves **Cyrillic Kazakh** with
`html lang="kk"`. The Arabic prayer table is stubbed and has been for years. The
switcher even advertises `قاز`.

Tajik *news* does publish in Arabic, an Avesta.tj Arabic edition launched
2025-11-27, but that is media, not prayer times. Nobody in the market serves
Arabic-script prayer times, and the one route that appears to is empty.

---

## What the 1M-download app proves people do want

Evidenced, from that app's roughly twenty store bullets plus two more regional
apps:

- **Adhan audio, with per-prayer notification control.** Three bullets of the
  twenty. A 500,000-download Uzbek app sells muazzin-voice notifications. A
  Kazakh user asked publicly for a 5-to-10-minute lead time and 29 people
  upvoted it.
- **A correct table.** Uncontroversially.
- **A content layer** alongside the table: Hijri, moon phases, religious
  announcements, an editorial Q&A.

Never evidenced anywhere: self-reported prayer logs, mosque iqamah, Arabic script.

---

## Two things that cut against the plan

**Offline is not the constraint it was assumed to be.** Internet penetration is
**92.9% in Kazakhstan** and **89.0% in Uzbekistan**. Only Tajikistan at **56.8%**
is constrained, and its prayer apps are currently returning 404. The offline
premise fails for both main markets.

**The counter-case is not "users want a bare table".** Sajda (**5M+ users**) and
namozvaqti.uz (**500K+**, 4.7★, 14,300 reviews) are both content bundles. The
winning shape is **a correct table plus content, ad-free, small, and
battery-gentle.** Simplicity means no clutter, not no content.

**Prayer tracking is weakly evidenced and commercially tiny.** A Kazakh qaza
tracker has 5,000+ downloads and 178 reviews against 1,000,000+ and 8,980 for a
plain table. Worth building as a retention feature. Not a business.

---

## The commercial fact worth acting on

**The two ad-free regional apps hold the two highest ratings in the market, and
the documented category failure is an ad playing audio in a mosque.**

azan.su currently runs four RTB blocks per city page with one of them in
`<head>`. It sits on the wrong side of the one dividing line this market has
actually priced. That is a cheaper and more defensible position than any
feature in this file, and it is free.

---

## The azan.su trust bug, measured

Verified byte-exactly on 2026-09-27:

```
Asr, no param          : 15:26
Asr, ?madhhab=hanafi   : 15:26
Asr, ?madhhab=shafii   : 15:26

hanafi body === shafii body : true
body lengths                 : 34636 / 34636

sub-title claims hanafi     : true
FAQ claims hanafi           : true
```

- The madhhab selector is **inert**. The two request bodies are byte-identical,
  so the user cannot change the madhhab at all.
- The page claims Hanafi in the sub-title **and** in the FAQ, and prints 15:26.
  The verified engine puts Shafi at 15:27 and Hanafi at 16:15 for Moscow on that
  date. So the printed value is **Shafi** under a **Hanafi** claim, a 49-minute
  error at that date.
- Google has absorbed it. The AI Overview for a Hanafi-framed query now tells
  users that azan.su "автоматически рассчитывают время по ханафитскому мазхабу."
- `robots.txt` blocks `/*?*`, so the parameterised variant is never crawled
  anyway.

A setting that looks live, does nothing, and reports the wrong value is worse
than no setting. It converts a user who knows the difference into a user who
trusts the page.

**For this project the consequence is narrow and useful: get madhhab right, make
the control actually work, and label the rule in the visible text.** That is the
whole differentiator, and it costs nothing.

---

## Search demand: not confirmed

Google returned HTTP 200 with a JavaScript-only shell and **zero** extractable
result links across six queries. No Trends index, no Wordstat, no third-party
tool was available. **No volume figure was estimated.**

What was observed, as observation and not measurement: on a rendered SERP for a
migrant-framed query, **5 of 6 organic results were azan.su or sites sharing its
theme**. If that niche were open, the project's own network would already own
it.

---

## Uncovered venues

**Telegram is inaccessible** without an account and is a primary venue in this
region. That is a genuine hole, not a source of comfort.

**DuckDuckGo's endpoint returns zero results for `site:reddit.com` queries**, so
Reddit and YouTube are uncovered. An endpoint limitation, not evidence of
absence.

**Notification permission rates are not confirmed.** No regional source was
reachable and none was estimated.

---

## What this changes

| Was planned | Now |
|---|---|
| iqamah as the positioning cornerstone | Dropped. `not confirmed` |
| Adhan notifications | Confirmed, promoted. The main product bet |
| Prayer tracking | Retained, small. Retention not business |
| Offline-first for resilience | Deprioritised. 92.9% and 89.0% penetration |
| Arabic script as free differentiation | Kept as a cheap option, no demand evidenced |
| Month and year archives | Infrastructure, not differentiation |
| A correct, labelled, working method selector | **The differentiator** |
| Ad-free as a price point | **The commercial position** |
