// Localise the last of the method-page prose: the evidence block and "How close this lands".
//
// `check:templates` listed exactly what remained, so this does exactly that and nothing else:
// twelve English lines, fourteen strings. No guessing about scope — the check named the lines.
//
// The registry values inside this block (`method.source`, `method.notes`,
// `method.highLatsRule`) stay Latin. They are the authority's own words.
//
// Run: node tools/one-offs/localise-method-evidence.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const stringsPath = 'src/lib/strings.mjs'
const pagePath = 'src/pages/[locale]/method/[method].astro'
const LOCALES = ['en', 'ru', 'tg', 'uz', 'ar']

const ADD = {
  methodWhereNumbers: {
    en: 'Where these numbers come from',
    ru: 'Откуда эти цифры',
    tg: 'Ин рақамҳо аз куҷо меоянд',
    uz: 'Bu raqamlar qayerdan olinadi',
    ar: 'من أين تأتي هذه الأرقام'
  },
  methodEvSource: {
    en: 'Source',
    ru: 'Источник',
    tg: 'Сарчашма',
    uz: 'Manba',
    ar: 'المصدر'
  },
  methodEvNotRecorded: {
    en: 'not recorded',
    ru: 'не зафиксирован',
    tg: 'сабт нашудааст',
    uz: 'qayd etilmagan',
    ar: 'غير مسجّل'
  },
  methodEvNotes: {
    en: 'Notes',
    ru: 'Примечания',
    tg: 'Шарҳҳо',
    uz: 'Izohlar',
    ar: 'ملاحظات'
  },
  methodEvHighLatsLabel: {
    en: 'Above {deg}° sun altitude',
    ru: 'При высоте солнца выше {deg}°',
    tg: 'Дар баландии оғёё болои {deg}°',
    uz: 'Quyosh balandligi {deg}° dan yuqorida',
    ar: 'فوق ارتفاع شمس قدره {deg}°'
  },
  methodEvHighLatsRule: {
    en: '{rule} rule, with Fajr at {fajr} and Isha at {isha} of the night. The split is where the sun spends unequal time below the horizon, which is what makes a fixed angle wrong.',
    ru: 'Правило «{rule}», Фаджр на {fajr} и Иша на {isha} ночи. Деление проходит там, где солнце проводит под горизонтом неравное время, и именно поэтому фиксированный угол неверен.',
    tg: 'Қоидаи «{rule}», Фаҷр дар {fajr} ва Ишоа дар {isha}-и шаб. Тақсим дар он ҷо аст, ки оғёё вақти нобаробар зери уфуқ мегузарад, ва ҳамин аст, ки угли собатӣ нодуруст мешавад.',
    uz: '«{rule}» qoidasi, Fajr {fajr}, Isha esa tunning {isha} qismida. Boʻlinish shu yerda, quyosh ufq ostida teng boʻlmagan vaqt sarflaydi, va aynan shuning uchun bitta burchak notoʻgʻri.',
    ar: 'قاعدة «{rule}»، مع الفجر عند {fajr} والعشاء عند {isha} من الليل. والانقسام يقع حيث تبقى الشمس فترات غير متساوية تحت الأفق، وهذا بالضبط ما يجعل الزاوية الثابتة خاطئة.'
  },
  methodEvVerifiedLabel: {
    en: 'Verified against a published timetable',
    ru: 'Сверено с опубликованным расписанием',
    tg: 'Бо раёи нашршуда санҷида шудааст',
    uz: 'Nashr etilgan jadval bilan tekshirilgan',
    ar: 'مُتحقَّق منه مقابل جدول منشور'
  },
  methodEvVerifiedSome: {
    en: '{records} published times across {spots} distinct places.',
    ru: '{records} опубликованных времён в {spots} разных местах.',
    tg: '{records} вақти нашршуда дар {spots} маҳаллаҳои гуногуна.',
    uz: '{spots} alohida joyda {records} nashr etilgan vaqt.',
    ar: '{records} وقتًا منشورًا في {spots} مواضع متفرقة.'
  },
  methodEvVerifiedNone: {
    en: 'No figure. No country published on this site uses this method, so nothing has been compared against it and no number is claimed.',
    ru: 'Цифры нет. Ни одна страна, представленная на сайте, не использует этот метод, поэтому сравнивать не с чем и число не заявляется.',
    tg: 'Рақам нест. Ҳеҷ як давлате, ки дар ин сайт нашр шудааст, ин усулро истифода намебарад, бинобар ҳеҷ чиз муқоиса нашудааст ва рақам эълон намешавад.',
    uz: 'Raqam yoʻq. Saytda nashr etilgan mamlakatlarning hech biri bu usulni ishlatmaydi, shuning uchun solishtirish uchun narsa yoʻq va raqam talab qilinmaydi.',
    ar: 'لا رقم. لا تختص أي دولة منشورة هنا بهذه الطريقة، فلا شيء قُورن بها ولا يُدَّعى أي رقم.'
  },
  methodEvSupersededLabel: {
    en: 'Superseded',
    ru: 'Заменено',
    tg: 'Ивазшуда',
    uz: 'Almashdirilgan',
    ar: 'مُستبدَل'
  },
  methodEvSupersededSome: {
    en: 'An earlier revision used Fajr {fajr}°, Isha {isha}°, a single {offset}-minute offset and a threshold of {threshold}°. Those are kept in the record because the change is visible in the accuracy figures, and a reader comparing two versions deserves to know which is which.',
    ru: 'В более ранней редакции были Фаджр {fajr}°, Иша {isha}°, одна поправка в {offset} минут и порог {threshold}°. Это сохранено в записи, потому что изменение видно в цифрах точности, и читатель, сравнивающий две версии, должен знать, где какая.',
    tg: 'Дар як таҳрири қаланӣ Фаҷр {fajr}°, Ишоа {isha}°, як ҳисоби {offset} дақиқа ва ҳадди {threshold}° буданд. Ин дар сабт нигоҳ дошта шудааст, зеро тағйир дар рақамҳои дақиқӣ дида мешавад ва хонеандаи ки ду версияро муқоиса мекунад бояд донад кадомаш.',
    uz: 'Ilgori tahrirda Fajr {fajr}°, Isha {isha}°, yagona {offset} daqiqalik tuzatish va {threshold}° chegarasi boʻlgan. Bu yozuvda saqlangan, chunki oʻzgarish aniqlik raqamlarida koʻrinadi va ikki versiyanı taqqoslagan oʻquvchi qaysi biri ekanini bilishi kerak.',
    ar: 'استخدمت مراجعة سابقة الفجر {fajr}° والعشاء {isha}°، وتعديلًا واحدًا قدره {offset} دقيقة، وحدًّا قدره {threshold}°. أُبقيت في السجل لأن التغيير ظاهر في أرقام الدقة، ومن يقارن نسختين يستحق أن يعرف أيهما أي.'
  },
  methodEvSupersededNone: {
    en: 'No earlier revision of these parameters differs from the ones above.',
    ru: 'Ни одна более ранняя редакция этих параметров не отличается от приведённых выше.',
    tg: 'Ҳеҷ як таҳрири қаланӣ ин параметрҳо аз онҳои дар болои зиёршауда фарқ намекунад.',
    uz: 'Bu parametrlarning ilgori hech qanday tahriri yuqoridagidan farq qilmaydi.',
    ar: 'لا تختلف أي مراجعة سابقة لهذه المعاملات عمّا سبق.'
  },
  methodHowClose: {
    en: 'How close this lands',
    ru: 'Насколько это сходится',
    tg: 'Ин қанӣ наздик мешавад',
    uz: 'Bu qanchalik toʻgʻri keladi',
    ar: 'مدى دقّة هذه الطريقة'
  },
  methodHowCloseWindows: {
    en: 'the authority publishes intervals rather than times, and the computed time falls inside {inside} of {checks} of them.',
    ru: 'орган публикует интервалы, а не конкретные времена, и расчётное время попадает внутрь {inside} из {checks} интервалов.',
    tg: 'муассиса байтеҳоро чарӣ мекунад, на он вақтҳоро, ва вақти ҳисобшуда дар {checks} аз онҳо {inside} и дост мешавад.',
    uz: 'organ aniq vaqtlar emas, intervallar eʼlon qiladi, va hisoblangan vaqt ularning {checks} tasidan {inside} tasiga toʻgʻri keladi.',
    ar: 'تنشر الجهة فترات لا أوقاتًا، ويقع الوقت المحسوب داخل {inside} من {checks} منها.'
  },
  methodHowCloseSingle: {
    en: '{records} published times at {spots} places, {from} to {to}. The worst field on a day averaged {mean} minutes, maximum {worst}.',
    ru: '{records} опубликованных времён в {spots} местах, {from} — {to}. Худшее поле дня в среднем {mean} минуты, максимум {worst}.',
    tg: '{records} вақти нашршуда дар {spots} маҳаллаҳо, аз {from} то {to}. Бадтарин майдони як рӯз ба мувофинат {mean} дақиқа, зиёдатар {worst}.',
    uz: '{spots} joyda {records} nashr etilgan vaqt, {from} dan {to} gacha. Bir kunlik eng yomon maydon oʻrtacha {mean} daqiqa, eng koʻpi {worst}.',
    ar: '{records} وقتًا منشورًا في {spots} مواضع، من {from} إلى {to}. وأسوأ حقل في اليوم بلغ {mean} دقيقة بالمعدل، وأقصاه {worst}.'
  },
  methodHowCloseNone: {
    en: 'Nothing. No country published on this site uses this method, so no published timetable is compared against it here and there is no figure to quote. The parameters below are published ones, from the convention they belong to, and this site makes no claim about how far they land from any authority — because it has not measured that.',
    ru: 'Ничего. Ни одна страна, представленная на сайте, не использует этот метод, поэтому здесь он ни с чем не сверяется и цифры нет. Параметры ниже — опубликованные, из той конвенции, к которой относятся, и сайт не заявляет, насколько близко они к данным какого-либо органа власти, потому что этого не измерял.',
    tg: 'Ҳеҷ чиз. Ҳеҷ як давлате, ки дар ин сайт нашр шудааст, ин усулро истифода намебарад, бинобар дар ин ҷо бо ҳеҷ раёе санҷида намешавад ва рақам нест. Параметрҳои зериён нашршудаанд, аз конвенсияи худ, ва ин сайт иҷодино аз он ки онҳо чӣ қадар ба ягон муассиса наздиканд, баёат намекунад, зеро инро на Buffаст.',
    uz: 'Hech narsa. Saytda nashr etilgan mamlakatlarning hech biri bu usulni ishlatmaydi, shuning uchun bu yerda hech narsa bilan solishtirilmaydi va raqam yoʻq. Quyidagi parametrlar nashr etilgan, oʻziga tegishli qoidadan olingan, va bu sayt ular qaysi organ maʼlumotiga qanchalik yaqinligini daʼvo qilmaydi, chunki buni oʻlchagan emas.',
    ar: 'لا شيء. لا تختص أي دولة منشورة هنا بهذه الطريقة، فلا يُقارَن هنا بجدول منشور ولا رقم يُذكر. المعاملات أدناه منشورة، من القاعدة التي تنتمي إليها، ولا يدّعي هذا الموقع مدى قربها من أي سلطة، لأنه لم يقس ذلك.'
  },
  methodAccuracyAllLink: {
    en: 'Accuracy for every country, including what is not verified',
    ru: 'Точность по каждой стране, включая то, что не проверено',
    tg: 'Дақиқӣ барои ҳар як давлат, аз ҷумла онҳое, ки санҷида нашудаанд',
    uz: 'Davlatlar kesimidagi aniqlik, tekshirilmaganlar bilan birga',
    ar: 'الدقة لكل بلد، بما فيها ما لم يتحقق منه'
  }
}

