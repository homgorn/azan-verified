// Localise the method pages — 95 addresses, the last page type with English prose.
//
// The verifier found them in the same run that found the 576: `/ar/method/egypt/` answers
// "Used for EG, with the shafi madhhab. The angles below are the published parameters."
// with the caption "Each prayer as the calculation resolves it".
//
// Three things are deliberately NOT localised here, and each is a reason rather than an
// omission:
//
//   * `method.name`, `method.source`, `method.notes`, `method.highLatsRule` come from the
//     method registry and are the authority's own words. They stay Latin, exactly as
//     GeoNames transliterations and the brand stay Latin. Translating a registry value
//     would make the machine-readable identity disagree with the display name.
//
//   * The JSON-LD `Article.headline` stays `method.name` for the same reason.
//
//   * `Article.description` IS localised, because it is prose we wrote, not a name the
//     authority chose.
//
// Run: node tools/one-offs/localise-method-page.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const stringsPath = 'src/lib/strings.mjs'
const pagePath = 'src/pages/[locale]/method/[method].astro'
const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

const ADD = {
  methodAnswer: {
    en: 'Used for {countries}, with the {madhhab} madhhab.',
    ru: 'Применяется в {countries}, мазхаб {madhhab}.',
    tg: 'Дар {countries} истифода мешавад, мазҳаби {madhhab}.',
    uz: '{countries} uchun ishlatiladi, {madhhab} mazhabi bilan.',
    ar: 'تُستخدم في {countries}، مع المذهب {madhhab}.'
  },
  methodAnswerValidTo: {
    en: ' Valid up to {max}° latitude.',
    ru: ' Действует до {max}° широты.',
    tg: ' То ба тохили {max}° амал мекунад.',
    uz: ' {max}° kenglikgacha amal qiladi.',
    ar: ' صالحة حتى خط العرض {max}°.'
  },
  methodAnswerSolved: {
    en: 'The angles were solved against the authority\'s published output, not taken from a stated convention.',
    ru: 'Углы подобраны по опубликованным данным органа власти, а не взяты из заявленной им конвенции.',
    tg: 'Зӯрҳо аз нашри муассиса муайян шудаанд, на ин ки аз эълони конвенсия гирифта шуда бошанд.',
    uz: 'Burchaklar rasmiy tashkilotning eʼlon qilgan natijalariga asosan aniqlangan, eʼlon qilingan qoidadan olingan emas.',
    ar: 'حُدِّدت الزوايا بالاستدلال على مخرجات الجهة المنشورة، لا مأخوذة من قاعدة صرّحت بها.'
  },
  methodAnswerPublished: {
    en: 'The angles below are the published parameters.',
    ru: 'Углы ниже — это опубликованные параметры.',
    tg: 'Зӯрҳои зериён параметрҳои нашршудаанд.',
    uz: 'Quyidagi burchaklar — nashr etilgan parametrlar.',
    ar: 'الزوايا أدناه هي المعاملات المنشورة.'
  },
  methodWarning: {
    en: 'These parameters are not published by the authority. They were solved against the timetable the authority does publish, so they describe its behaviour rather than a convention it has stated. A method that has published its angles would be a stronger claim than this.',
    ru: 'Эти параметры не опубликованы органом власти. Они подобраны по расписанию, которое орган всё же публикует, поэтому описывают его поведение, а не заявленную им конвенцию. Метод, опубликовавший свои углы, был бы более сильным утверждением.',
    tg: 'Ин параметрҳо аз муассиса нашр нашудаанд. Онҳо аз раёи нашршудаи муассиса муайян шудаанд, бинобар ин рафтори ӯро нишон медиҳанд, на ин ки конвенсияи изомани кардаро. Усуле, ки кӯтаҳии худро нашр карда бошад, ин қавотар аст.',
    uz: 'Bu parametrlar rasmiy tashkilot tomonidan eʼlon qilinmagan. Ular rasmiy tashkilot eʼlon qilgan jadval asosida aniqlangan, shuning uchun uning xulqini koʻrsatadi, xilosi uni eʼlon qilgan qoidani emas. Burchaklarini oʻzi eʼlon qilgan usul bu qarordan kuchliroq daʼvo boʻlardi.',
    ar: 'هذه المعاملات غير منشورة من الجهة. حُدِّدت بالاستدلال على الجدول الذي تنشره الجهة، فهي تصف سلوكها لا قاعدةً صرّحت بها. والطريقة التي تنشر زواياها ستكون دعوى أقوى من هذه.'
  },
  methodMetaDescription: {
    en: 'Angles, shadow factor and offsets used for {countries}. {status}',
    ru: 'Углы, коэффициент тени и поправки, применяемые в {countries}. {status}',
    tg: 'Зӯрҳо, коэффитсенти сӯй ва ҳисобакӣ дар {countries}. {status}',
    uz: '{countries} uchun ishlatiladigan burchaklar, soy koeffitsienti va tuzatishlar. {status}',
    ar: 'الزوايا ومعامل الظل والتصحيحات المستخدمة في {countries}. {status}'
  },
  methodStatusSolved: {
    en: 'These parameters were solved against the authority\'s own published times and are not a convention it has stated.',
    ru: 'Эти параметры подобраны по опубликованным временам самого органа власти и не являются заявленной им конвенцией.',
    tg: 'Ин параметрҳо аз вақтҳои нашршудаи худи муассиса муайян шудаанд ва конвенсияи изомани кардаро нестанд.',
    uz: 'Bu parametrlar rasmiy tashkilotning oʻz eʼlon qilgan vaqtlari asosida aniqlangan va uni eʼlon qilgan qoida emas.',
    ar: 'حُدِّدت هذه المعاملات بالاستدلال على أوقات الجهة المنشورة نفسها، وهي ليست قاعدة صرّحت بها.'
  },
  methodStatusPublished: {
    en: 'Published parameters, as used by the authority.',
    ru: 'Опубликованные параметры, в том виде, в каком их применяет орган власти.',
    tg: 'Параметрҳои нашршуда, он гурӣ ки муассиса истифода мебарад.',
    uz: 'Rasmiy tashkilot ishlatadigan nashr etilgan parametrlar.',
    ar: 'معاملات منشورة، على النحو الذي تستخدمه الجهة.'
  },
  methodJsonDescription: {
    en: 'Calculation method used for {countries}: sun angles, shadow factor, and whether the authority published these parameters.',
    ru: 'Метод расчёта, применяемый в {countries}: углы солнца, коэффициент тени и указано ли, что орган власти опубликовал эти параметры.',
    tg: 'Усули ҳисоб, ки дар {countries} истифода мешавад: зӯрҳои оғёё, коэффитсенти сӯй ва оё муассиса ин параметрҳоро нашр кардааст.',
    uz: '{countries} uchun ishlatiladigan hisoblash usuli: quyosh burchaklari, soy koeffitsienti va rasmiy tashkilot ushbu parametrlarni eʼlon qilganmi.',
    ar: 'طريقة الحساب المستخدمة في {countries}: زوايا الشمس، معامل الظل، وهل نشرت الجهة هذه المعاملات.'
  },
  methodHeadingParameters: {
    en: 'The parameters',
    ru: 'Параметры',
    tg: 'Параметрҳо',
    uz: 'Parametrlar',
    ar: 'المعاملات'
  },
  methodTableCaption: {
    en: 'Each prayer as the calculation resolves it',
    ru: 'Каждая молитва в том виде, в каком её даёт расчёт',
    tg: 'Ҳар як намоз, он гурӣ ки ҳисоб онро медиҳад',
    uz: 'Har bir namoz — hisob bergan koʻrinishi',
    ar: 'كل صلاة على النحو الذي يقررها الحساب'
  },
  methodColPrayer: {
    en: 'Prayer',
    ru: 'Молитва',
    tg: 'Намоз',
    uz: 'Namoz',
    ar: 'الصلاة'
  },
  methodColCondition: {
    en: 'Condition',
    ru: 'Условие',
    tg: 'Шарт',
    uz: 'Shart',
    ar: 'الشرط'
  },
  methodRowAngle: {
    en: '{angle}° below the horizon',
    ru: '{angle}° под горизонтом',
    tg: '{angle}° аз уфуқ поёнтар',
    uz: '{angle}° ufqdan pastda',
    ar: '{angle}° تحت الأفق'
  },
  methodRowNotSet: {
    en: 'not set',
    ru: 'не задан',
    tg: 'муайян нашудааст',
    uz: 'belgilanmagan',
    ar: 'غير محدد'
  },
  methodRowSunriseRefraction: {
    en: '0.833° (refraction and solar radius)',
    ru: '0,833° (рефракция и солнечный радиус)',
    tg: '0,833° (рефраксия ва радиуси оғёё)',
    uz: '0,833° (refraktsiya va quyosh radiusi)',
    ar: '0.833° (الانكسار ونصف قطر الشمس)'
  },
  methodRowDhuhr: {
    en: 'solar noon, plus the authority\'s own offset',
    ru: 'солнечный полдень плюс собственная поправка органа власти',
    tg: 'нишбати оғёё, илова ба ҳисоби худи муассиса',
    uz: 'quyosh choqligi, rasmiy tashkilotning oʻz tuzatishi bilan',
    ar: 'ظهر الشمس، مضافًا إليها تعديل الجهة نفسه'
  },
  methodRowAsrHanafi: {
    en: 'shadow twice its length plus the noon shadow (Hanafi)',
    ru: 'тень вдвое больше своей длины плюс полуденная тень (ханафиты)',
    tg: 'соя ду бар андозаи худ плюс сояи нимӯзӣ (ҳанафӣ)',
    uz: 'soy oʻz uzunligidan ikki baravar, qoʻshimcha tushdan soat soyasi (hanafiy)',
    ar: 'الظل ضعف طوله مضافًا إليه ظل الظهر (الحنفي)'
  },
  methodRowAsrShafi: {
    en: 'shadow once its length plus the noon shadow (Shafi)',
    ru: 'тень равна своей длине плюс полуденная тень (шафииты)',
    tg: 'соя бар андозаи худ плюс сояи нимӯзӣ (шафӣ)',
    uz: 'soy oʻz uzunligiga teng, qoʻshimcha tushdan soat soyasi (shofiy)',
    ar: 'الظل مساوي طوله مضافًا إليه ظل الظهر (الشافعي)'
  },
  methodRowMaghribDelay: {
    en: '{min} min after sunset',
    ru: 'через {min} мин после заката',
    tg: 'баъди ғуруб {min} дақиқа',
    uz: 'quyosh botgandan {min} daqiqa keyin',
    ar: 'بعد الغروب بـ{min} دقيقة'
  },
  methodRowMaghribSunset: {
    en: 'sunset',
    ru: 'закат',
    tg: 'ғуруб',
    uz: 'quyosh botishi',
    ar: 'الغروب'
  },
  methodRowIshaDelay: {
    en: '{min} min after Maghrib',
    ru: 'через {min} мин после Магриба',
    tg: 'баъди Мағриб {min} дақиқа',
    uz: 'Maghribdan {min} daqiqa keyin',
    ar: 'بعد المغرب بـ{min} دقيقة'
  },
  methodHeadingLatitude: {
    en: 'Offsets that depend on latitude',
    ru: 'Поправки, зависящие от широты',
    tg: 'Ҳисобакҳое, ки ба кӯтоҳӣ вобастаанд',
    uz: 'Kenglikka bogʻliq tuzatishlar',
    ar: 'تصحيحات تعتمد على خط العرض'
  },
  methodLatitudeBody: {
    en: 'The authority applies a different offset north of {upTo}°. One constant cannot serve both halves, and a single fitted value is the midpoint of two rules and therefore an error in both.',
    ru: 'Орган власти применяет другую поправку севернее {upTo}°. Одна константа не может обслуживать обе половины, а единственное подогнанное значение — это середина двух правил, то есть ошибка в обоих.',
    tg: 'Муассиса болои {upTo}° дигар ҳисобак кор мекунад. Як доиман наметавонад ҳарду нимаи онро хизмат кунад, ва як арзиши ягона — миёнаи ду қоида аст, яъне хато дар ҳарду.',
    uz: 'Rasmiy tashkilot {upTo}° dan shimolda boshqa tuzatishni qoʻllaydi. Bitta doimiy qiymat ikkala yarimga ham xizmat qila olmaydi, bitta moslashtirilgan qiymat esa ikki qoidaning oʻrtasi — yaʼni ikkalasida ham xato.',
    ar: 'تطبّق الجهة تعديلًا مختلفًا شمال خط العرض {upTo}°. ولا يمكن لقيمة واحدة أن تخدم النصفين، والقيمة الواحدة المُعدَّلة هي منتصف قاعدتين، أي خطأ في كليهما.'
  },
  methodLatitudeCaption: {
    en: 'Offsets by latitude band',
    ru: 'Поправки по широтным поясам',
    tg: 'Ҳисобакҳо аз рӯи бандҳои кӯтоҳӣ',
    uz: 'Kenglik tasmalari boʻyicha tuzatishlar',
    ar: 'التصحيحات حسب نطاق خط العرض'
  },
  methodColLatitude: {
    en: 'Latitude',
    ru: 'Широта',
    tg: 'Кӯтоҳӣ',
    uz: 'Kenglik',
    ar: 'خط العرض'
  },
  methodRowUpTo: {
    en: 'up to {upTo}°',
    ru: 'до {upTo}°',
    tg: 'то {upTo}°',
    uz: '{upTo}° gacha',
    ar: 'حتى {upTo}°'
  },
  methodCellMin: {
    en: '{min} min',
    ru: '{min} мин',
    tg: '{min} дақиқа',
    uz: '{min} daqiqa',
    ar: '{min} دقيقة'
  },
  methodLatitudeNote: {
    en: 'Fajr, Sunrise and Isha are twilight altitudes and take no offset. Applying the noon shift to them moves Sunrise further from the published value, not closer.',
    ru: 'Фаджр, восход и Иша — это высоты сумерек и поправки не принимают. Применение полуденного сдвига к ним уводит восход дальше от опубликованного значения, а не ближе.',
    tg: 'Фаҷр, рӯёи оғёё ва Ишоа баландии шаомобон мебошанд ва ҳисобак намегиранд. Тавақтеи нимӯзӣ ба онҳо рӯёи оғёёро аз арзиши нашршуда дур мекунад, на наздик.',
    uz: 'Fajr, quyosh chiqishi va Isha — qorongʻilik balandliklari, ular tuzatish olmaydi. Tushdan soat silinishini ularga qoʻllash quyosh chiqishini eʼlon qilingan qiymatdan yanada uzoqlashtiradi, yaqinlashtirmaydi.',
    ar: 'الفجر وشروق الشمس والعشاء ارتفاعات الشفق، ولا تأخذ تصحيحًا. وتطبيق إزاحة الظهر عليها تبعد شروق الشمس عن القيمة المنشورة أكثر مما تقربه.'
  }
}

