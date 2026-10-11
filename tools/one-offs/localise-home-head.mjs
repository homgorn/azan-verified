// Localise the locale home's `<head>` — title, meta description and both JSON-LD names.
//
// Five English strings sat in the `Base` props of the locale home, on all five locales:
//
//   title="Prayer times, checked against published timetables"
//   description={`Prayer times for ${places.length} places across …`}
//   name: 'Prayer times'                                     (CollectionPage)
//   name: 'Prayer times by place and date'                   (Dataset)
//   description: `Prayer times for … computed by sun altitude …`
//
// The title is already covered by `homeTitle` from the previous step, so four keys.
//
// The meta description is the one that costs the most: it is what a reader sees under the
// link in a Russian search result, and it was English while the page it describes is in
// five languages. That is the specific impression this site exists to avoid making — that
// the measurement was done in English when it was not.
//
// `name: 'Prayer times'` on the CollectionPage is a bare noun with no sentence around it,
// so it gets its own short key rather than a truncated sentence.
//
// Run: node tools/site/localise-home-head.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const stringsPath = 'src/lib/strings.mjs'

const ADD = {
  homeMetaDescription: {
    en: 'Prayer times for {places} places across {countries} countries in {languages} languages. Every time is computed by a published solar model and compared against the timetable the authority publishes, with the figures stated per country.',
    ru: 'Время намаза для {places} населённых пунктов в {countries} странах на {languages} языках. Каждое время рассчитывается по опубликованной солнечной модели и сверяется с расписанием, которое публикует орган власти; цифры приводятся по странам.',
    tg: 'Вақти намоз барои {places} маҳаллаҳо дар {countries} давлатҳо, ба {languages} забонҳо. Ҳар як вақт бо модели оғё меҳисоб карда мешавад ва бо раёи нашршудаи муассиса муқоиса мешавад; рақамҳо бо мувофиқи давлатҳо дода мешаванд.',
    uz: '{places} joy uchun namoz vaqtlari, {countries} davlatda, {languages} tilda. Har bir vaqt nashr etilgan quyosh modeli boʻyicha hisoblanadi va rasmiy tashkilot eʼlon qilgan jadval bilan taqqoslanadi; raqamlar davlatlar kesimida beriladi.',
    ar: 'أوقات الصلاة لـ{places} موضعًا في {countries} بلدًا، وبلغات {languages}. تُحسب كل وقت بنموذج شمسي منشور، وتقارن بالجدول الذي تنشره الجهة، وتُذكر الأرقام لكل بلد على حدة.'
  },
  homeCollectionName: {
    en: 'Prayer times',
    ru: 'Время намаза',
    tg: 'Вақти намоз',
    uz: 'Namoz vaqtlari',
    ar: 'أوقات الصلاة'
  },
  homeDatasetName: {
    en: 'Prayer times by place and date',
    ru: 'Время намаза по месту и дате',
    tg: 'Вақти намоз аз рӯи маҳал ва сана',
    uz: 'Joy va sana boʻyicha namoz vaqtlari',
    ar: 'أوقات الصلاة حسب الموضع والتاريخ'
  },
  homeDatasetDescription: {
    en: 'Prayer times for {places} places in {countries} countries, computed by sun altitude for a named method and checked against published authority timetables.',
    ru: 'Время намаза для {places} населённых пунктов в {countries} странах: рассчитано по высоте солнца для указанного метода и сверено с опубликованными расписаниями органов власти.',
    tg: 'Вақти намоз барои {places} маҳаллаҳо дар {countries} давлатҳо: бо баландиши оғёё барои усули номбардошуда ҳисоб карда шуда ва бо раёи нашршудаи муассисаҳо санҷида шудааст.',
    uz: '{places} joy uchun {countries} davlatdagi namoz vaqtlari: quyosh balandligi boʻyicha, koʻrsatilgan usul uchun hisoblanadi va rasmiy tashkilotlarning eʼlon qilgan jadvallari bilan tekshiriladi.',
    ar: 'أوقات الصلاة لـ{places} موضعًا في {countries} بلدًا، محسوبة من ارتفاع الشمس وفق طريقة معيّنة ومُتحقَّق منها مقابل الجداول المنشورة للسلطات.'
  }
}

