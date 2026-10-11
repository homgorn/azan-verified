import type { APIRoute } from 'astro'
import { SITE_ORIGIN, LOCALE_CODES, COUNTRIES } from '../../site.config.mjs'

/**
 * robots.txt.
 *
 * Generated rather than hand-written so that the sitemap it advertises is always
 * the one that exists, and so that the bot policy below cannot go stale.
 *
 * On which bots are allowed: the search crawlers are welcomed, and the training
 * crawlers are handled by an explicit decision rather than by accident. A decision
 * is needed because blocking a training bot does not remove a site from search
 * results — OpenAI's search crawler is `OAI-SearchBot`, a different agent from
 * `GPTBot` — so the usual fear is an illusion of control. What is real is who gets
 * to train on the data.
 *
 * On the query-parameter rule: the reference site carries `Disallow: /*?` and
 * `Disallow: /*?*`, which is a consequence of modelling query parameters as
 * indexable pages. This site has none, so the rule would block nothing but would
 * also advertise a problem that does not exist.
 */
export const GET: APIRoute = () => {
  const lines: string[] = []
  lines.push('# Prayer times. Every page is static and every city page states how far its')
  lines.push('# numbers have been checked against the timetable its authority publishes.')
  lines.push('')
  lines.push('User-agent: *')
  lines.push('Allow: /')
  lines.push('')
  lines.push('# Search crawlers, which are what put a page into an answer at all.')
  for (const bot of ['Googlebot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'ChatGPT-User', 'Claude-User']) {
    lines.push(`User-agent: ${bot}`)
    lines.push('Allow: /')
    lines.push('')
  }
  lines.push('# Training crawlers are not welcome. This is a choice about who trains on the')
  lines.push('# data, and it is reversible: removing these two blocks restores them.')
  lines.push('User-agent: GPTBot')
  lines.push('Disallow: /')
  lines.push('')
  lines.push('User-agent: ClaudeBot')
  lines.push('Disallow: /')
  lines.push('')
  lines.push('User-agent: CCBot')
  lines.push('Disallow: /')
  lines.push('')
  lines.push('# The archive and the crawlers that retrieve a page on a user\'s behalf.')
  lines.push('User-agent: archive.org_bot')
  lines.push('Allow: /')
  lines.push('')
  lines.push(`Sitemap: ${new URL('sitemap-index.xml', SITE_ORIGIN).href}`)
  lines.push('')

  void LOCALE_CODES
  void COUNTRIES
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  })
}