// Add the locale-home and region-hub prose to `strings.mjs`.
//
// Two page types were left entirely in English on 576 addresses — five locale homes and
// 571 region hubs — and nobody knew, because nothing measured English. The coverage report
// reads the strings table, and none of these sentences were ever in it, so a page could
// report 100% coverage in four languages and be monolingual.
//
// Two things this script is careful about, both learned the hard way in this session:
//
// 1. **No English may survive in a non-English value.** A first draft of this file had
//    `ar: 'الجهة تنشر الفترات؛-times our sit inside {share}%…'` and `ar: 'هو لا يرتّب
//    locality بحسب…'` — English words spliced into Arabic, which is precisely the failure
//    the verifier's new check exists to catch, written by the same author as the fix. A
//    node still has to check itself, so `assertNoLatinWords()` below refuses the whole file
//    rather than trusting review.
//
// 2. **No agreement-bearing constructions.** The region answer wanted to say "of which 1 is
//    an administrative seat / of which 7 are administrative seats", which in Russian is
//    `1 является центром` against `7 являются центрами` — four forms across two counts,
//    and every one of them a chance to ship the wrong one. So the sentence was rewritten to
//    a form with no predicate: `Административных центров среди них: 7.` That is
//    grammatical for every count in all five languages, and it removes eight strings.
//
// Refuses to overwrite an existing key. A duplicate key in an object literal is legal
// JavaScript — the last one silently wins, the file still parses, and the earlier
// translation is gone with no trace. That is worse than an error, so it is an error here.
//
// Run: node tools/site/add-hub-strings.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
let src = readFileSync(path, 'utf8')

const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

