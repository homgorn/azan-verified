// Probes the Central Asian prayer-time competitor sites and records what the
// source actually returns: status code, redirect chain, content-type, byte
// count, and a short body excerpt.
//
// Two passes per URL:
//   pass 1  bare fetch, no custom headers (what a plain scripted fetch sees)
//   pass 2  one fixed desktop User-Agent (not rotated, not a challenge solver)
//
// The point of the two passes is to separate "this site blocks us" from "this
// endpoint does not exist". A 403 under both passes is a property of the
// source. A 404 under one pass and 200 under the other is a URL-shape problem.
//
// Output: research/probe-competitors.json
//         research/raw/<host><path>.html   for any pass that returned 200
//
// Run: node tools/probe-competitors.mjs

import { mkdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'research')
const RAW = join(OUT, 'raw')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const TIMEOUT = 25000

// url, label
const TARGETS = [
  ['https://sajda.com/', 'sajda root'],
  ['https://sajda.com/prayer-times/kazakhstan', 'sajda kz'],
  ['https://sajda.com/prayer-times/uzbekistan', 'sajda uz'],
  ['https://sajda.com/prayer-times/kyrgyzstan', 'sajda kg'],
  ['https://sajda.com/prayer-times/tajikistan', 'sajda tj'],
  ['https://sajda.com/prayer-times/turkmenistan', 'sajda tm'],
  ['https://namaz.day/', 'namaz.day root'],
  ['https://prayer-times.e-corlu.com/', 'e-corlu root'],
  ['https://namazwaqyti.com/', 'namazwaqyti root'],
  ['https://takvim.tj/', 'takvim.tj root'],
  ['https://www.namazvakti.com/', 'namazvakti root'],
  ['https://vremya-namazov.com/', 'vremya-namazov.com'],
  ['https://vremya-namaza.net/', 'vremya-namaza.net'],
  ['https://azan.info/', 'azan.info root'],
]

async function probe (url, headers, redirects) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), TIMEOUT)
  const started = Date.now()
  try {
    const res = await fetch(url, { headers, redirect: 'manual', signal: ac.signal })
    const loc = res.headers.get('location')
    // Read the body but cap it: we only need enough to characterise the page.
    const buf = await res.arrayBuffer()
    clearTimeout(t)
    const text = Buffer.from(buf).toString('utf8')
    return {
      status: res.status,
      contentType: res.headers.get('content-type'),
      server: res.headers.get('server'),
      location: loc,
      bytes: Buffer.byteLength(text, 'utf8'),
      ms: Date.now() - started,
      text,
      chain: redirects,
    }
  } catch (e) {
    clearTimeout(t)
    return { status: 0, error: String(e && e.message ? e.message : e), ms: Date.now() - started, text: '', chain: redirects }
  }
}

/** Follows the Location chain by hand so each hop is recorded, up to 8. */
async function follow (url, headers) {
  const chain = []
  let cur = url
  let hops = 0
  let last = null
  while (hops < 8) {
    const r = await probe(cur, headers, chain.slice())
    chain.push({ url: cur, status: r.status, location: r.location ?? null })
    last = r
    if (!r.location) break
    if (r.status < 300 || r.status >= 400) break
    let next
    try { next = new URL(r.location, cur).toString() } catch { break }
    if (next === cur) { chain.push({ url: next, status: 0, location: null, note: 'self-redirect loop' }); break }
    cur = next
    hops++
  }
  last.chain = chain
  return last
}

function safeName (url) {
  const u = new URL(url)
  let p = u.pathname + u.search
  p = p.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return (u.hostname + (p ? '_' + p : '')).slice(0, 120)
}

async function main () {
  await mkdir(RAW, { recursive: true })
  const results = []
  for (const [url, label] of TARGETS) {
    process.stdout.write(`\n${label}\n  ${url}\n`)
    const bare = await follow(url, {})
    process.stdout.write(`  bare     ${bare.status} ${bare.bytes ?? 0}b ${bare.error ? bare.error : ''}\n`)
    let withUa = null
    if (bare.status !== 200) {
      withUa = await follow(url, { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' })
      process.stdout.write(`  with-UA  ${withUa.status} ${withUa.bytes ?? 0}b ${withUa.error ? withUa.error : ''}\n`)
    }
    for (const [passName, r] of [['bare', bare], ['ua', withUa]]) {
      if (!r || r.status !== 200 || !r.text) continue
      const f = join(RAW, safeName(url) + '.' + passName + '.html')
      await writeFile(f, r.text, 'utf8')
      results.push({ url, label, pass: passName, status: r.status, contentType: r.contentType, server: r.server, bytes: r.bytes, ms: r.ms, chain: r.chain, rawFile: f })
    }
    results.push({
      url, label,
      bare: { status: bare.status, bytes: bare.bytes ?? 0, contentType: bare.contentType ?? null, server: bare.server ?? null, error: bare.error ?? null, chain: bare.chain },
      withUa: withUa ? { status: withUa.status, bytes: withUa.bytes ?? 0, contentType: withUa.contentType ?? null, server: withUa.server ?? null, error: withUa.error ?? null, chain: withUa.chain } : null,
      head200: bare.text ? bare.text.slice(0, 400) : (withUa && withUa.text ? withUa.text.slice(0, 400) : null),
    })
  }
  await mkdir(OUT, { recursive: true })
  await writeFile(join(OUT, 'probe-competitors.json'), JSON.stringify({ retrievedAt: new Date().toISOString(), results }, null, 1), 'utf8')
  console.log(`\nwrote ${join(OUT, 'probe-competitors.json')}`)
}

main().catch((e) => { console.error(e); process.exit(1) })