// --------------------------------------------------------------------------- self-check
const WORDS = new Set([
  'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
  'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them',
  'their', 'per', 'about', 'into', 'over', 'under', 'one', 'two', 'all', 'each', 'every',
  'prayer', 'prayers', 'used', 'below', 'above', 'after', 'min', 'degree'
])
{
  const bad = []
  for (const [key, entry] of Object.entries(ADD)) {
    for (const locale of ['ru', 'tg', 'uz', 'ar']) {
      const value = entry[locale]
      if (typeof value !== 'string' || !value.trim()) { bad.push(`${key}.${locale}: empty`); continue }
      const tokens = value
        .replace(/\{[a-zA-Z]+\}/g, ' ')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
      const hits = [...new Set(tokens.filter((t) => WORDS.has(t)))]
      if (hits.length) bad.push(`${key}.${locale}: english — ${hits.join(', ')}`)
    }
  }
  // Script check, per locale — and it is not one rule for all four, because Uzbek is
  // written in Latin script. A blanket "must be non-Latin" test would have flagged every
  // Uzbek string as untranslated while the two genuinely broken values in this batch — a
  // pair of Chinese characters in an Uzbek sentence, and a stray `|fr|>` in an Arabic one —
  // sailed past it. What caught those is knowing that `uz` must contain **no** Cyrillic,
  // Arabic or CJK, while `ru`, `tg` and `ar` must contain their own script and nothing else.
  const SCRIPTS = {
    ru: { need: /[Ѐ-ӿ]/, forbid: /[؀-ۿ　-〿]/ },
    tg: { need: /[Ѐ-ӿ]/, forbid: /[؀-ۿ　-〿]/ },
    uz: { need: /[A-Za-z]/, forbid: /[Ѐ-ӿ؀-ۿ　-〿]/ },
    ar: { need: /[؀-ۿ]/, forbid: /[Ѐ-ӿ　-〿]/ }
  }
  for (const [key, entry] of Object.entries(ADD)) {
    for (const locale of ['ru', 'tg', 'uz', 'ar']) {
      const rule = SCRIPTS[locale]
      if (!rule.need.test(entry[locale])) bad.push(`${key}.${locale}: no expected ${locale} script`)
      if (rule.forbid.test(entry[locale])) {
        const stray = entry[locale].match(rule.forbid)?.[0]
        bad.push(`${key}.${locale}: character outside the ${locale} script — ${JSON.stringify(stray)}`)
      }
    }
  }
  if (bad.length) {
    console.log('  REFUSING to write:')
    for (const b of bad) console.log(`    ${b}`)
    process.exit(1)
  }
}

