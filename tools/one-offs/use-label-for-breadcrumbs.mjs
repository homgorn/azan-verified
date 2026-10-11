// Use `label()` for breadcrumb words, and drop the duplicate keys from `strings.mjs`.
//
// `i18n.mjs` already localises `home` and `accuracy` in all five languages, and
// `404.astro` already reads them from there. The month page and the accuracy page had been
// given `breadcrumbHome` in `strings.mjs` instead, which means the same word now lives in
// two tables that are translated separately and will drift.
//
// That is the exact failure `strings.mjs` documents in its own header: "a claim that exists
// in five languages in five places is five claims, and they drift." The rule generalises —
// it is not about claims, it is about words.
//
// `monthAnswer`, `monthCaption`, `monthDayPhrase` and the two JSON-LD strings stay in
// `strings.mjs`, because `label()` is a plain lookup with no placeholder substitution and
// those five need it.
//
// Run: node tools/site/use-label-for-breadcrumbs.mjs

import { readFileSync, writeFileSync } from 'node:fs'

// 1. Point both pages at label().
const PAGES = [
  ['src/pages/[locale]/[country]/[city]/[year]/[month].astro', [
    [`{ label: t(locale, 'breadcrumbHome'), href: \`/\${locale}/\` },`,
     `{ label: label(locale, 'home'), href: \`/\${locale}/\` },`]
  ]],
  ['src/pages/[locale]/accuracy.astro', [
    [`{ label: t(locale, 'breadcrumbHome'), href: \`/\${locale}/\` }, { label: t(locale, 'breadcrumbAccuracy') }`,
     `{ label: label(locale, 'home'), href: \`/\${locale}/\` }, { label: label(locale, 'accuracy') }`]
  ]]
]

for (const [file, pairs] of PAGES) {
  let src = readFileSync(file, 'utf8')
  let n = 0
  for (const [from, to] of pairs) {
    if (!src.includes(from)) continue
    src = src.replace(from, to)
    n++
  }
  if (n) {
    writeFileSync(file, src, 'utf8')
    console.log(`  ${file.split('/').pop()}: ${n} breadcrumb(s) now read from label()`)
  } else {
    console.log(`  ${file.split('/').pop()}: already using label()`)
  }
}

// 2. Remove `breadcrumbHome` from strings.mjs, with its comment.
const stringsPath = 'src/lib/strings.mjs'
const lines = readFileSync(stringsPath, 'utf8').split('\n')
const at = lines.findIndex((l) => /^ {2}breadcrumbHome:\s*\{/.test(l))
if (at < 0) {
  console.log('  strings.mjs: breadcrumbHome not present')
} else {
  let docAt = at
  while (docAt > 0 && !/^ {2}\/\*\*/.test(lines[docAt])) docAt--
  let closeAt = at
  while (closeAt < lines.length && !/^ {2}\},?$/.test(lines[closeAt])) closeAt++
  const out = [...lines.slice(0, docAt), ...lines.slice(closeAt + 1)]
  writeFileSync(stringsPath, out.join('\n'), 'utf8')
  console.log(`  strings.mjs: removed ${closeAt + 1 - docAt} lines of duplicate breadcrumb key`)
}

console.log('\n  remaining breadcrumb references:')
const check = ['src/pages/[locale]/[country]/[city]/[year]/[month].astro', 'src/pages/[locale]/accuracy.astro', 'src/pages/[locale]/404.astro']
for (const f of check) {
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (line.includes("label: 'Home'") || line.includes('breadcrumbHome') || line.includes('label(locale,')) {
      console.log(`    ${f.split('/').pop()}: ${line.trim()}`)
    }
  }
}