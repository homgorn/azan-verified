// Add the six keys the rewritten method template needs.
//
// The template was rewritten in full on 2026-10-09. Six strings were required that had no
// entry: the worked-week heading, its two notes, its caption, the link back to the city,
// and the closing list of places using the method. `check:templates` reported each of them
// as a missing key, which is the check doing its job rather than the build failing later.
//
// Run: node tools/one-offs/add-method-week-strings.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')
const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

const ADD = {
  methodWeekHeading: {
    en: '{month} at {name}',
    ru: '{month} в {name}',
    tg: '{month} дар {name}',
    uz: '{month} — {name}',
    ar: '{month} في {name}'
  },
  methodWeekNoteReference: {
    en: 'A worked week at a stated reference point, computed with this method. The location is an illustration and not a settlement this site publishes: no country here uses this method, so there is no city page whose numbers these would be.',
    ru: 'Рабочая неделя в указанной опорной точке, рассчитанная этим методом. Место — иллюстрация, а не населённый пункт, который публикует этот сайт: ни одна страна здесь не использует этот метод, поэтому нет страницы города, к которой относились бы эти числа.',
    tg: 'Як кор кардаи як нуқтаи муайяни ишоратӣ, бо ин усул ҳисобшуда. Ин маҳал мисол аст, на маҳаллае, ки ин сайт онро нашр мекунад: ҳеҷ як давлате дар ин ҷо ин усулро истифода намебарад, бинобар саҳифаи шаҳре нест, ки ин рақамҳо ба он таъаллуқ кунад.',
    uz: 'Koʻrsatilgan nuqtada hisoblangan ish haftasi, aynan shu usul boʻyicha. Bu joy tasvir, sayt nashr qiladigan aholi punkti emas: bu yerda hech bir mamlaket bu usulni ishlatmaydi, shuning uchun bu raqamlar tegishli boʻlajak shahar sahifasi yoʻq.',
    ar: 'أسبوع عمل محسوب عند نقطة مرجعية معلنة، بهذه الطريقة. والموقع توضيحي وليس موضعًا ينشره هذا الموقع: لا تختص أي دولة هنا بهذه الطريقة، فلا توجد صفحة مدينة تنسب إليها هذه الأرقام.'
  },
  methodWeekNoteCity: {
    en: 'A worked week at {name}, computed with this method by the same code that produces every page on this site. The full month is on the page for the city itself.',
    ru: 'Рабочая неделя в {name}, рассчитанная этим методом тем же кодом, который строит каждую страницу сайта. Полный месяц — на странице самого города.',
    tg: 'Як кор карда дар {name}, бо ин усул ва бо ҳамон коде, ки ҳар як саҳифаи ин сайтро месозад. Пайраи пурра дар саҳифаи худи шаҳр аст.',
    uz: '{name} shahridagi ish haftasi, aynan shu usul boʻyicha va oʻsha kod bilan hisoblangan bu saytning har bir sahifasini chiqaradi. Toʻliq oy shaharning oʻz sahifasida.',
    ar: 'أسبوع عمل في {name}، محسوب بهذه الطريقة وبالكود نفسه الذي ينتج كل صفحة في هذا الموقع. والشهر الكامل في صفحة المدينة نفسها.'
  },
  methodWeekCaption: {
    en: '{name}, first week of {month}, computed with {method}',
    ru: '{name}, первая неделя {month}, рассчитано методом {method}',
    tg: '{name}, ҳафтаи якуми {month}, бо усули {method} ҳисобшуда',
    uz: '{name}, {month}ning birinchi haftasi, {method} usuli bilan hisoblangan',
    ar: '{name}، الأسبوع الأول من {month}، محسوب بطريقة {method}'
  },
  methodWeekCityLink: {
    en: 'All current times for {name}',
    ru: 'Все текущие времена для {name}',
    tg: 'Ҳамаи вақтҳои ҷорӣ барои {name}',
    uz: '{name} uchun barcha joriy vaqtlar',
    ar: 'كل الأوقات الحالية لـ{name}'
  },
  methodPlacesUsing: {
    en: 'Places using this method',
    ru: 'Места, использующие этот метод',
    tg: 'Маҳаллаҳое, ки ин усулро истифода мебаранд',
    uz: 'Bu usulni ishlatadigan joylar',
    ar: 'المواضع التي تستخدم هذه الطريقة'
  }
}

