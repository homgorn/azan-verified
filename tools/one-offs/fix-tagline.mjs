// Move the `tagline` string into the STRINGS object.
//
// It was inserted after `return out` inside `coverage()` — the anchor was "the last line
// that is exactly `}`", which in this file is a function's closing brace and not the end
// of the object. Two more symptoms of the same edit, both worth naming because they are
// the ordinary failure modes of a scripted text edit:
//
//   * a PowerShell expandable here-string ate the backticks in the doc comment, because
//     a backtick is its escape character. Non-ASCII survived, ASCII punctuation did not.
//   * the result was not a syntax error at the insertion point — it was one *later*, at
//     `evidenceVerifiedNearby`, because the missing comma belonged to a different object.
//     A syntax error whose message names a string three hundred lines away from the edit
//     is why this file exists rather than being fixed by hand again.
//
// Run: node tools/site/fix-tagline.mjs   (one-off; safe to delete after)

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
let src = readFileSync(path, 'utf8')

// 1. Remove the misplaced block: from its doc comment through the `},}` that swallowed
//    the object brace.
const badStart = src.indexOf('/**\n     * The tagline under the wordmark')
const badEnd = src.indexOf('},}', badStart)
if (badStart < 0 || badEnd < 0) {
  console.log('nothing to move — the block is already where it belongs')
} else {
  src = src.slice(0, badStart) + src.slice(badEnd + '},}'.length)
  console.log('removed the block from inside coverage()')
}

// 2. Put it in the object: immediately before the `}` that closes STRINGS, which is the
//    one directly above the doc comment for `t()`.
const TAGLINE = `  /**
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
  }
`

const anchor = '/**\n * One string, in one language.'
const at = src.indexOf(anchor)
if (at < 0) {
  console.error('cannot find the doc comment for t() — refusing to guess where STRINGS ends')
  process.exit(1)
}
// Walk back from the anchor over the blank line and the object's closing brace.
const before = src.slice(0, at)
const close = before.lastIndexOf('}')
if (close < 0) {
  console.error('cannot find the closing brace of STRINGS')
  process.exit(1)
}

src =
  src.slice(0, close) +
  TAGLINE +
  src.slice(close)

writeFileSync(path, src, 'utf8')
console.log('tagline inserted at the end of STRINGS')
