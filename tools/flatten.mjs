// Flattens a capture to visible text tokens and reports the comparison signals
// in one pass: prayer column headers, iqamah-style extra columns, Hijri
// markers, calculation-method wording, ad hosts and JSON-LD types.
//
// Run: node tools/flatten.mjs <file.html> [maxTokens]

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const max = Number(process.argv[3] || 90)
const h = await readFile(f, 'utf8')

const noScript = h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
const text = noScript.replace(/<[^>]+>/g, '|').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/gi, ' ')
const tokens = text.split('|').map((s) => s.trim()).filter(Boolean)

const headers = [...new Set([...h.matchAll(/<th[^>]*>([\s\S]{0,80}?)<\/th>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean))]

const signals = {}
for (const [label, re] of [
  ['iqamah', /iqam?ah|ikam?ah|naqsh|yetakl[iı]k|vaqt|azan/i],
  ['hijri', /hijri|hejri|islamic|ah\b|\b14[0-9]{2}\s*h|muharram|muharam|safar|ramadan|ramazan|shawwal|zulhijja/i],
  ['method', /mwl|muslim world league|umm al-?qura|umm-ul-qura|egypt|karachi|diyanet|isna|turkey|calculation method|hesaplama|metod|метод|жад[ыы]/i],
  ['asrRule', /asr|assr|asr ?=|asrTime|мадхаб|madhab|hanafi|shafi|hanefi|şafi|стандарт/i],
  ['archive', /archive|arhiv|arşiv|month|ay|месяц|oy|calendar|takvim|тақвим|year|ilk|год|жыл/i],
]) {
  const hits = [...new Set((text.match(new RegExp(re.source, re.flags + 'g')) || []))]
  if (hits.length) signals[label] = hits.slice(0, 8)
}

const adHosts = [...new Set([...h.matchAll(/(?:src|href)=["']https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]))]
  .filter((x) => /googlesyndication|doubleclick|googletagmanager|google-analytics|adservice|adsterra|hilltop|exoclick|popads|propeller|revcontent|mgid|trafficjunky|monetiz|adsbygoogle|yandex|metrika|cloudflareinsights|statcounter|facebook\.net|connect\.facebook|onesignal|mc\.yandex|adfox|criteo|taboola|outbrain|adcash|zedo|plista|bidvertiser|clickadu|media\.net|smartadserver|pubmatic|openx/i.test(x))

const jsonLd = []
for (const m of h.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
  try {
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk)
      if (n && typeof n === 'object') {
        const t = n['@type']
        if (typeof t === 'string') jsonLd.push(t)
        else if (Array.isArray(t)) jsonLd.push(...t)
        Object.values(n).forEach(walk)
      }
    }
    walk(JSON.parse(m[1].trim()))
  } catch { jsonLd.push('UNPARSEABLE') }
}
const micro = [...new Set([...h.matchAll(/itemtype=["']([^"']+)["']/gi)].map((m) => m[1]))]

console.log('FILE     ' + f)
console.log('BYTES    ' + Buffer.byteLength(h, 'utf8'))
console.log('TH       ' + (headers.length ? headers.join(' | ') : '(none)'))
console.log('JSONLD   ' + ([...new Set(jsonLd)].join(', ') || '(none)'))
console.log('MICRO    ' + (micro.join(', ') || '(none)'))
console.log('ADS      ' + (adHosts.join(', ') || '(none)'))
console.log('SIGNALS  ' + JSON.stringify(signals))
console.log('TEXT     ' + tokens.slice(0, max).join(' | '))