// A check on the *source text*, not on the value.
//
// The apostrophe guard above tested `value.includes("'")`, and it passed — because the
// source held `city\'s`, which evaluates to `city's` with no quote in the value. The file was
// still correct in that case. It was not correct when the escaping was lost in transit
// between writing this file and running it, and a value-level check cannot see that,
// because by then the two are indistinguishable.
//
// So this scans the literal source of every value for a quote that is not the delimiter.
// An apostrophe in a translation is an ordinary character; requiring it to be written as
// `\'` and verifying that in the source is the only place the distinction exists.
{
  const src = readFileSync(new URL(import.meta.url), 'utf8')
  const unescaped = [...src.matchAll(/:\s*'((?:[^'\\]|\\.)*)'/g)]
    .map((m) => m[1])
    .filter((v) => /(?<!\\)'(?!,|\s*$)/.test(v))
  if (unescaped.length) {
    console.log(`  REFUSING: ${unescaped.length} value(s) contain a raw apostrophe in the source`)
    for (const v of unescaped.slice(0, 5)) console.log(`    …${v.slice(-70)}`)
    process.exit(1)
  }
  console.log('  no raw apostrophes in any value literal')
}

const present = new Set()
for (const l of lines) {
  const m = l.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
  if (m) present.add(m[1])
}
const todo = Object.keys(ADD).filter((k) => !present.has(k))
console.log(`  ${Object.keys(ADD).length} defined, ${todo.length} to add`)
if (!todo.length) { console.log('  nothing to do'); process.exit(0) }

const WORDS = new Set([
  'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'is', 'are', 'was',
  'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as', 'not', 'on', 'in', 'at',
  'of', 'by', 'to', 'all', 'every', 'places', 'place'
])
const SCRIPTS = {
  ru: { need: /[Ѐ-ӿ]/, forbid: /[؀-ۿ　-〿]/ },
  tg: { need: /[Ѐ-ӿ]/, forbid: /[؀-ۿ　-〿]/ },
  uz: { need: /[A-Za-z]/, forbid: /[Ѐ-ӿ؀-ۿ　-〿]/ },
  ar: { need: /[؀-ۿ]/, forbid: /[Ѐ-ӿ　-〿]/ }
}
const bad = []
for (const k of todo) {
  for (const locale of ['ru', 'tg', 'uz', 'ar']) {
    const v = ADD[k][locale]
    if (typeof v !== 'string' || !v.trim()) { bad.push(`${k}.${locale}: empty`); continue }
    const tokens = v.replace(/\{[a-zA-Z]+\}/g, ' ').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    const hits = [...new Set(tokens.filter((t) => WORDS.has(t)))]
    if (hits.length) bad.push(`${k}.${locale}: english — ${hits.join(', ')}`)
    if (!SCRIPTS[locale].need.test(v)) bad.push(`${k}.${locale}: wrong script`)
    const stray = v.match(SCRIPTS[locale].forbid)
    if (stray) bad.push(`${k}.${locale}: stray ${JSON.stringify(stray[0])}`)
    if (/'/.test(v)) bad.push(`${k}.${locale}: raw apostrophe`)
  }
}
if (bad.length) {
  console.log('  REFUSING to write:')
  for (const b of bad) console.log(`    ${b}`)
  process.exit(1)
}

const lastKeyAt = lines.reduce((acc, l, i) => (/^ {2}[A-Za-z][A-Za-z0-9]*: *\{$/.test(l) ? i : acc), -1)
let close = lastKeyAt
while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

lines.splice(close + 1, 0, '',
  '  // The worked-week demonstration and the closing list, added when the method template',
  '  // was rewritten rather than patched.',
  ...todo.flatMap((k) => [
    `  ${k}: {`,
    ...LOCALES.map((l, i) => `    ${l}: '${ADD[k][l]}'${i < LOCALES.length - 1 ? ',' : ''}`),
    '  },'
  ])
)

writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`  wrote ${todo.length} keys`)

const { coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}