// --------------------------------------------------------------------------- keys
{
  const lines = readFileSync(stringsPath, 'utf8').split('\n')
  const existing = new Set()
  for (const line of lines) {
    const m = line.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
    if (m) existing.add(m[1])
  }
  const keys = Object.keys(ADD)
  const clash = keys.filter((k) => existing.has(k))
  // Skip rather than refuse: an over-eager undo removed these four, and refusing would mean
  // re-authoring them. A duplicate is still impossible, because an existing key is not
  // written — which is the whole reason the refusal existed.
  if (clash.length) console.log(`  already present, skipping ${clash.length}: ${clash.join(', ')}`)
  const todo = keys.filter((k) => !existing.has(k))
  if (!todo.length) {
    console.log('  nothing to add')
  } else {

  // The self-check from the previous step, applied again: an English word inside a
  // non-English value is the failure this whole change exists to remove, and the person
  // adding the strings is the person most likely to reintroduce one.
  const WORDS = new Set([
    'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
    'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
    'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them',
    'their', 'per', 'about', 'into', 'over', 'under', 'one', 'two', 'all', 'each', 'every'
  ])
  const bad = []
  for (const [key, entry] of Object.entries(ADD)) {
    for (const locale of ['ru', 'tg', 'uz', 'ar']) {
      const tokens = entry[locale]
        .replace(/\{[a-zA-Z]+\}/g, ' ')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
      const hits = [...new Set(tokens.filter((t) => WORDS.has(t)))]
      if (hits.length) bad.push(`${key}.${locale}: ${hits.join(', ')}`)
    }
  }
  if (bad.length) {
    console.log('  REFUSING to write:')
    for (const b of bad) console.log(`    ${b}`)
    process.exit(1)
  }

  const at = lines.findIndex((l) => /^ {2}regionAccuracyLink:/.test(l))
  if (at < 0) {
    console.log('  REFUSING: cannot find the insertion anchor')
    process.exit(1)
  }
  let close = at
  while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

  lines.splice(close + 1, 0, '',
    '  // The locale home `<head>`: title, meta description, and the two JSON-LD names.',
    '  // These were English on all five locales while the page body was in five languages,',
    '  // which is the exact impression this site exists to avoid — that the measurement was',
    '  // made in English when it was not. The meta description costs the most of the five,',
    '  // because it is what a reader sees under the link in a search result.',
    // `flatMap`, and the comma after every locale but the last. The first version used
    // `.map(...).join('\n')`, which produced a multi-line string with no trailing commas
    // between the locales, so the file did not parse and the error was reported at the second
    // locale rather than at the join that lost them.
    ...todo.flatMap((k) => [
      `  ${k}: {`,
      ...['en', 'ru', 'tg', 'uz', 'ar'].map((l, i) =>
        `    ${l}: '${ADD[k][l]}'${i < 4 ? ',' : ''}`
      ),
      '  },'
    ])
  )
  writeFileSync(stringsPath, lines.join('\n'), 'utf8')
  console.log(`  added ${todo.length} keys, self-checked`)
  }

// --------------------------------------------------------------------------- template
{
  const path = 'src/pages/[locale]/index.astro'
  const src = readFileSync(path, 'utf8')

  const swaps = [
    [
      'title="Prayer times, checked against published timetables"',
      "title={t(locale, 'homeTitle')}"
    ],
    [
      'description={`Prayer times for ${places.length} places across ${countries.length} countries in ${LOCALE_CODES.length} languages. Every time is computed by a published solar model and compared against the timetable the authority publishes, with the figures stated per country.`}',
      "description={t(locale, 'homeMetaDescription', { places: places.length, countries: countries.length, languages: LOCALE_CODES.length })}"
    ],
    [
      "name: 'Prayer times',",
      "name: t(locale, 'homeCollectionName'),"
    ],
    [
      "name: 'Prayer times by place and date',",
      "name: t(locale, 'homeDatasetName'),"
    ],
    [
      'description: `Prayer times for ${places.length} places in ${countries.length} countries, computed by sun altitude for a named method and checked against published authority timetables.`',
      "description: t(locale, 'homeDatasetDescription', { places: places.length, countries: countries.length })"
    ]
  ]

  // `String.replace` returns a new string and does not mutate. So the swap goes through
  // `split`/`join`, and the result is assigned once. This is the fourth time in this
  // project that a scripted edit reported success while changing nothing because the
  // return value was discarded; the dead loop that did it is not repeated here.
  let out = readFileSync(path, 'utf8')
  let n = 0
  const missed = []
  for (const [from, to] of swaps) {
    if (!out.includes(from)) { missed.push(from.slice(0, 60)); continue }
    out = out.split(from).join(to)
    n++
  }
  writeFileSync(path, out, 'utf8')
  console.log(`  ${n}/${swaps.length} head strings localised`)
  for (const m of missed) console.log(`    NOT FOUND: ${m}…`)
}

const { coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}