// ---------------------------------------------------------------- keys
{
  const lines = readFileSync(stringsPath, 'utf8').split('\n')
  const present = new Set()
  for (const l of lines) {
    const m = l.match(/^ {2}([A-Za-z][A-Za-z0-9]*): *\{/)
    if (m) present.add(m[1])
  }
  const todo = Object.keys(ADD).filter((k) => !present.has(k))
  console.log(`  ${Object.keys(ADD).length} keys defined, ${todo.length} to add`)

  const WORDS = new Set([
    'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'is', 'are', 'was',
    'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as', 'not', 'on', 'in', 'at',
    'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them', 'their', 'per', 'about', 'into',
    'over', 'under', 'one', 'two', 'all', 'each', 'every', 'above', 'below', 'nothing'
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
      if (/'/.test(v)) bad.push(`${k}.${locale}: raw apostrophe would break the file`)
    }
  }
  if (bad.length) {
    console.log('  REFUSING to write:')
    for (const b of bad) console.log(`    ${b}`)
    process.exit(1)
  }

  if (todo.length) {
    const lastKeyAt = lines.reduce((acc, l, i) => (/^ {2}[A-Za-z][A-Za-z0-9]*: *\{$/.test(l) ? i : acc), -1)
    let close = lastKeyAt
    while (close < lines.length && !/^ {2}\},?$/.test(lines[close])) close++
    lines.splice(close + 1, 0, '',
      '  // The method pages\' evidence block and accuracy section — the last English prose.',
      ...todo.flatMap((k) => [
        `  ${k}: {`,
        ...LOCALES.map((l, i) => `    ${l}: '${ADD[k][l]}'${i < LOCALES.length - 1 ? ',' : ''}`),
        '  },'
      ])
    )
    writeFileSync(stringsPath, lines.join('\n'), 'utf8')
    console.log(`  wrote ${todo.length} keys`)
  }
}

const { coverage } = await import('../../src/lib/strings.mjs')
const c = coverage()
for (const l of ['ru', 'tg', 'uz', 'ar']) {
  console.log(`  ${l}  ${c[l].translated}/${c[l].total}  ${c[l].translated === c[l].total ? '100%' : 'INCOMPLETE'}`)
}