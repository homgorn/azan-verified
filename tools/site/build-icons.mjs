// Icons, rasterised from src/assets/mark.svg.
//
// One source for the shape. It was a TS module and this script at first, with the
// geometry written twice — and two renderings that both look right and disagree by a
// pixel are the arrangement where nobody notices until a reviewer does. The SVG is the
// shape; this reads it.
//
// Sizes are the ones browsers and platforms actually request, not a spread that looks
// thorough: an icon nobody fetches is a file spent out of a 20,000 budget.
//
// A manifest is written alongside, although the site is deliberately not an installable
// app. It is here for the theme colour, the display mode and the start URL, which is
// where a browser reads those from, and it asks for `browser` rather than `standalone` —
// a table of times in a chrome-less window reads as an app that does more than it does.
// There is no service worker, and adding one for a site whose content is entirely static
// and entirely rebuildable would cache the current build forever.
//
// Run: node tools/site/build-icons.mjs

import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const publicDir = join(root, 'public')
const iconDir = join(publicDir, 'icons')

const MARK = readFileSync(join(root, 'src', 'assets', 'mark.svg'), 'utf8')

// The rasteriser needs a font only to satisfy its configuration; the mark contains no
// text. Loading one anyway is cheaper than the alternative, which is discovering at
// startup whether this build needs a font file present.
const FONT = [
  'C:/Windows/Fonts/arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf'
].find((p) => existsSync(p))

function png (size, scale = 1) {
  return new Resvg(MARK, {
    fitTo: { mode: 'width', value: Math.round(size * scale) },
    font: FONT ? { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: 'Sans' } : { loadSystemFonts: false }
  }).render().asPng()
}

mkdirSync(iconDir, { recursive: true })

// Declared sizes and who asks for each:
//   32   a bookmark bar, a pinned tab
//   180  apple-touch-icon, which iOS will not read an SVG for
//   192  Android launcher at 1x
//   512  Android splash, maskable contexts, and the Organization logo
const SIZES = [
  { size: 32, name: 'favicon-32.png', scale: 2 },
  { size: 180, name: 'apple-touch-icon.png', scale: 1 },
  { size: 192, name: 'icon-192.png', scale: 1 },
  { size: 512, name: 'icon-512.png', scale: 1 }
]

for (const { size, name, scale } of SIZES) {
  const bytes = png(size, scale)
  writeFileSync(join(iconDir, name), bytes)
  console.log(`${name}: ${(bytes.length / 1024).toFixed(1)} KB`)
}

// The maskable variant.
//
// Android crops a maskable icon to its own shape, so the background has to reach the
// corners and the content has to stay inside the middle 60%. It is generated rather
// than derived by patching MARK, because the first attempt did exactly that with a regex
// and left the original sun underneath the new one — two overlapping discs that read as
// a snowman. Two renderings of one mark are worth less than the extra ten lines that
// guarantee they cannot disagree.
{
  const s = 512
  const arc = `M ${s * 0.22} ${s * 0.58} Q ${s * 0.5} ${s * 0.26} ${s * 0.78} ${s * 0.58}`
  const sunR = s * 0.072
  const sunCy = s * 0.455
  const maskable = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="#0d1524"/>
  <path d="${arc}" fill="none" stroke="#5b7fb8" stroke-width="${s * 0.030}" stroke-linecap="round" opacity="0.9"/>
  <circle cx="${s * 0.5}" cy="${sunCy}" r="${sunR}" fill="#e8c07a"/>
  ${Array.from({ length: 4 }, (_, i) =>
    `<rect x="${s * 0.30}" y="${s * (0.645 + i * 0.072)}" width="${s * 0.40}" height="${s * 0.034}" rx="${s * 0.017}" fill="#e8c07a" opacity="${i % 2 === 0 ? 0.95 : 0.5}"/>`
  ).join('\n  ')}
</svg>
`
  writeFileSync(join(iconDir, 'maskable-512.png'), new Resvg(maskable, {
    fitTo: { mode: 'width', value: s },
    font: { loadSystemFonts: false }
  }).render().asPng())
  console.log('maskable-512.png: written')
}

// favicon.ico as well: a PNG favicon works everywhere except the tabs of a browser
// asking for an .ico, and that request is not rare.
writeFileSync(join(publicDir, 'favicon.ico'), png(32, 1))
console.log('favicon.ico: written')

const BG = '#0d1524'

const manifest = {
  name: 'Namaz Verified',
  short_name: 'Namaz',
  description: 'Prayer times checked against the timetable each authority publishes, with the figures behind them.',
  start_url: '/',
  scope: '/',
  display: 'browser',
  orientation: 'any',
  background_color: BG,
  theme_color: BG,
  lang: 'ru',
  dir: 'auto',
  categories: ['lifestyle', 'utilities'],
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    // A maskable icon is the one Android crops to its own shape, which for a squircle
    // means the corners are cut off. The mark's content sits inside the middle 60%, so
    // it survives the crop — but the same file cannot serve both purposes, because a
    // maskable icon is required to fill the whole square with the background colour.
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ],
  shortcuts: [
    { name: 'Accuracy, per country', url: '/ru/accuracy/' },
    { name: 'Kazakhstan', url: '/ru/kazakhstan/' },
    { name: 'Russia', url: '/ru/russia/' }
  ]
}

writeFileSync(join(publicDir, 'site.webmanifest'), JSON.stringify(manifest, null, 2) + '\n')
console.log('site.webmanifest: written')
