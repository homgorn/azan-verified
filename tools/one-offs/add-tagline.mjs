// Add the `tagline` string to STRINGS, by brace-matching from its opening brace.
//
// Four attempts at this edit failed, all of them from guessing where the object ended:
// twice from an off-by-one in a PowerShell string index, once from a `.Replace(a,b,1)`
// call that is Python syntax and silently produced an empty array, and once from a
// here-string that ate the backticks in a doc comment. Every one of them produced a file
// that failed to parse at a line far from the edit.
//
// So: count braces from `const STRINGS = {` and insert immediately before its true
// closing brace. Nothing is retyped except the five new strings, and they are checked
// against the file afterwards by importing it.
//
// Run: node tools/site/add-tagline.mjs   (one-off; safe to delete after)

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
let src = readFileSync(path, 'utf8')

if (/^\s*tagline:\s*\{/m.test(src)) {
  console.log('tagline is already present')
  process.exit(0)
}

const open = src.indexOf('const STRINGS = {')
if (open < 0) throw new Error('cannot find `const STRINGS = {`')
const openBrace = src.indexOf('{', open)

// Brace-match, skipping comments and string literals. A brace inside a comment or a
// quoted string would otherwise move the count, and this file has both in quantity.
let depth = 0
let closeAt = -1
for (let i = openBrace; i < src.length; i++) {
  const c = src[i]
  if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue }
  if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue }
  if (c === "'" || c === '"' || c === '`') {
    const quote = c
    i++
    while (i < src.length && src[i] !== quote) {
      if (src[i] === '\\') i++
      i++
    }
    continue
  }
  if (c === '{') depth++
  else if (c === '}') {
    depth--
    if (depth === 0) { closeAt = i; break }
  }
}
if (closeAt < 0) throw new Error('cannot find the closing brace of STRINGS')

// Insert before the closing brace, on its own line, with a blank line before it.
const before = src.slice(0, closeAt).replace(/\s*$/, '\n')
const after = src.slice(closeAt)

const BLOCK = `
  /**
   * The tagline under the wordmark, in the header of every page.
   *
   * It was \`SITE_TAGLINE\` — one English string from \`site.config.mjs\` — on all five
   * locales. The header is the first and most-repeated piece of text on every one of the
   * 17,122 pages, so this was the most visible untranslated string on the site, and it
   * sat directly above a fully translated page.
   *
   * Kept short on purpose. It sits under the brand at every viewport width including a
   * 390px phone, so a second sentence here costs a line wrap on most pages in order to
   * say what the first one already says.
   */
  tagline: {
    en: 'Prayer times checked against published authority timetables',
    ru: 'Время намаза, сверенное с опубликованными расписаниями',
    tg: 'Вақти намоз, ки бо рӯйхатҳои нашршуда санҷида шудааст',
    uz: 'Nashr etilgan rasmiy jadvallar bilan solishtirilgan namoz vaqtlari',
    ar: 'أوقات صلاة مُقارَنة بالجداول المنشورة'
  },
`

src = before + BLOCK + after
writeFileSync(path, src, 'utf8')
console.log(`tagline inserted before the closing brace at offset ${closeAt}`)
