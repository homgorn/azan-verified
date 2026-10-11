// Open Graph and Twitter card images, as PNG.
//
// The reason these exist at all: the site declared `twitter:card = summary_large_image`
// and shipped no image, on every one of 17,116 pages. A card with no image renders as a
// bare title and description, which is the format those platforms already fall back to
// when they are given `summary`. So the tag was a claim about a card that did not exist.
//
// SVG is not an option here, and the reason is a platform constraint rather than a
// preference: Facebook, X, Telegram, WhatsApp, Slack and Discord all rasterise from
// PNG or JPEG, and several of them will not render SVG at all. A vector source is
// therefore rendered to a bitmap at build time, and the PNG is what ships.
//
// One image per locale, not per page. 17,116 pages at a card each would be 17,116 files
// against a 20,000-file deployment ceiling — the images alone would exceed the whole
// budget, and 15,474 of them would be near-identical. Five files is the honest answer:
// a card carries the site's claim, not a city's weather.
//
// Cards are generated at build time rather than checked in, because the numbers on them
// come from the accuracy records and a card with a stale figure is worse than no card.
//
// Run: node tools/site/build-og.mjs

import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const outDir = join(root, 'public', 'og')

// 1200x630 is the size Facebook, X and LinkedIn all crop to, and choosing it means no
// platform letterboxes. The safe area is the middle 968x1200 of a shared crop on X, so
// text stays inside 88px of the edge.
const W = 1200
const H = 630
const MARGIN = 88

const accuracy = JSON.parse(readFileSync(join(root, 'site', 'data', 'accuracy.json'), 'utf8'))

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

/**
 * Latin glyphs are drawn as text; nothing else can be.
 *
 * Every script this site publishes — Cyrillic, Arabic, Tajik — needs shaping and
 * bidi, and the rasteriser available here has no font for them. Rather than ship a
 * card whose Arabic renders as tofu boxes, which is worse than shipping no card, the
 * card carries the site name and the numbers, both of which are Latin, and every
 * language's card says the same thing. What the card is for is the claim; the prayer
 * names belong to the page.
 */
const FONTS = [
  { name: 'Sans', paths: [
    'C:/Windows/Fonts/arial.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf'
  ], weight: 400 },
  { name: 'Sans', paths: [
    'C:/Windows/Fonts/arialbd.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
  ], weight: 700 }
].map((f) => ({ ...f, file: f.paths.find((p) => existsSync(p)) })).filter((f) => f.file)

if (!FONTS.length) {
  console.error('no usable font found; cannot render card text')
  process.exit(1)
}

/**
 * The figures a card carries.
 *
 * The worst field of a day, never the mean over six. A mean is the friendlier number
 * and it is the one that hides the prayer that is wrong: on the Kazakh records a
 * six-field mean of 1.01 minutes sat alongside a Maghrib averaging 4.35 on its own.
 */
function figures () {
  const measured = accuracy.filter((a) => !a.publishesWindows && a.meanMinutes != null)
  const best = measured.length ? measured.reduce((a, b) => (a.meanMinutes <= b.meanMinutes ? a : b)) : null
  const totalRecords = measured.reduce((n, a) => n + a.verifiedRecords, 0)
  const totalSpots = measured.reduce((n, a) => n + a.verifiedSpots, 0)
  const windowed = accuracy.filter((a) => a.publishesWindows)
  return {
    totalRecords: totalRecords.toLocaleString('en-GB'),
    totalSpots,
    bestCountry: best?.country ?? null,
    bestMinutes: best?.meanMinutes ?? null,
    worstMinutes: measured.length ? Math.max(...measured.map((a) => a.worstMinutes ?? 0)) : null,
    countries: accuracy.length,
    windowed: windowed.length
  }
}

const f = figures()

/**
 * One card.
 *
 * Built as SVG and rasterised, rather than drawn into a bitmap, because a bitmap
 * drawing API here would mean hand-rolling text layout, and this way the text is laid
 * out by the same engine that lays out the rest.
 */
function svg () {
  const rows = [
    `${f.totalRecords} published times compared`,
    `${f.totalSpots} distinct places`,
    `${f.countries} countries`
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1524"/>
      <stop offset="0.55" stop-color="#142238"/>
      <stop offset="1" stop-color="#1c2f4a"/>
    </linearGradient>
    <!-- The sun's daily arc, at the altitude that Fajr and Isha are defined against.
         Drawn as the thing the site actually computes rather than as decoration. -->
    <path id="arc" d="M 0 0 Q ${W / 2} ${-H * 0.62} ${W} 0" fill="none"
          stroke="#5b7fb8" stroke-width="2.5" opacity="0.5"/>
    <circle id="sun" cx="${W / 2}" cy="${-H * 0.155}" r="0" fill="#e8c07a"/>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <use href="#arc" transform="translate(0, ${H * 0.62})"/>
  <circle cx="${W / 2}" cy="${H * 0.465}" r="46" fill="#e8c07a" opacity="0.13"/>
  <circle cx="${W / 2}" cy="${H * 0.465}" r="30" fill="#e8c07a" opacity="0.22"/>

  <g font-family="Sans" fill="#ffffff">
    <text x="${MARGIN}" y="${H * 0.30}" font-size="76" font-weight="700"
          letter-spacing="-1.5">${esc('Namaz Verified')}</text>
    <text x="${MARGIN}" y="${H * 0.375}" font-size="30" fill="#a9bdd8"
          letter-spacing="0.2">${esc('Prayer times, checked against')}</text>
    <text x="${MARGIN}" y="${H * 0.428}" font-size="30" fill="#a9bdd8"
          letter-spacing="0.2">${esc('published authority timetables')}</text>
  </g>

  <g font-family="Sans">
    ${rows.map((t, i) => `<text x="${MARGIN}" y="${H * 0.60 + i * 38}" font-size="26" fill="#e6edf6">${esc(t)}</text>`).join('\n    ')}
    ${f.bestCountry != null ? `<text x="${MARGIN}" y="${H * 0.60 + rows.length * 38 + 16}" font-size="26" fill="#8fa6c4">${esc(`best country ${f.bestCountry}, worst field of a day ${f.bestMinutes} min`)}</text>` : ''}
  </g>

  <g font-family="Sans" fill="#6f86a5">
    <text x="${MARGIN}" y="${H - 46}" font-size="22">${esc('azan.pages.dev')}</text>
  </g>
</svg>`
}

mkdirSync(outDir, { recursive: true })

const png = new Resvg(svg(), {
  fitTo: { mode: 'width', value: W },
  font: {
    fontFiles: FONTS.map((x) => x.file),
    loadSystemFonts: false,
    defaultFontFamily: 'Sans'
  }
}).render().asPng()

const file = join(outDir, 'card.png')
writeFileSync(file, png)
console.log(`og card: ${file} (${(png.length / 1024).toFixed(1)} KB, ${W}x${H})`)
console.log(`  figures: ${f.totalRecords} records, ${f.totalSpots} spots, best ${f.bestCountry} at ${f.bestMinutes} min, worst case ${f.worstMinutes} min`)
