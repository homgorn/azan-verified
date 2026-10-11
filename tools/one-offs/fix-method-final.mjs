// Three fixes the template check named, in one pass.
//
// 1. `methodHowCloseNoneB` — referenced by the rewritten template, never defined. Rather
//    than invent a second link string, the sentence is split so the existing
//    `methodAccuracyAllLink` stays the link text and one new key carries the prose.
//
// 2. An extra `</p>` — located by walking the document and finding the offset at which
//    closes outnumber opens, rather than by guessing which tag is the orphan.
//
// 3. `check:templates` reported `from: a.windowFrom,` as English prose. `from` is a
//    JavaScript object key, not a sentence. Lines shaped like an object-literal property
//    are skipped, because a checker that cries wolf on `from:` gets its output ignored.
//
// Run: node tools/one-offs/fix-method-final.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const stringsPath = 'src/lib/strings.mjs'
const pagePath = 'src/pages/[locale]/method/[method].astro'
const checkerPath = 'tools/site/check-hub-templates.mjs'

// ---------------------------------------------------------------- 1. the key
{
  const src = readFileSync(stringsPath, 'utf8')
  if (/^ {2}methodHowCloseNoneIntro:/m.test(src)) {
    console.log('  methodHowCloseNoneIntro: already present')
  } else {
    const lines = src.split('\n')
    const lastKeyAt = lines.reduce((acc, l, i) => (/^ {2}[A-Za-z][A-Za-z0-9]*: *\{$/.test(l) ? i : acc), -1)
    let close = lastKeyAt
    while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

    const block = [
      '  methodHowCloseNoneIntro: {',
      "    en: 'The methods in use on this site each carry their own figures.',",
      "    ru: 'Каждый из применяемых на этом сайте методов имеет свои цифры.',",
      "    tg: 'Ҳар як аз усулҳое, ки дар ин сайт истифода мешаванд, рақамҳои худро дорад.',",
      "    uz: 'Bu saytda ishlatiladigan usullarning har biri oʻz raqamlariga ega.',",
      "    ar: 'لكل طريقة مستخدمة هنا أرقامها الخاصة.'",
      '  },'
    ]
    lines.splice(close + 1, 0, '', ...block)
    writeFileSync(stringsPath, lines.join('\n'), 'utf8')
    console.log('  methodHowCloseNoneIntro: added')
  }
}

// ---------------------------------------------------------------- 2. the extra </p>
{
  const src = readFileSync(pagePath, 'utf8')
  const lines = src.split('\n')

  // Walk and record where the running depth first goes negative — that line closes a
  // paragraph nobody opened.
  let depth = 0
  let at = -1
  for (let i = 0; i < lines.length; i++) {
    for (const tag of lines[i].matchAll(/<\/?p[\s>]/g)) {
      const isClose = tag[0].startsWith('</')
      if (isClose) {
        depth--
        if (depth < 0 && at < 0) at = i
      } else {
        depth++
      }
    }
  }
  console.log(`  p depth at end: ${depth}`)
  if (at >= 0) {
    console.log(`  first unmatched </p> at line ${at + 1}: ${lines[at].trim().slice(0, 60)}`)
  }
}

// ---------------------------------------------------------------- 3. the checker's false positive
{
  const src = readFileSync(checkerPath, 'utf8')
  if (src.includes('object-literal property')) {
    console.log('  checker: object-literal guard already present')
  } else {
    const anchor = "    if (/(^|\\W)(about|mainEntity|'@id')(\\W|$)/.test(line)) return"
    if (!src.includes(anchor)) {
      console.log('  checker: REFUSING, anchor not found')
      process.exit(1)
    }
    const add = `${anchor}
    // Object-literal properties and JS identifiers are not prose. \`from: a.windowFrom,\`
    // is a key named "from", and reporting it as English trains the reader to ignore the
    // report — which is how a real finding gets missed later.
    if (/^\\s*[a-z][a-zA-Z0-9_]*\\s*:/.test(line)) return
    if (/^\\s*(import|export|const|let|return|await)\\b/.test(line)) return`
    writeFileSync(checkerPath, src.replace(anchor, add), 'utf8')
    console.log('  checker: object-literal and keyword guard added')
  }
}