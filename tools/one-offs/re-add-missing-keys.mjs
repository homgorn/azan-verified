// Re-add the five keys an over-eager undo removed.
//
// `undo-corrupted-string-insert.mjs` walked backwards looking for a `/**` and swallowed 15
// keys instead of the 29 it meant to: the four locale-home `<head>` keys and eleven region
// and place keys. The undo's own `from` bound was wrong — it searched for any JSDoc opener
// rather than the one belonging to the inserted block — which is the same class of mistake
// as the insert it was undoing, in the opposite direction.
//
// Rather than repair the two scripts that caused it, this writes the five missing keys
// directly. It is written to be run once and is safe to run again.
//
// Run: node tools/one-offs/re-add-missing-keys.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
const lines = readFileSync(path, 'utf8').split('\n')
const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

const ADD = {
  regionChecked: {
    en: 'What has been checked here',
    ru: 'Что здесь проверено',
    tg: 'Ин дар куҷо санҷида шудааст',
    uz: 'Bu yerda nima tekshirilgan',
    ar: 'ما الذي جرى التحقق منه هنا'
  },
  regionCheckedBody: {
    en: '{verified} of {total} places sit within 25 km of a place whose times were compared against a published timetable. The other {rest} are computed for their own coordinates and timezone by the same method, and are not individually verified — each place page says which it is.',
    ru: '{verified} из {total} населённых пунктов находятся в пределах 25 км от места, время которого сверено с опубликованным расписанием. Остальные {rest} рассчитаны для своих координат и часового пояса тем же методом и индивидуально не проверены — страница каждого места говорит, что это за случай.',
    tg: '{verified} аз {total} маҳаллаҳо дар тавфи 25 км аз маҳалле ҳастанд, ки вақти он бо раёи нашршуда санҷида шудааст. Бокӣ {rest} барои координата ва вақти худи худ бо ҳамон усул ҳисоб карда шудаанд ва аниҳа санҷида нашудаанд — саҳифаи ҳар як маҳал мегӯяд, ки кадом аст.',
    uz: '{total} joydan {verified} tasi 25 km ichida joylashgan, uning vaqtlari nashr etilgan jadval bilan taqqoslangan. Qolgan {rest} tasi oʻz koordinatasi va vaqti boʻyicha xuddi shu usul bilan hisoblanadi va alohida tekshirilmagan — har bir joy sahifasi qaysi ekanini aytadi.',
    ar: 'يقع {verified} من أصل {total} موضعًا ضمن 25 كم من موضع قورنت أوقاته بجدول منشور. أما البقية، وعددها {rest}، فتُحسب لإحداثياتها وتوقيتها المحلي بالطريقة نفسها، ولم يتحقق منها فرديًا، وكل صفحة موضع تذكر أي نوع هي.'
  },
  regionSeats: {
    en: 'Administrative centres',
    ru: 'Административные центры',
    tg: 'Марказҳои ҳуқуқӣ',
    uz: 'Maʼmuriy markazlar',
    ar: 'المراكز الإدارية'
  },
  placePeople: {
    en: '{count} people',
    ru: '{count} жителей',
    tg: '{count} нафар',
    uz: '{count} kishi',
    ar: '{count} نسمة'
  },
  placeSeat: {
    en: 'seat of the division',
    ru: 'центр подразделения',
    tg: 'маркази таҳтимонот',
    uz: 'boʻlinma markazi',
    ar: 'مركز التقسيم'
  },
  placeSettlement: {
    en: 'settlement',
    ru: 'населённый пункт',
    tg: 'маҳалла',
    uz: 'joy',
    ar: 'موضع'
  },
  placeCheckedNearby: {
    en: 'checked nearby',
    ru: 'проверено рядом',
    tg: 'дар наздик санҷида шудааст',
    uz: 'yaqinida tekshirilgan',
    ar: 'جرى التحقق قريبًا'
  },
  regionOtherPlaces: {
    en: '{count} other places',
    ru: 'ещё {count} населённых пунктов',
    tg: 'боз {count} маҳаллаҳо',
    uz: 'yana {count} joy',
    ar: '{count} موضعًا آخر'
  },
  regionAllOf: {
    en: 'All of {country}',
    ru: 'Вся страна {country}',
    tg: 'Туфил {country}',
    uz: '{country}ning barchasi',
    ar: 'كل {country}'
  },
  regionAccuracyLink: {
    en: 'accuracy, per country',
    ru: 'точность по странам',
    tg: 'дақиқӣ бо мувофиқи давлатҳо',
    uz: 'davlatlar kesimidagi aniqlik',
    ar: 'الدقة لكل بلد'
  },
  regionAccuracyClause: {
    en: 'Against {records} published times in this country the worst field of a day averaged {mean} minutes.',
    ru: 'По {records} опубликованным временам этой страны худшее поле дня в среднем составило {mean} минуты.',
    tg: 'Аз рӯи {records} вақтҳои нашршудаи ин давлат бадтарин майдони як рӯз ба мувофинат {mean} дақиқа шуд.',
    uz: 'Mamlakatning {records} nashr etilgan vaqti boʻyicha bir kunlik eng yomon maydon oʻrtacha {mean} daqiqa boʻldi.',
    ar: 'مقابل {records} وقتًا منشورًا في هذا البلد، بلغ أسوأ حقل في اليوم {mean} دقيقة بالمعدل.'
  },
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

// Which of these are actually missing, decided by reading the file rather than by memory.
const present = new Set()
for (const l of lines) {
  const m = l.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
  if (m) present.add(m[1])
}
const todo = Object.keys(ADD).filter((k) => !present.has(k))
console.log(`  ${Object.keys(ADD).length} keys defined, ${todo.length} missing`)
if (!todo.length) {
  console.log('  nothing to do')
  process.exit(0)
}

// Self-check before writing: English function words in a non-English value, and the wrong
// script for the locale. Uzbek is Latin, so "must not be Latin" is not a rule that applies
// to it — the rule for `uz` is the inverse, and that is what caught two broken values last
// time.
const WORDS = new Set([
  'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'is', 'are', 'was',
  'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as', 'not', 'on', 'in', 'at',
  'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them', 'their', 'per', 'about', 'into',
  'over', 'under', 'one', 'two', 'all', 'each', 'every', 'places', 'place'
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
  }
}
if (bad.length) {
  console.log('  REFUSING to write:')
  for (const b of bad) console.log(`    ${b}`)
  process.exit(1)
}

// Insert after the last existing key rather than at a fixed offset. One multi-line string per
// key is wrong: `splice` does not flatten a nested array, and `join('\n')` then coerces it
// with commas. `flatMap` keeps each line an element of `lines`.
const lastKeyAt = lines.reduce((acc, l, i) => (/^ {2}[A-Za-z][A-Za-z0-9]*: *\{$/.test(l) ? i : acc), -1)
if (lastKeyAt < 0) {
  console.log('  REFUSING: no keys found to insert after')
  process.exit(1)
}
let close = lastKeyAt
while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

lines.splice(
  close + 1,
  0,
  '',
  '  // Re-added after `undo-corrupted-string-insert.mjs` walked back too far and removed 15',
  '  // keys it was not meant to touch. The values are the same translations; only their',
  '  // position in the file is later than the blocks above.',
  ...todo.flatMap((k) => [
    `  ${k}: {`,
    ...LOCALES.map((l, i) => `    ${l}: '${ADD[k][l]}'${i < LOCALES.length - 1 ? ',' : ''}`),
    '  },'
  ])
)

writeFileSync(path, lines.join('\n'), 'utf8')
console.log(`  wrote ${todo.length} keys`)

const { coverage, t } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}
console.log(`\n  ru regionAnswer: ${t('ru', 'regionAnswer', { places: 8, name: 'Абай', seats: 1, method: 'М', madhhab: 'ханафитский' })}`)
console.log(`  ru clause      : ${t('ru', 'regionAccuracyClause', { records: 3650, mean: 1.14 })}`)
console.log(`  ru home meta   : ${t('ru', 'homeMetaDescription', { places: 1642, countries: 5, languages: 5 }).slice(0, 90)}…`)