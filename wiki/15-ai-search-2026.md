# AI search 2026: what actually changed, and what a factual reference site should do

Prepared 2026-10-05. Labels: `[official]` vendor documentation; `[study]` third-party measurement
with disclosed method; `[vendor]` a company selling AI-visibility tooling, treat as interested;
`[press]` reporting on a private programme. Documentation pages carry no date unless stated.

---

## 1. What changed in 2026

**1.1 Google published the first official optimisation guide for generative AI features, and it is
mostly a list of things not to do.** *Optimizing your website for generative AI features on Google
Search*, announced 2026-05-15 (`[official]`
https://developers.google.com/search/blog/2026/05/a-new-resource-for-optimizing), doc last updated
2026-07-10 (https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).
It states that "optimizing for generative AI search is optimizing for the search experience, and thus
still SEO"; there is no requirement to "chunk" content; "You don't need to create new machine readable
files, AI text files, or markup"; there is "no special schema.org markup you need to add"; llms.txt
and similar files are ignored ("neither harm nor help"); seeking inauthentic mentions is useless. A
spam-policy clarification in the same period extends **scaled content abuse** to generative AI
responses (`[official]`, reported at
https://www.searchenginejournal.com/googles-new-ai-search-guide-calls-aeo-and-geo-still-seo/575026).
This corroborates your existing conclusion that schema markup is not an AI-citation lever — and it
comes from the vendor, not an SEO blog.

**1.2 A new eligibility gate appeared, and first-party measurement arrived.**
The guide adds a condition absent from the 2025 `ai-features` page: "a site must be **included in
Search generative AI features in Search Console** to be eligible for display in generative AI features
on Google Search" (`[official]`, same URL). Correspondingly, Search Console **Generative AI performance
reports** launched 2026-06-03 (`[official]`
https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports) and reached "all websites
worldwide" by 2026-08-31 (`[official]` https://support.google.com/webmasters/answer/16984139). It
reports impressions, pages, countries, devices — **not** clicks, CTR or queries. Bing: AI Performance
in Bing Webmaster Tools, public preview 2026-02-10 (`[official]`
https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview),
expanded 2026-06-16 with Intents, Topics, **Citation Share** and Compare (`[official]`
https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c) — Copilot, Bing AI summaries and select
partner experiences only, not ChatGPT or Perplexity.

**1.3 The ranking→citation coupling broke. This is the most consequential 2026 change, and it
contradicts the 2025 orthodoxy you were working from.**
Ahrefs, 2026-03-02: 863,000 keyword SERPs, 4M AI Overview URLs. **38%** of AIO-cited pages also rank in
the top 10 for the same query, against **76%** in their own July 2025 study; 31.2% rank 11–100, 31.0%
beyond 100, and 18% of non-ranking citations are YouTube (`[vendor]`, method partly disclosed,
https://ahrefs.com/blog/ai-overview-citations-top-10). Their methodology changed between the two runs
and they say so. A different vendor reports 93.67% top-10 overlap (`[vendor]`
https://www.5wpr.com/research/state-of-ai-citations-2026) — the field does not agree, and the
higher number is the one with less disclosed method.
Independently, a WashU study (55,393 searches on trending topics, 2026-03-13→2026-04-21, 61,212
citations) found AIO-cited domains scored **higher on average credibility than the organic first page
for the same query**, and that AIOs relied **less** on user-generated content (`[study]`, university
press summary of a paper forthcoming at ACM IMC, October 2026,
https://source.washu.edu/2026/09/washu-research-finds-gaps-in-google-ai-overview-citations-claims).
Read together: rank overlap fell, source-quality weighting rose — favourable for a site whose asset is
being defensible rather than ranking, but it is one study and I could not obtain the paper.

**1.4 The crawler layer is being re-plumbed underneath you, and it can bite.**
Cloudflare's second Content Independence Day, 2026-07-01 (`[official]`
https://blog.cloudflare.com/content-independence-day-ai-options): bot classification split into
**Search / Agent / Training**, a new `use=immediate|reference|full` field extending Content Signals in
robots.txt, and BotBase. Two changes dated **2026-09-15**: for newly-onboarded domains, Training and
Agent are blocked by default on pages that display ads (Search stays allowed); and **multi-purpose
crawlers are evaluated by all of their behaviours**, so "multi-purpose crawlers such as Googlebot,
Applebot, and BingBot will be blocked by customers who have selected to block Training." Your deploy
target is Cloudflare Pages — read that clause before touching any AI-crawler setting. Changelog:
https://developers.cloudflare.com/ai-crawl-control/changelog.

**1.5 OpenAI's publisher surface is thin, and its crawler table grew.** The publisher FAQ (`[official]`
https://help.openai.com/en/articles/12627856-publishers-and-developers-faq, "updated last month") says
only: don't block OAI-SearchBot; referrals carry `utm_source=chatgpt.com`; a disallowed page found via a
third-party provider may still yield "just the link and page title in ChatGPT Atlas", suppressible with
`noindex`; and for **ChatGPT Agent in Atlas** it recommends WAI-ARIA roles/labels/states. The crawler
doc (`[official]` https://developers.openai.com/api/docs/bots, no publish date on page) now lists **four**
bots — OAI-SearchBot (`/1.4`), OAI-AdsBot (new: validates ad landing pages), GPTBot (`/1.4`),
ChatGPT-User — each with its own IP JSON file.

**1.6 Geography matters more than tactics for your five markets.** OpenAI's supported-country lists
(`[official]` https://developers.openai.com/api/docs/supported-countries) include Kazakhstan,
Kyrgyzstan, Tajikistan and Uzbekistan but **not Russia**; ChatGPT has been blocked from unsupported
regions since July 2024 (`[press]`
https://www.theregister.com/software/2024/06/25/openai-to-pull-plug-on-unsupported-nations-from-july-9/1516080).
Google's AI Overviews country list (`[official]`
https://support.google.com/websearch/answer/14901683) includes **Russia** and Kazakhstan; AI Mode
supports Russian (`[press]`
https://www.engadget.com/ai/google-search-ai-mode-is-now-available-in-more-languages-and-regions-043540278.html).
For your largest market Google's index is the reachable surface and OpenAI's is not.

**1.7 Money started attaching to AI answers.** A Google pilot pays ~100 publishers for content that
"significantly" contributes to AIO/AI Mode/Gemini, from under $1,000 over months for small sites to
over $1M/year for one large one (`[press]`
https://arstechnica.com/google/2026/09/google-is-paying-100-websites-for-contributions-to-ai-overviews-but-the-amounts-are-tiny,
reporting attributed to The Information). No application route documented. Signal only.

---

## 2. Retrieval mechanics, as actually documented

**Google.** Grounding is RAG over the core Search index: ranking systems retrieve pages, then "our
systems then review the specific information from those retrieved pages" (`[official]`,
ai-optimization-guide). Query fan-out issues concurrent related searches. Eligibility = indexed +
snippet-eligible + in the Search Console AI-inclusion list. No documented chunking, sitemap-hint or
schema-hint behaviour. Control is `Googlebot` in robots.txt for Search plus `nosnippet` /
`data-nosnippet` / `max-snippet` / `noindex`; `Google-Extended` governs "training and grounding in some
of Google's **other** systems".

**OpenAI.** ChatGPT search "may rewrite the user's original request into one or more more targeted
queries", can issue follow-ups, and "leverages third-party search providers, as well as content
provided directly by our partners" — **2024-10-31** wording (`[official]`
https://openai.com/index/introducing-chatgpt-search), still the only official statement on provider
dependence; no 2026 revision found. OAI-SearchBot builds a search index; ChatGPT-User is
user-initiated and "robots.txt rules **may not apply**"; robots.txt changes take "~24 hours".

**Anthropic** (support article dated **2026-04-07**, `[official]`
https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler):
three separated bots — `ClaudeBot` (training), `Claude-SearchBot` (search index), `Claude-User`
(user-directed fetch). Anthropic states its bots "respect 'do not crawl' signals by honoring industry
standard directives in robots.txt", supports `Crawl-delay`, will not bypass CAPTCHAs, and publishes IP
ranges at https://claude.com/crawling/bots.json. Disabling ClaudeBot signals training exclusion;
disabling Claude-SearchBot "prevents our system from indexing your content".

**Perplexity** (`[official]` https://docs.perplexity.ai/guides/bots): `PerplexityBot` (search) and
`Perplexity-User` (on-demand fetch, which "generally ignores robots.txt"); ~24h propagation; explicit
WAF allowlist guidance because AI crawlers get caught by bot rules.

**The inconsistency you must design around:** the same class of user-triggered fetcher is
robots.txt-controllable at Anthropic ("Claude-User allows site owners to control which sites can be
accessed"), not-controllable at OpenAI ("may not apply"), and ignore-robots at Perplexity. Only the
**search-index bot** is a reliable lever, and all three vendors document it independently.

**Passage-level retrieval.** No vendor documents how it segments web pages. The best available
evidence is adjacent: Anthropic's Contextual Retrieval post (2024-09, `[official]`
https://www.anthropic.com/engineering/contextual-retrieval) shows chunk context loss is the dominant
RAG failure mode and that prepending 50–100 tokens of document-level context cuts failed retrievals
49% (67% with reranking) — that is about *your* indexing pipeline, not theirs. On the web, Kevin
Indig's "ski ramp" analysis (1.2M responses, 18,012 verified ChatGPT citations) reports 44.2% of
citations from the first 30% of a document, 31.1% mid, 24.7% final third (`[vendor/analyst]`, gated
https://www.growth-memo.com/p/the-science-of-how-ai-pays-attention; summary
https://searchengineland.com/chatgpt-citations-content-study-469483). Data not published → not
reproducible. A peer-reviewed chunking comparison exists
(https://arxiv.org/html/2504.19754v1, 2025-04) but tests RAG pipelines, not search engines.

**Freshness.** Ahrefs, 2025-07-28, 17M citations across 7 assistants: cited URLs average 1,064 days old
vs 1,432 for organic (25.7% fresher); ChatGPT the freshest-preferring, Google AIO and organic the least
(`[vendor]`, https://ahrefs.com/blog/do-ai-assistants-prefer-to-cite-fresh-content). A **2025**
finding, uncontradicted by anything primary, and already true of your monthly tables — the URL carries
the month and the data is regenerated. The widely repeated 2026 claim that "the median AIO-cited page
is 14 months old" has no primary source I could find; ignore it.

**Role of the primary source.** No vendor says "we prefer the primary source." Closest evidence: the
WashU credibility finding (§1.3) plus Microsoft's official guidance asking for "examples, data, and
cited sources" as trust support (`[official]`
https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c). Guidance, not mechanism.

**Undocumented everywhere:** whether any assistant uses `rel=canonical`, `hreflang`, sitemaps,
conditional requests (ETag/304) or `schema.org` during AI selection. No source found for any of these.

---

## 3. What a factual reference site can actually do, ranked

1. **Keep the search crawlers allowed and reachable.** Allow `OAI-SearchBot`, `Claude-SearchBot`,
   `PerplexityBot`; keep Googlebot allowed; ensure the CDN is not blocking them — Google's guide
   explicitly includes "by any CDN or hosting infrastructure". `[official]` — all three vendors plus
   Google. A gate, not an optimisation: OpenAI states opted-out sites "will not be shown in ChatGPT
   search answers".
2. **One stable URL per fact, forever.** Never re-slug; keep canonical and the 5-language hreflang
   cluster on one address. `[official]` for canonicalisation/hreflang (Google
   https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls and
   https://developers.google.com/search/docs/specialty/international/localized-versions); the AI
   benefit is an **inference** from citations being URLs. Your city×month layout already satisfies
   this — protect it as an invariant.
3. **Make the answer a self-contained sentence, in the page's own language, inside the section it
   belongs to, with the entity named.** `[inference + weak vendor support]` Google's stated mechanism is
   that the model "review[s] the specific information from those retrieved pages"; Indig's placement
   finding is gated and vendor-sourced; Google says you do **not** need to chunk. Apply to the answer
   sentence and the caption, not to page structure.
4. **Make the number checkable in place.** State the value, the date it applies to, and the authority
   the comparison is against, in prose on the same page. `[official]` Microsoft's list (structure,
   evidence, freshness, cross-format consistency); `[study]` WashU. The one recommendation where your
   existing i18n claim strings are already the correct unit of work.
5. **Conditional requests.** Ship `ETag`/`Last-Modified` with long-lived immutable caching on the JSON
   datasets so re-crawls cost a 304. `[press]` Cloudflare says >50% of AI crawl traffic re-fetches
   unchanged pages (https://techcrunch.com/2026/07/01/cloudflares-new-policy-pushes-ai-companies-to-pay-for-publishers-content);
   no vendor documents ETag handling. Bandwidth and politeness benefit; **no evidence** of citation
   effect. Cheap enough to do on those grounds alone.
6. **Measure with the two first-party reports**, not with an AEO vendor: Search Console Generative AI
   performance report (global since 2026-08-31) and Bing Webmaster Tools AI Performance with Citation
   Share. `[official]` Both free. Caveat: the Google report has a separate inclusion list, so absence
   of impressions is not absence of eligibility.
7. **Leave `llms.txt` exactly as it is and spend nothing more on it.** `[official]` Google ignores it
   explicitly. Adoption is ~10%, not ~3% (SE Ranking, 300k domains, cited by
   https://www.polarisagency.com/marketing-insights/what-is-llms-txt, `[vendor]`, no primary study
   located) with no correlation to citation rate in that dataset; a 500M-event vendor log analysis
   reports retrieval crawlers essentially never fetch it (`[vendor]`
   https://limy.ai/blog/llms-txt-in-2026-the-full-guide). Harmless, unproven, nearly free.
8. **Do not build an API or a machine-readable endpoint for citability.** No vendor documents any
   ingestion path other than crawling, and Google says explicitly you need not create new machine
   readable files. Cloudflare's Pay Per Crawl is a *charging* mechanism, not an ingestion requirement.
   If the JSON datasets are already published, keep them linked from the HTML page — the only
   documented discovery route.

**Explicitly not recommended, with no evidence behind them:** sitemap partitioning for AI crawlers
(no vendor documents sitemap use outside classic Search); hreflang as an AI lever (Google documents it
for Search only); a JSON-LD schema expansion aimed at AI (Google: no special markup needed; your prior
DiD result stands, now with vendor corroboration); building for "chunks".

---

## 4. Evidence quality, per recommendation

| # | Recommendation | Basis | Confidence |
|---|---|---|---|
| 1 | Allow search crawlers, CDN reachable | `[official]` four vendors | High |
| 2 | Stable per-fact URLs, canonical + hreflang | `[official]` for Search; AI effect inference | Medium-high |
| 3 | Self-contained answer sentence, placement | `[official]` mechanism + gated `[vendor]` study | Medium |
| 4 | Verifiable number + named authority | `[official]` Microsoft + `[study]` WashU | Medium |
| 5 | ETag / 304 on datasets | `[press]` motivation; no mechanism doc | Low — cheap, do it anyway |
| 6 | GSC + Bing first-party measurement | `[official]` | High |
| 7 | Keep llms.txt, invest no more | `[official]` ignored by Google + `[vendor]` logs | High for Google; unknown elsewhere |
| 8 | No API / endpoint for citability | `[official]` absence of a documented path | Medium-high |

Two of your existing numbers need updating rather than repeating: **llms.txt adoption is ~10%, not
~3%**; and the local-intent AIO trigger gap is **unmeasured publicly in 2026**, with reported overall
trigger rates spanning 12.95% (Semrush Sensor), 21.9M-search Q1-2026 prevalence of 25.11% (Conductor)
and 82% in B2B tech (BrightEdge) — all `[vendor]`. Trigger rate is vertical-specific; nobody publishes
per-city-fact rates.

---

## 5. Anything that would hurt

- **Cloudflare's legacy "Block AI bots" toggle.** From 2026-09-15, multi-purpose crawlers are evaluated
  by every behaviour they perform, so blocking Training blocks Googlebot, Applebot and BingBot
  (`[official]` Cloudflare blog, §1.4). On Pages this is the most likely way to lose all AI visibility
  by accident. Check the zone setting.
- **Blocking `OAI-SearchBot` / `Claude-SearchBot` / `PerplexityBot`.** Each vendor documents the
  consequence in its own words: not shown in ChatGPT search answers; not indexed for Claude search;
  not surfaced in Perplexity. The one robots.txt change with a documented negative.
- **Blocking only the user-triggered fetchers as a privacy strategy.** Inconsistent across vendors,
  and OpenAI documents that a discovered-but-disallowed URL can still appear as a link + title in
  Atlas. You gain nothing and may lose navigational links.
- **Content dumps.** `llms-full.txt`-style publication of the full corpus: no evidence of citation
  gain, and it hands a complete dataset to anyone (`[vendor]` argument,
  https://www.indexlab.ai/blog/llms-txt-does-it-actually-work-october-2025-updated). Your 10,922 triples
  and 17,121 pages are already public HTML; do not also publish them as one file.
- **FAQ blocks and query-variant pages built "for AI".** Google's 2026 guide names inauthentic
  mentions as ineffective and applies the scaled-content-abuse policy to generative AI responses.
- **Anything JavaScript-dependent.** Google's guide requires important content in textual form;
  Microsoft states Bing's crawler does not click, expand accordions, switch tabs or scroll carousels
  (`[official]` https://about.ads.microsoft.com/en/blog/post/october-2025/optimizing-your-content-for-inclusion-in-ai-search-answers,
  2025-10-08). Keep the tables server-rendered. They are.
- **Changing a number without changing the URL, or vice versa.** Freshness-preferring retrieval plus
  URL-addressed citations means a silent numeric correction on a stable URL is correct and a re-slug
  is wrong. Your `verify:notes` gate already guarantees the first half.

---

## Claims I could not verify

- **Uzbekistan, Kyrgyzstan, Tajikistan in Google's AI Overviews country list.** The support page text
  I retrieved includes "Russia" and "Kazakhstan"; the capture is truncated before the final U entries,
  so treat the three as unverified rather than absent.
- **The WashU study itself.** Only the university press summary; the IMC paper was forthcoming
  (October 2026) and I could not obtain it. Its credibility scoring method is unknown.
- **Kevin Indig's placement study.** Method described in secondary reporting; underlying data and
  scripts not published. Not reproducible.
- **Whether any assistant honours `ETag`/304, sitemaps, `rel=canonical`, `hreflang` or `schema.org`
  during AI selection.** No documentation exists from any vendor. Every claim that they do is folklore.
- **The 38% vs 93.67% top-10 overlap discrepancy** between Ahrefs and 5WPR. I could not reconcile the
  methodologies; treat rank↔citation correlation as unsettled, not as settled at 38%.
- **Google's I/O 2026 "generative UI" claims** (assembling tables/graphs in results). The blog page
  failed to fetch twice; I have not verified whether structured data is an input to it.
- **"ChatGPT search depends on the Bing index."** Only the 2024 wording "leverages third-party search
  providers" is official. Everything sharper is vendor folklore.
- **AIO trigger rate for per-city factual queries** in Russian. No published measurement found.