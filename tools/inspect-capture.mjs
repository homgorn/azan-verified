// Extracts the comparison fields we need from a saved HTML capture:
// JSON-LD schema types, hreflang/language links, internal link shapes,
// ad-tech hostnames, and iqamah / extra-prayer / hijri keyword hits.
//
// The keyword hits are evidence for a human read, not a verdict: a hit means
// the string appears in the served HTML, a miss means it does not.
//
// Run: node tools/inspect-capture.mjs <file.html> [...]

import { readFile } from 'node:fs/promises'

const AD_HOSTS = [
  'googlesyndication.com', 'googleadservices.com', 'doubleclick.net', 'googletagservices.com',
  'google-analytics.com', 'analytics.google.com', 'adservice.google', 'adsystem.com',
  'yandex.ru/metrika', 'mc.yandex', 'metrika', 'mail.ru', 'vk.com/rtrg',
  'adfox', 'criteo', 'taboola', 'outbrain', 'yandexads', 'tut.by', 'bpcaptcha',
  'cloudflareinsights.com', 'statcounter', 'hotjar', 'amplitude', 'facebook.net',
  'connect.facebook', 'casalemedia', 'openx', 'prebid', 'rubiconproject', 'onesignal',
  'pushwoosh', 'onesignal', 'tawk', 'zedo', 'adcash', 'exoclick', 'propellerads',
]

const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'duhr', 'asr', 'maghrib', 'isha', 'ishaa',
  'imsak', 'sunrise', 'sabah', 'zuhr', 'asr', 'maghrib', 'aksam', 'yatsi', 'ko\'ru',
  'tong', 'tush', 'peshin', 'asr', 'g\'urjon', 'shom', 'xufton', 'tay', 'axsham']

function jsonLdTypes (html) {
  const types = new Set()
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m
  while ((m = re.exec(html))) {
    let blob = m[1].trim()
    try {
      const parsed = JSON.parse(blob)
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk)
        if (n && typeof n === 'object') {
          if (typeof n['@type'] === 'string') types.add(n['@type'])
          else if (Array.isArray(n['@type'])) n['@type'].forEach((t) => types.add(t))
          Object.values(n).forEach(walk)
        }
      }
      walk(parsed)
    } catch {
      // Some sites emit multiple concatenated objects; try a lenient split.
      blob.replace(/}\s*{/g, '}|{').split('|').forEach((frag) => {
        try { walk(JSON.parse(frag)) } catch { /* unparseable block: recorded as raw below */ }
      })
      types.add('UNPARSEABLE-ld+json')
    }
  }
  return [...types]
}

function hreflangs (html) {
  const out = new Set()
  const re = /<link[^>]+rel=["']alternate["'][^>]*>/gi
  let m
  while ((m = re.exec(html))) {
    const h = /hreflang=["']([^"']+)["']/i.exec(m[0])
    const href = /href=["']([^"']+)["']/i.exec(m[0])
    if (h) out.add(`${h[1]} -> ${href ? href[1] : '?'}`)
  }
  const htmlLang = /<html[^>]+lang=["']([^"']+)["']/i.exec(html)
  return { declared: [...out], htmlLang: htmlLang ? htmlLang[1] : null }
}

function links (html) {
  const out = new Set()
  const re = /<a[^>]+href=["']([^"'#]+)["']/gi
  let m
  while ((m = re.exec(html))) out.add(m[1])
  return [...out]
}

function scripts (html) {
  const out = new Set()
  const re = /<script[^>]+src=["']([^"']+)["']/gi
  let m
  while ((m = re.exec(html))) out.add(m[1])
  return [...out]
}

function metas (html) {
  const out = {}
  const re = /<meta[^>]*>/gi
  let m
  while ((m = re.exec(html))) {
    const n = /name=["']([^"']+)["']/i.exec(m[0])
    const p = /property=["']([^"']+)["']/i.exec(m[0])
    const c = /content=["']([^"']*)["']/i.exec(m[0])
    const key = n ? n[1] : p ? p[1] : null
    if (key && c) out[key.toLowerCase()] = c[1]
  }
  return out
}

const args = process.argv.slice(2)
for (const f of args) {
  const html = await readFile(f, 'utf8')
  const low = html.toLowerCase()
  const all = [...html, ...(await readFile(f, 'utf8'))]
  const hay = low
  const adHits = AD_HOSTS.filter((h) => hay.includes(h))
  const kw = {}
  for (const k of ['iqamah', 'iqama', 'ikama', 'azan time', 'naqsh', 'yetaklik', 'yeteklik', 'vaqt',
    'imsa', 'imsak', 'sunrise', 'tulki', 'tuluq', 'hijri', 'hijja', 'hejri', 'miladiy', 'gregorian',
    'islamic', 'umm al-qura', 'makkas', 'karachi', 'tehran', 'jafari', 'hanafi', 'shafi', 'habl',
    'habl al-shams', 'arch', 'turkistan', 'dhuhr', 'asr', 'isha', 'fajr', 'maghrib', 'sunset'])
    if (hay.includes(k)) kw[k] = (hay.match(new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length

  // Data-* and JS config objects often name the method and the city list.
  const dataAttrs = new Set()
  for (const m of html.matchAll(/data-[a-z-]+=["'][^"']{0,60}["']/gi)) dataAttrs.add(m[0].slice(0, 80))

  const report = {
    file: f,
    bytes: Buffer.byteLength(html, 'utf8'),
    title: (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [, null])[1],
    description: metas['description'] || null,
    ogLocale: metas['og:locale'] || null,
    htmlLang: hreflangs(html).htmlLang,
    jsonLdTypes: jsonLdTypes(html),
    hreflangLinks: hreflangs(html).declared,
    linkCount: links(html).length,
    sampleLinks: links(html).slice(0, 60),
    scriptHosts: [...new Set(scripts(html).map((s) => { try { return new URL(s, 'https://x').host } catch { return s } }))],
    adTechHits: adHits,
    keywordCounts: kw,
    dataAttrSample: [...dataAttrs].slice(0, 25),
  }
  console.log('==== ' + f)
  console.log(JSON.stringify(report, null, 1))
}