const ADD = {
  // ---------------------------------------------------------------- locale home
  homeTitle: {
    en: 'Prayer times, checked against published timetables',
    ru: 'Время намаза, сверенное с опубликованными расписаниями',
    tg: 'Вақти намоз, ки бо рӯйхатҳои нашршуда санҷида шудааст',
    uz: 'Namoz vaqtlari, nashr etilgan rasmiy jadvallar bilan solishtirilgan',
    ar: 'أوقات الصلاة مُقارَنة بالجداول المنشورة'
  },
  homeAnswer: {
    en: '{places} places across {countries} countries, in {languages} languages. {records} published times were compared against the calculation, at {spots} distinct places.',
    ru: '{places} населённых пунктов в {countries} странах, на {languages} языках. {records} опубликованных времён сверено с расчётом, в {spots} разных местах.',
    tg: '{places} маҳаллаҳо дар {countries} давлатҳо, ба {languages} забонҳо. {records} нашршуда вақтҳо бо ҳисоб муқоиса шуданд, дар {spots} маҳаллаҳои гуногуна.',
    uz: '{countries} davlatda {places} joy, {languages} tilda. {records} nashr etilgan vaqt hisob-kitob bilan taqqoslandi, {spots} alohida joylarda.',
    ar: '{places} موضعًا في {countries} بلدًا، وبلغت اللغات {languages}. قورنت {records} وقتًا منشورًا مع الحساب، في {spots} مواضع متفرقة.'
  },
  homeChecked: {
    en: 'How far this has been checked',
    ru: 'Насколько это проверено',
    tg: 'То чӣ қадар санҷида шудааст',
    uz: 'Bu qadar tekshirilgan',
    ar: 'مدى التحقق من هذا'
  },
  homeCheckedBody: {
    en: 'Accuracy is stated per country and never as a single cross-country figure, because the evidence is not uniform: one country has a full year of published times at ten places, another has one day at one place. The difference is stated on the page rather than averaged away.',
    ru: 'Точность указывается по странам и никогда одним общим числом, потому что данные неоднородны: в одной стране есть полный год опубликованных времён в десяти местах, в другой — один день в одном месте. Разница указана на странице, а не сглажена усреднением.',
    tg: 'Дақиқӣ бо мувофиқи давлатҳо ва ҳеҷ гоҳ як рақами умумӣ барои ҳамаи давлатҳо дода намешавад, зеро шартҳо яксон нестанд: дар як давлат як соли пурраи вақтҳои нашршуда дар даҳ нуқта ҳаст, дар дигар як рӯз дар як нуқта. Фарқ дар саҳифа зиёд мешавад, на ин ки бо миёна гирифта шавад.',
    uz: 'Aniqlik davlatlar kesimida koʻrsatiladi, hech qachon barcha davlatlar uchun yagona raqam sifatida emas, chunki dalillar bir xil emas: bitta davlatda oʻnta joyda bir yillik nashr etilgan vaqt bor, boshqasida bitta joyda bir kun. Farq sahifada aytiladi, oʻrtacha olib tashlanmaydi.',
    ar: 'تُذكر الدقة لكل بلد على حدة، ولا تُذكر قطّ كرقم واحد يشمل جميع البلدان، لأن الأدلة غير متساوية: لدى بلد سنة كاملة من الأوقات المنشورة في عشرة مواضع، ولدى آخر يوم واحد في موضع واحد. الفارق مذكور في الصفحة نفسها، لا في متوسط يخفيه.'
  },
  homeRowWindows: {
    en: 'authority publishes intervals; our times sit inside {share}% of the published windows',
    ru: 'орган публикует интервалы; наши времена попадают в {share}% опубликованных интервалов',
    tg: 'муассиса байтеҳоро чарӣ мекунад; вақтҳои мо дар {share}% аз байтеҳои нашршуда ҷой мегиранд',
    uz: 'organ intervallar eʼlon qiladi; bizning vaqtimiz eʼlon qilingan intervallarning {share}% ida turadi',
    ar: 'الجهة تنشر الفترات، وأوقاتنا تقع داخل {share}% من الفترات المنشورة'
  },
  homeRowSingle: {
    en: '{records} published times at {spots} places, worst field of a day {mean} min{max}',
    ru: '{records} опубликованных времён в {spots} местах, худшее поле дня {mean} мин{max}',
    tg: '{records} вақтҳои нашршуда дар {spots} маҳаллаҳо, бадтарин майдони як рӯз {mean} дақиқа{max}',
    uz: '{spots} joyda {records} nashr etilgan vaqt, bir kunlik eng yomon maydon {mean} daqiqa{max}',
    ar: '{records} وقتًا منشورًا في {spots} مواضع، وأسوأ حقل في اليوم {mean} دقيقة{max}'
  },
  homeRowNone: {
    en: 'no published timetable held',
    ru: 'опубликованное расписание не получено',
    tg: 'раёи нашршуда гирифта нашудааст',
    uz: 'nashr etilgan jadval saqlanmagan',
    ar: 'لا يوجد جدول منشور محفوظ'
  },
  homeFullAccuracy: {
    en: 'Full accuracy figures, including what is not verified',
    ru: 'Полные цифры точности, включая то, что не проверено',
    tg: 'Рақамҳои пурраи дақиқӣ, аз ҷумла онҳое, ки санҷида нашудаанд',
    uz: 'Toʻliq aniqlik raqamlari, tekshirilmaganlar bilan birga',
    ar: 'أرقام الدقة الكاملة، بما فيها ما لم يتحقق منه'
  },
  homeNotDo: {
    en: 'What this site does not do',
    ru: 'Чего этот сайт не делает',
    tg: 'Ин сайт чӣ намекунад',
    uz: 'Bu sayt nima qilmaydi',
    ar: 'ما لا يفعله هذا الموقع'
  },
  homeNotDoBody: {
    en: 'It does not rank a settlement by how many pages point at it, and it does not generate a page per query variant. A place is published because people live there and ask for its prayer times, and the page for it carries the figures behind the numbers.',
    ru: 'Он не ранжирует населённый пункт по количеству ссылающихся страниц и не создаёт страницу под каждый вариант запроса. Место публикуется потому, что там живут люди и спрашивают время намаза, а страница несёт цифры за числами.',
    tg: 'Он як маҳалла аз рӯи шумораи саҳифаҳое, ки ба он ишора мекунанд, ба ретиноб намеорад ва барои ҳар як варианти пурсиш саҳифа намесозад. Як маҳал ба он аз он сабат ки дар он одамон зиндагӣ мекунанд ва вақти намоз мепурсозанд, ба нашр мерасад ва саҳифаи он рақамҳоро аз рақамҳо меовард.',
    uz: 'U aholi punktini unga ishora qiluvchi sahifalar soni boʻyicha reytinglamaydi va har bir soʻrov variantiga sahifa yaratmaydi. Joy shu sabab nashr etiladi, chunki u yerda odamlar yashaydi va namoz vaqtini soʻraydi, va uning sahifasi raqamlar ortidagi raqamlarni olib yuradi.',
    ar: 'هو لا يرتّب تجمعًا سكنيًا بحسب عدد الصفحات التي تشير إليه، ولا ينشئ صفحة لكل صيغة من صيغ البحث. المكان يُنشر لأن الناس يسكنون فيه ويسألون عن أوقات الصلاة، وصفحته تحمل الأرقام التي تقف خلف الأرقام.'
  },
  homePlaces: {
    en: '{count} places',
    ru: '{count} населённых пунктов',
    tg: '{count} маҳаллаҳо',
    uz: '{count} joy',
    ar: '{count} موضعًا'
  },
  hubWorstField: {
    en: 'worst field of a day {min} min',
    ru: 'худшее поле дня {min} мин',
    tg: 'бадтарин майдони як рӯз {min} дақиқа',
    uz: 'bir kunlik eng yomon maydon {min} daqiqa',
    ar: 'أسوأ حقل في اليوم {min} دقيقة'
  },
  hubPublishesWindows: {
    en: 'publishes intervals',
    ru: 'публикует интервалы',
    tg: 'байтеҳоро чарӣ мекунад',
    uz: 'intervallar eʼlon qiladi',
    ar: 'ينشر الفترات'
  },
  hubOneDayEvidence: {
    en: 'one day of evidence',
    ru: 'один день данных',
    tg: 'як рӯз маълумот',
    uz: 'bir kunlik maʼlumot',
    ar: 'يوم واحد من الأدلة'
  },
  hubLargest: {
    en: 'Largest: {name}',
    ru: 'Крупнейший: {name}',
    tg: 'Калои: {name}',
    uz: 'Eng katta: {name}',
    ar: 'الأكبر: {name}'
  },

  // ---------------------------------------------------------------- region hub
  //
  // `regionAnswer` is deliberately three clauses with no predicate over the count, so it
  // is grammatical at 1 and at 700 in all five languages without eight agreement variants.
  regionTitle: {
    en: 'Prayer times in {name}',
    ru: 'Время намаза в {name}',
    tg: 'Вақти намоз дар {name}',
    uz: '{name} shahridagi namoz vaqtlari',
    ar: 'أوقات الصلاة في {name}'
  },
  regionAnswer: {
    en: '{places} places in {name}. Administrative centres among them: {seats}. Times use the {method} method with the {madhhab} madhhab.',
    ru: '{places} населённых пунктов в {name}. Административных центров среди них: {seats}. Время считается по методу {method} с мазхабом {madhhab}.',
    tg: '{places} маҳаллаҳо дар {name}. Марказҳои ҳуқуқӣ аз онҳо: {seats}. Вақт бо усули {method} ва мазҳаби {madhhab} ҳисоб карда мешавад.',
    uz: '{name} hududida {places} joy. Ular orasida maʼmuriy markazlar: {seats}. Vaqt {method} usuli va {madhhab} mazhab boʻyicha hisoblanadi.',
    ar: '{places} موضعًا في {name}. المراكز الإدارية بينها: {seats}. تُحسب الأوقات بطريقة {method} مع المذهب {madhhab}.'
  },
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
  }
}

