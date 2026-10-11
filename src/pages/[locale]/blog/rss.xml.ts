import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { SITE_NAME, SITE_TAGLINE, LOCALE_CODES } from '../../../../site.config.mjs'
import { absolute, blogPath, blogPostPath } from '../../../lib/site.mjs'
import { notesForLocale } from '../../../lib/notes.mjs'
import { title as pageTitle, label } from '../../../lib/i18n.mjs'

/**
 * RSS for the notes, per locale.
 *
 * The reference site has no feed at all, which is why there is no way to be told when
 * a measurement changes. A feed costs one endpoint and is the cheapest possible
 * subscription to a site's corrections.
 *
 * The `<link rel="alternate">` in the document head pointed at a single root-level
 * `/blog/rss.xml` that would have had to serve five languages from one file with no
 * way to say which. One feed per locale is the honest shape, and the head now points
 * at the feed in the reader's own language.
 *
 * Items are resolved for the feed's own locale, for the same reason the HTML index is:
 * a Russian feed carrying English titles and English descriptions is a feed that gets
 * filtered out, and the filtering happens before anyone notices it is the wrong one.
 */
export async function getStaticPaths () {
  const entries = await getCollection('notes', ({ data }) => !data.draft)
  return LOCALE_CODES.map((locale) => ({
    params: { locale },
    props: {
      locale,
      items: notesForLocale(entries, locale).map((n) => ({
        slug: n.slug,
        title: n.entry.data.title,
        description: n.entry.data.description,
        published: n.entry.data.published,
        writtenIn: n.entry.data.locale
      }))
    }
  }))
}

const xml = (v: string) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

export const GET: APIRoute = ({ props }) => {
  const { locale: l, items } = props as {
    locale: string
    items: { slug: string, title: string, description: string, published: Date, writtenIn: string }[]
  }

  // The feed's own language, not a fixed `en`. An `<language>` element that does not
  // match the text is how a feed gets classified as a duplicate of another site's.
  const feedLanguage = { en: 'en-GB', ru: 'ru-RU', tg: 'tg-TJ', uz: 'uz-UZ', ar: 'ar-SA' }[l] ?? 'en-GB'

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xml(SITE_NAME)} — ${xml(label(l, 'notes'))}</title>
<link>${xml(absolute(blogPath(l)))}</link>
<description>${xml(pageTitle(l, 'notes'))} — ${xml(SITE_TAGLINE)}</description>
<language>${xml(feedLanguage)}</language>
<atom:link href="${xml(absolute(blogPath(l)))}rss.xml" rel="self" type="application/rss+xml"/>
${items.map((p) => {
  const url = absolute(blogPostPath(l, p.slug))
  return `<item>
<title>${xml(p.title)}</title>
<link>${xml(url)}</link>
<guid isPermaLink="true">${xml(url)}</guid>
<pubDate>${p.published.toUTCString()}</pubDate>
<description>${xml(p.description)}</description>
${p.writtenIn !== l ? `<dc:language>${xml(p.writtenIn)}</dc:language>` : ''}
</item>`
}).join('\n')}
</channel>
</rss>
`
  return new Response(body, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  })
}