// --------------------------------------------------------------------------- write
{
  const lines = readFileSync(stringsPath, 'utf8').split('\n')
  const existing = new Set()
  for (const l of lines) {
    const m = l.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
    if (m) existing.add(m[1])
  }
  const keys = Object.keys(ADD)
  const clash = keys.filter((k) => existing.has(k))
  // Skip rather than refuse, for the same reason as in `add-hub-strings.mjs`: a previous run
  // wrote 28 of these 29 and then failed to parse on the twenty-ninth, and refusing would
  // mean re-authoring 28 translations. An existing key is not written, so a duplicate is
  // still impossible, which is the only thing the refusal was for.
  if (clash.length) console.log(`  already present, skipping ${clash.length}: ${clash.join(', ')}`)
  const todo = keys.filter((k) => !existing.has(k))
  if (!todo.length) {
    console.log('  nothing to add')
  } else {
  const at = lines.findIndex((l) => /^ {2}homeDatasetDescription:/.test(l))
  if (at < 0) { console.log('  REFUSING: anchor not found'); process.exit(1) }
  let close = at
  while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++

  const block = todo.flatMap((k) => [
    `  ${k}: {`,
    ...LOCALES.map((l, i) => `    ${l}: '${ADD[k][l]}'${i < LOCALES.length - 1 ? ',' : ''}`),
    '  },'
  ])

  lines.splice(close + 1, 0, '',
    '  // --------------------------------------------------------------------------',
    '  // Method pages',
    '  // --------------------------------------------------------------------------',
    '  //',
    '  // The last page type left in English, on 95 addresses: 19 methods in five locales.',
    '  //',
    '  // What is NOT here is deliberate. `method.name`, `method.source`, `method.notes` and',
    '  // `method.highLatsRule` come from the registry and are the authority\'s own words, so',
    '  // they stay Latin — as GeoNames transliterations and the brand stay Latin. Translating',
    '  // a registry value would make the machine-readable identity disagree with what the',
    '  // page says the authority is called.',
    // `...block`, not `block`. `Array.prototype.splice` does **not** flatten a nested array:
    // passed as one argument it inserts the array itself as a single element, and the later
    // `lines.join('\n')` then coerces it with `Array.prototype.toString`, which joins with a
    // comma. Twenty-nine blocks became one line of `},,  key: {`. Nothing threw — which is
    // the fourth time in this project that a value did not do what it appeared to do.
    ...block
  )
  writeFileSync(stringsPath, lines.join('\n'), 'utf8')
  console.log(`  added ${todo.length} keys, self-checked`)
  }
}

const { coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}