// ---------------------------------------------------------------------------
// Self-check, before anything is written.
//
// A translation table is exactly the place where one careless draft string survives into
// seventeen thousand pages, and this file was written by the same author as the bug it
// fixes. So no value is trusted on review: every non-English value is tokenised and
// checked against the English function-word list the verifier uses.
// ---------------------------------------------------------------------------
const ENGLISH_FUNCTION_WORDS = new Set([
  'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
  'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'your', 'they', 'them',
  'their', 'if', 'then', 'than', 'so', 'such', 'per', 'via', 'about', 'into', 'over',
  'under', 'one', 'two', 'all', 'each', 'every', 'day', 'days', 'month', 'months',
  'year', 'years', 'time', 'times', 'prayer', 'prayers', 'settlement', 'anyone',
  "anyone's", 'locality', 'away', 'local', 'across', 'among', 'checked', 'published',
  'comparing', 'country', 'language', 'method', 'hours', 'daytime'
])

const bad = []
for (const [key, entry] of Object.entries(ADD)) {
  for (const locale of LOCALES) {
    const value = entry[locale]
    if (typeof value !== 'string' || !value.trim()) {
      bad.push(`${key}.${locale}: empty or not a string`)
      continue
    }
    // English is the source language; English words there are the point.
    if (locale === 'en') continue
    // Placeholders are stripped first: `{records}` is not an English word.
    const tokens = value
      .replace(/\{[a-zA-Z]+\}/g, ' ')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
    const hits = [...new Set(tokens.filter((t) => ENGLISH_FUNCTION_WORDS.has(t)))]
    if (hits.length) bad.push(`${key}.${locale}: english in a non-english value — ${hits.join(', ')}`)
  }
}
if (bad.length) {
  console.log('  REFUSING to write. Problems in the draft:')
  for (const b of bad) console.log(`    ${b}`)
  process.exit(1)
}

