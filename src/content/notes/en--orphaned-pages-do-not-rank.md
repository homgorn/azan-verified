---
title: "A page per city does not rank, which is why the reference site has 2,053 orphans"
description: "azan.su publishes 2,153 city pages and 2,053 of them receive no internal link at all. The missing page count was never the problem."
locale: en
published: 2026-10-01
country: RU
---

azan.su carries 2,153 city pages. 2,053 of them — 95% — are orphans. The homepage
links to 101 cities, a city page footer links to 21, and the sitemap lists the rest.
Google reaches an orphan through the sitemap, which is discovery, and that is
different from a link.

The tempting conclusion is that the site needs fewer pages. The measurement says
otherwise.

## The inventory is not the lever

Two competitors publish more places and still do not win:

| site | places claimed | result for "время намаза в москве" |
|---|---|---|
| azan.su | 2,153 | absent from top 10 |
| azaneum.ru | 10,653 | absent from page 1 |
| vremya-namaza.su | 10,653 | absent from page 1 |

A contest for the most cities has already been lost, so adding places is not the way
in. The reference site also runs the same WordPress theme across six domains with an
identical city list, which is its own problem and not one this site inherits.

What did work, measured, was narrower: it gets the default calculation method and
madhhab right per city, which no competitor on the list does.

## Sitemap links do not carry weight

The obvious fix for orphans is to chain them through the sitemap: put every city in
every other city's sitemap. That does not work, because a crawler extracts only the
`<loc>` elements from a sitemap and does not follow links between them. A sitemap is a
discovery list. It is not a link graph.

If the measure is "zero orphaned pages", it is fixed by real `<a href>` elements in
the primary HTML.

## What actually goes on a city page

Roughly thirty outgoing links, and every one of them has a reason a reader would use:

- Breadcrumbs, four deep
- The nearest other places **by real distance**, eight to twelve, each labelled with
  the distance. Geographic proximity is the only list where a reader has an actual
  reason to click, so it carries meaning and cannot read as a link scheme.
- The language switcher, which is also the hreflang cluster, so it has to be links
- This month, next month
- The calculation method page

What is deliberately absent: a page for "cities with the same prayer times". Such a
page exists only to hold links, which is the definition of a doorway construction, and
several such lists on one city is the same thing at smaller scale.

## The other things that were broken

None of these are about page count either:

- `lastmod` frozen at 2023-01-09 on all three sitemap files
- `changefreq=monthly` and `priority=1` on every page, including a hamlet. Google
  documents both as ignored, so this only destroys any signal.
- `Disallow: /*?` in robots.txt, a consequence of modelling query parameters as
  indexable pages
- no Open Graph, no Twitter Card, no JSON-LD, no RSS, no hreflang despite four
  sibling locales in the footer
- WordPress REST API open at `/wp-json/wp/v2/users`, returning user id 1 named
  Administrator
- an ad block declared `type="topAd"` in the `<head>`, so advertising loads before
  the content

## The number this site publishes instead

The honest inventory is places that either hold at least five thousand people or are
the seat of an administrative division. Population is a poor gate on its own: it is
present on only 1.3 to 2.3% of populated places in these five countries, because
GeoNames carries a figure where someone submitted one. But it is present on every
administrative seat: 21 of 21 in Kazakhstan, 81 of 81 in Russia, 13 of 14 in
Uzbekistan.

So the gate is "big enough, or a seat", and every published place passes in one
sentence. That yields 1,642 places, which is fewer than the reference site's 2,153,
and the difference is the difference between settlements and villages named after a
field.

The count is not the achievement. The link graph and the accuracy figures are.