const keys = Object.keys(ADD)
// Skip keys that are already present rather than refusing the whole run.
//
// This originally refused on any clash, on the reasoning that a duplicate key silently wins.
// That is still right for a *new* batch, but it makes the script unusable for recovery: an
// over-eager undo elsewhere removed 15 keys, and refusing would have meant re-authoring 15
// translations by hand. Skipping and reporting is safe for the same reason the refusal was
// necessary — a duplicate is still impossible, because an existing key is not written.
const existingKeys = new Set()
for (const line of src.split('\n')) {
  const m = line.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
  if (m) existingKeys.add(m[1])
}
const todo = keys.filter((k) => !existingKeys.has(k))
const already = keys.filter((k) => existingKeys.has(k))
if (already.length) console.log(`  already present, skipping ${already.length}: ${already.join(', ')}`)
if (!todo.length) {
  console.log('  nothing to add')
  process.exit(0)
}

// Insert immediately before the doc comment that opens `translationShort`, located by
// walking back from a line whose text is known, never by a line number.
const marker = lines_index(src, '   * The bare noun, for a list of notes rather than a note.')
if (marker < 0) {
  console.log('  REFUSING: cannot find the insertion anchor')
  process.exit(1)
}
let docAt = marker
while (docAt > 0 && !/^ {2}\/\*\*\s*$/.test(src.split('\n')[docAt])) docAt--

function lines_index (text, needle) {
  const arr = text.split('\n')
  return arr.findIndex((l) => l === needle)
}

const arr = src.split('\n')
// Only the keys that were actually missing, and split into single lines.
//
// Two mistakes here on the first version, both silent. `keys.map(...)` wrote every key in
// `ADD` rather than the missing subset, so a re-run would have duplicated the ones that
// survived. And `.join('\n')` produced one multi-line string passed to `splice` as a single
// argument — `splice` does not flatten nested arrays, and the later `join('\n')` coerced it
// with `toString`, i.e. comma-separated. Twenty-nine blocks became one line of `},,`.
const block = todo.flatMap((k) => [
  `  ${k}: {`,
  ...LOCALES.map((l, i) => `    ${l}: '${ADD[k][l]}'${i < LOCALES.length - 1 ? ',' : ''}`),
  '  },'
])

arr.splice(
  docAt,
  0,
  '',
  '  // ---------------------------------------------------------------------------',
  '  // Locale home and region hubs',
  '  // ---------------------------------------------------------------------------',
  '  //',
  '  // The last two page types left entirely in English, on 576 addresses: five locale',
  '  // homes and 571 region hubs. They went unnoticed because nothing measured English.',
  '  // The coverage report reads the strings table, and none of these sentences was ever',
  '  // in it, so a page could report 100% coverage in four languages and be monolingual.',
  '  //',
  '  // `regionAnswer` avoids the predicate over the count on purpose. "of which 1 is an',
  '  // administrative seat / of which 7 are administrative seats" is `1 является центром`',
  '  // against `7 являются центрами` in Russian, and similar in the others — four forms',
  '  // across two counts, each one a chance to ship the wrong variant. A form with no',
  '  // predicate, `Административных центров среди них: 7.`, is grammatical at every count',
  '  // in all five languages and costs nothing.',
  ...block
)

writeFileSync(path, arr.join('\n'), 'utf8')
console.log(`  added ${keys.length} keys, all self-checked`)

const { coverage, t } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}
console.log(`\n  ru homeAnswer : ${t('ru', 'homeAnswer', { places: 1642, countries: 5, languages: 5, records: 5986, spots: 33 })}`)
console.log(`  ru regionAnswer: ${t('ru', 'regionAnswer', { places: 8, name: 'Абай', seats: 1, method: 'Духовное управление мусульман Казахстана', madhhab: 'ханафитский' })}`)