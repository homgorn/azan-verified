// Every sentence the site says, in every language it says it in.
//
// This is the whole localisation surface, and it is deliberately one file rather than
// scattered strings in templates. Two reasons, both learned the hard way:
//
//   * A claim about verification that exists in five languages in five places is five
//     claims, and they drift. One table means a reviewer can read all five side by side,
//     which is the only way to notice that the Arabic one stopped saying what the Russian
//     one says.
//
//   * The previous state of this project was a page with a Russian title and an English
//     body. That is worse than either language alone, because a reader who reads Russian
//     concludes the measurement was made in Russian — and it was not. So the evidence
//     blocks, the answer sentences and the note listings are all here, in all five
//     languages, rather than in the templates.
//
// What is NOT here, and why: the four notes in `src/content/notes/`. Those are measured
// write-ups with tables of figures, and a translation of a table of figures is a place
// where a number can be corrupted by a well-meaning translator. They are tracked in the
// `notes` table with a per-locale status, so which languages exist is a query rather than
// a guess, and the English original is marked as the source of any translation that
// follows it.
//
// Quality bar for a translation here, in one sentence: a reader who does not read English
// must be able to tell, from this page alone, exactly what was measured and what was not.
// Anything that softens "we checked 3,650 published times at 10 places and the worst
// field averaged 1.14 minutes" into something vaguer is a mistranslation, however
// idiomatic it reads.

/**
 * The five locales, in the order they appear everywhere else.
 */
export const LOCALES = ['ru', 'en', 'tg', 'uz', 'ar']

// ---------------------------------------------------------------------------
// The claim surface: the sentences that carry the site's central claim
// ---------------------------------------------------------------------------

const STRINGS = {
  // What this site is. Used on the root, the locale homes, and the accuracy page.
  claimWhatItIs: {
    en: 'Every time on this site is computed by a published solar model and compared against the timetable the authority for that place publishes.',
    ru: 'Каждое время на этом сайте рассчитано по опубликованной солнечной модели и сверено с расписанием, публикуемым органом власти для этого места.',
    tg: 'Ҳар як вақти дар ин сайт бо модели офтоби меъмории ҳисоб карда шуда, бо рӯйхати аз таҷрибаи худ баровардаи расмии он муассиса барои ин маконо баробар шудааст.',
    uz: 'Bu saytadagi har bir vaqt nashr etilgan quyosh modeli asosida hisoblanadi va oʻsha joy uchun rasmiy jadval bilan solishtiriladi.',
    ar: 'كل وقت في هذا الموقع محسوب بنموذج شمسي منشور، ومقارَن بالجدول الذي ينشره الجهة الرسمية لذلك المكان.'
  },

  // What this site will not do. Used on the locale home and the accuracy page.
  claimWhatItDoesNotDo: {
    en: 'It does not rank a settlement by how many pages point at it, and it does not generate a page per query variant. A place is published because people live there and ask for its prayer times, and the page for it carries the figures behind the numbers.',
    ru: 'Сайт не ранжирует населённый пункт по числу ссылок на него и не создаёт страницу под каждый вариант запроса. Место публикуется потому, что там живут люди и спрашивают время намаза, а страница несёт цифры за этими числами.',
    tg: 'Сайт аҳолироиро ба адади истинод ба он солиҳ намекунад ва барои ҳар як варианти дархост саҳифаи нав намесозад. Як маконо аз он сабаб наш мешавад, ки дар он одамон зиндагӣ мекунанд ва вақти намозро мепурсанд, ва саҳифаи он рақамҳорои паси ин рақамҳо дар бар мегирад.',
    uz: 'Sayt aholini unga bogʻliq sahifalar soniga qarab reytinglamaydi va har bir soʻrov varianti uchun alohida sahifa yaratmaydi. Bir joy shuning uchun eʼlon qilinadi, chunki u yerda odamlar yashaydi va namoz vaqtlarini soʻraydi, uning sahifasi esa raqamlar ortidagi raqamlarni olib yuradi.',
    ar: 'لا يرتّب هذا الموقع القرية حسب عدد الصفحات التي تشير إليها، ولا ينشئ صفحة لكل صيغة من صيغ الاستعلام. تُنشر المكانة لأن الناس يسكنون فيها ويسألون عن أوقات الصلاة، وتحمل صفحتها الأرقام التي تقف خلف هذه الأرقام.'
  },

  // Why accuracy is the worst field rather than a mean. This is the sentence the
  // whole measurement discipline rests on, and it is the one most likely to be softened
  // in translation into something that sounds like a mean.
  claimWorstField: {
    en: 'The figure quoted is the worst of the six prayers on a given day, averaged over the days — never the mean of the six, which hides the prayer that is wrong. A reader standing in a mosque is asking about one prayer.',
    ru: 'Указывается худшее из шести молитв за конкретный день, усреднённое по дням — а не среднее по шести, которое прячет ту молитву, что считается неверно. Читатель, стоящий в мечети, спрашивает об одной молитве.',
    tg: 'Рақами зикршуда хубалан молиттҳо дар як рӯз ба ҳисоби миёнгуна мешавад — на ин ки миёни шаш молитт, ки он молиттеро пӯшонад, ки нодуруст ҳисоб мешавад. Хонанда, ки дар масҷид истодааст, танҳо дар бораи як молитт мепурсад.',
    uz: 'Keltirilgan raqam — oltita namozdan bir kunda eng yomon hisoblanganining oʻrtacha qiymati, hech qachon oltitasining oʻrtachası emas: oʻrtacha notoʻgʻri hisoblanayotgan namozni yashirib qoʻyadi. Masjidda turgan oʻquvchi bitta namoz haqida soʻraydi.',
    ar: 'الرقم المذكور هو أسوأ الصلوات الست في يوم معيّن، معدَّلًا على الأيام — لا المتوسط للست، لأن المتوسط يخفي الصلاة التي تُحسب خطأ. القارئ الواقف في المسجد يسأل عن صلاة واحدة.'
  },

  // What a reader should do with an unverified number.
  claimUnverified: {
    en: 'Where no published timetable was held for a place, the page says so, and gives the distance to the nearest place that was checked. A reader who discovers a number was unchecked stops believing the numbers that were.',
    ru: 'Там, где для места нет опубликованного расписания, страница говорит об этом и называет расстояние до ближайшего проверенного места. Читатель, обнаруживший непроверенное число, перестаёт верить и тем числам, которые проверены.',
    tg: 'Дар ҷоерҳо барои як маконо рӯйхати расмӣ наст, саҳифа ҳамро мегӯяд ва масофа то ба наздиктантаи тафтишшударо медиҳад. Хонандае, ки меъъофад, рақами тафтишнашударо дарёфт, дигар ба рақамҳои тафтишшуда ҳам боварӯз мекунад.',
    uz: 'Joy uchun nashr etilgan jadval boʻlmagan saytlarda sahifa buni aytadi va tekshirilgan eng yaqin joygacha masofani koʻrsatadi. Tekshirilmagan raqamni aniqlagan oʻquvchi tekshirilgan raqamlarga ham ishonchini yoʻqotadi.',
    ar: 'حيث لا يوجد جدول منشور ل.place ما، تقول الصفحة ذلك، وتذكر المسافة إلى أقرب مكان جرى فحصه. ومن يكتشف أن رقمًا لم يُفحص يتوقف عن تصديق الأرقام التي فُحصت.'
  },

  // The evidence block on a place page.
  evidenceMethod: {
    en: 'Method',
    ru: 'Метод',
    tg: 'Усул',
    uz: 'Usul',
    ar: 'الطريقة'
  },
  evidenceCheckedAgainst: {
    en: 'Checked against',
    ru: 'Сверено с',
    tg: 'Сав мешуд бо',
    uz: 'Tekshirilgan',
    ar: 'قُورن بالمقارنة بـ'
  },
  // The short, bolded half of the not-published sentence, split from the sentence that
  // follows it so the emphasis lands on the warning and not on the explanation.
  methodNotPublishedShort: {
    en: 'not published by the authority.',
    ru: 'не опубликован органом власти.',
    tg: 'аз таҷрибаи худ бароварда нашуда.',
    uz: 'rasmiy tashkilot tomonidan eʼlon qilinmagan.',
    ar: 'غير منشور من الجهة الرسمية.'
  },
  // "no published timetable held for this country" — a country with no evidence at all,
  // which is a different statement from "no figure for this method".
  evidenceNoCountryRecords: {
    en: 'No published timetable is held for this country, so these times are computed and not verified.',
    ru: 'Для этой страны опубликованного расписания нет, поэтому эти времена рассчитаны и не проверены.',
    tg: 'Барои ин давлат рӯйхати расмӣ мавҷуд нест, бинобар ин ин вақтҳо ҳисоб шудаанд ва тафтиш нашудаанд.',
    uz: 'Bu mamlakat uchun nashr etilgan jadval mavjud emas, shuning uchun bu vaqtlar hisoblangan va tekshirilmagan.',
    ar: 'لا يوجد جدول منشور لهذه الدولة، فهذه الأوقات محسوبة وغير مفحوصة.'
  },
  evidenceUtcOffsets: {
    en: 'UTC{jan} in January, UTC{jul} in July',
    ru: 'UTC{jan} в январе, UTC{jul} в июле',
    tg: 'UTC{jan} дар янвабр, UTC{jul} дар июл',
    uz: 'yanvarda UTC{jan}, iyulda UTC{jul}',
    ar: 'UTC{jan} في يناير، وUTC{jul} في يوليو'
  },
  evidenceObservesDst: {
    en: 'observes daylight saving',
    ru: 'переходит на летнее время',
    tg: 'ба вақти тобистонӣ мегузарад',
    uz: 'yozgi vaqtga oʻtadi',
    ar: 'يتبع التوقيت الصيفي'
  },
  // Months are the one navigational element on a city page, so it gets a heading and an
  // explanation rather than being a bare list under "Other months".
  monthHeading: {
    en: 'Month by month',
    ru: 'По месяцам',
    tg: 'Аз рӯи моҳҳо',
    uz: 'Oylar boʻyicha',
    ar: 'شهرًا بشهر'
  },
  thisMonth: {
    en: 'the table above',
    ru: 'таблица выше',
    tg: 'ҷадвали боло',
    uz: 'yuqoridagi jadval',
    ar: 'الجدول أعلاه'
  },
  nearHeading: {
    en: 'Near',
    ru: 'Рядом',
    tg: 'Наздик',
    uz: 'Yaqin',
    ar: 'قرب'
  },
  alsoInRegion: {
    en: 'Also in',
    ru: 'Также в',
    tg: 'Ҳамчунин дар',
    uz: 'Shuningdek',
    ar: 'أيضًا في'
  },
  evidenceThisPlace: {
    en: 'This place',
    ru: 'Это место',
    tg: 'Ин маконо',
    uz: 'Bu joy',
    ar: 'هذا المكان'
  },
  evidenceTimezone: {
    en: 'Timezone',
    ru: 'Часовой пояс',
    tg: 'Мантиқаи вақт',
    uz: 'Vaqt zonasi',
    ar: 'المنطقة الزمنية'
  },
  /**
   * The explanation that follows the bolded warning on the evidence block.
   *
   * It is a continuation, not a sentence. The warning itself is
   * `methodNotPublishedShort`, which is what carries the emphasis; this starts where
   * that one stops. It was originally `evidenceNotPublished` and began with the same
   * words, so the page printed the warning twice in every language.
   */
  methodNotPublishedRest: {
    en: 'The angles were solved against the timetable the authority does publish, so they describe its behaviour rather than a convention it has stated.',
    ru: 'Углы подобраны по расписанию, которое орган всё же публикует, поэтому они описывают его поведение, а не заявленную им конвенцию.',
    tg: 'Зӯрҳо аз рӯйхати, ки муассиса бароварда, муайян шудаанд, бинобар ин онҳо рафтори ӯро нишон медиҳанд, на ин ки конвенсияи изомани кардаро.',
    uz: 'Burchaklar rasmiy tashkilot eʼlon qilgan jadval asosida aniqlangan, shuning uchun ular uning xulqini koʻrsatadi, xilosi uni eʼlon qilgan qoidani emas.',
    ar: 'حُدِّدت الزوايا بالاستدلال على الجدول الذي تنشره الجهة، فهي تصف سلوكها لا قاعدةً صرّحت بها.'
  },
  evidenceVerifiedNearby: {
    en: '{km} km from the checked place {label}, where {days} days were compared.',
    ru: '{km} км от проверенного места «{label}», где сравнено {days} дней.',
    tg: '{km} км аз маконои тафтишшуда «{label}», ки {days} рӯз муқоиса шудааст.',
    uz: '{km} km tekshirilgan «{label}» joyidan, u yerda {days} kun solishtirilgan.',
    ar: '{km} كم من المكان المفحوص «{label}»، قُورنت فيه {days} يومًا.'
  },
  evidenceNotVerified: {
    en: 'No published timetable was held within 25 km. The times here are computed for this settlement\'s own coordinates and timezone, and have not been checked against a published figure for this specific place.',
    ru: 'Опубликованного расписания в пределах 25 км не было. Времена здесь рассчитаны по собственным координатам и часовому поясу этого населённого пункта и не сверялись с опубликованным значением именно для него.',
    tg: 'Дар масофаи 25 км рӯйхати расмӣ набуд. Вақтҳо дар ин ҷо аз координата ва мантиқаи вақти худи ин маконо ҳисоб шудаанд ва бо ягон рақами нашршудаи махсус ба ин маконо санҷиш нашудаанд.',
    uz: '25 km ichida nashr etilgan jadval boʻlmagan. Bu yerdagi vaqtlar shu aholi punktining oʻz koordinatalari va vaqt zonasi boʻyicha hisoblangan va aynan shu joy uchun nashr etilgan qiymat bilan tekshirilmagan.',
    ar: 'لا يوجد جدول منشور في نطاق 25 كم. الأوقات هنا محسوبة من إحداثيات هذه البلدة ومنطقتها الزمنية، ولم تُقارَن برقم منشور خاص بهذا المكان.'
  },
  evidenceChecksPerCountry: {
    en: '{records} published times across {spots} places ({from} to {to}). Worst field of a day averaged {mean} minutes, maximum {worst}.',
    ru: '{records} опубликованных времён в {spots} местах ({from} — {to}). Худшее поле дня в среднем {mean} минуты, максимум {worst}.',
    tg: '{records} вақти нашршуда дар {spots} маконо ({from} то {to}). Хубалан рӯз ба ҳисоби миёнгуна {mean} дақиқа, болотарин {worst}.',
    uz: '{spots} joyda nashr etilgan {records} vaqt ({from} dan {to} gacha). Bir kundagi eng yomoni oʻrtacha {mean} daqiqa, eng ko\'pi {worst}.',
    ar: '{records} وقتًا منشورًا في {spots} مكانًا (من {from} إلى {to}). أسوأ صلوات اليوم بمعدل {mean} دقيقة، وأقصاه {worst}.'
  },
  evidenceChecksWindows: {
    en: 'This authority publishes each prayer as an interval rather than a time, and the computed time falls inside {inside} of {total} of those intervals. The figures above are our computation, not the authority\'s own.',
    ru: 'Этот орган публикует каждую молитву как интервал, а не как время, и рассчитанное время попадает внутрь {inside} из {total} таких интервалов. Приведённые выше цифры — наш расчёт, а не данные органа.',
    tg: 'Ин муассиса ҳар як молиттро на як бурӯза ба муҳли наш мекунад ва вақти ҳисобшуда дар {inside} аз {total} чунин бурӯзаҳо ҷой мегирад. Рақамҳои боло ин ҳисоби мост, на рақамҳои муассиса.',
    uz: 'Bu tashkilot har bir namozni vaqt emas, oraliq interval sifatida eʼlon qiladi va hisoblangan vaqt shunday {total} intervaldan {inside} tasiga tushadi. Yuqoridagi raqamlar — bizning hisobimiz, tashkilotniki emas.',
    ar: 'تنشر هذه الجهة كل صلاة كمدة لا كوقت، ويقع الوقت المحسوب داخل {inside} من {total} من تلك المدد. الأرقام أعلاه هي حسابنا، لا بيان الجهة.'
  },

  // The site-wide colophon, in the footer of every page.
  colophon: {
    en: 'Times are computed by a published solar model and checked against the timetable each authority publishes. Where an authority has not published a value for a place, that is stated on the page rather than smoothed over.',
    ru: 'Времена рассчитываются по опубликованной солнечной модели и сверяются с расписанием, которое публикует каждый орган власти. Там, где орган не опубликовал значение для места, это сказано на странице, а не сглажено.',
    tg: 'Вақтҳо бо модели офтоби меъмории ҳисоб карда мешаванд ва бо рӯйхати ҳар як муассиса баробар карда мешаванд. Дар ҷоерҳо ки муассиса барои як маконо арз накардааст, ин дар саҳифа гуфта шудааст, на пӯшонида шудааст.',
    uz: 'Vaqtlar nashr etilgan quyosh modeli boʻyicha hisoblanadi va har bir tashkilotning eʼlon qilgan jadvali bilan solishtiriladi. Bir joy uchun qiymat eʼlon qilinmagan joylarda bu sahifada aytiladi, yashirilmaydi.',
    ar: 'تُحسَب الأوقات بنموذج شمسي منشور وتُقارَن بالجدول الذي تنشره كل جهة. وحيث لم تنشر جهة قيمة لمكان ما، يُقال ذلك في الصفحة لا يُخفى.'
  },

  // The month-link explanation on a city page.
  monthsExplain: {
    en: 'Each month has its own address, and the content at that address never changes. That is what lets a link or a cached answer to a specific month stay correct after the calendar has moved on.',
    ru: 'У каждого месяца свой адрес, и содержимое по этому адресу никогда не меняется. Именно поэтому ссылка или закешированный ответ на конкретный месяц остаются верными после того, как календарь перешёл дальше.',
    tg: 'Ҳар як моҳ сураифаи худро дорад, ва муҳтавои он сураифа ҳеҷ гоҳ намегузарад. Ҳамин аст сабабе, ки пайванд ё ҷавоби нигоҳдоришшуда ба як моҳи мушаххас пас аз гузариши календар дуруст мемонанд.',
    uz: 'Har oy oʻz manziliga ega, va oʻsha manzildagi mazmun hech qachon oʻzgarmaydi. Shu sababli bir oyga havola yoki keshgan javob, taqvim oldinga oʻtgandan keyin ham toʻgʻri qoladi.',
    ar: 'لكل شهر عنوانه الخاص، ومحتوى ذلك العنوان لا يتغيّر أبدًا. ولهذا يبقى الرابط أو الجواب المخزَّن لشهر معيّن صحيحًا بعد أن تقدّم التقويم.'
  },

  // The note that a place has no Arabic toponym, rather than inventing one.
  latinFallback: {
    en: 'No place name is published in this language for this settlement, so the Latin form is shown rather than a transliteration presented as a local name.',
    ru: 'Для этого населённого пункта нет названия, опубликованного на этом языке, поэтому показана латинская форма, а не транслитерация, поданная как местное название.',
    tg: 'Барои ин аҳоли пункт дар ин забон номи он бароварда нашудааст, бинобар ин шакли лотинӣ нишон дода мешавад, на транслитератсияе, ки чун номи маҳалӣ пеш бино шудааст.',
    uz: 'Bu aholi punkti uchun shu tilda joy nomi eʼlon qilinmagan, shuning uchun lotin yozuvi koʻrsatiladi — mahalliy nom sifatida taqdim etilgan transkriteriya emas.',
    ar: 'لا يوجد اسم منشور لهذه البلدة بهذه اللغة، لذا تُعرض الصورة اللاتينية بدلًا من نقل حرفي يُقدَّم بوصفه اسمًا محليًا.'
  },

  // The 404.
  notFoundBody: {
    en: 'This address does not exist. Nothing is published here, and nothing was published here before either: a URL that once existed and was later removed would be a different fault, and one worth knowing about.',
    ru: 'По этому адресу ничего нет. Здесь ничего не публиковалось, и раньше тоже ничего не публиковалось: адрес, который существовал и был удалён, — это была бы другая ошибка, и о ней стоило бы знать.',
    tg: 'Дар ин сураифа чизе нест. Дар ин ҷо ҳеҷ чиз наш нашудааст ва пеш ҳам не буд. Сураифае, ки вай буд ва баъдо нест карда шуд, хатои дигар буд ва аз он иттилоъ додан лозим буд.',
    uz: 'Bu manzilda narsa yoʻq. Bu yerda hech narsa nashr etilmagan va ilgari ham qilinmagan: mavjud boʻlgan keyin olib tashlangan manzil boshqa nuqson boʻlardi va u haqida bilish kerak edi.',
    ar: 'لا يوجد شيء على هذا العنوان. لم يُنشر هنا شيء، ولم يكن قد نُنشر شيء سابقًا أيضًا: عنوان وُجد ثم أُزيل خطأ مختلف، يستحق أن يُعرف.'
  },

  // -------------------------------------------------------------------------
  // The notes
  // -------------------------------------------------------------------------
  //
  // Split out from the block above because the rule is different. A claim string must
  // not lose a figure; a note string must not imply a measurement happened in a
  // language it did not happen in. The translation notice is the one string here that
  // exists purely to make a fact visible that a reader would otherwise assume.

  translationNotice: {
    en: 'Translated from English. Every figure below is the original\'s; only the wording is a translation.',
    ru: 'Переведено с английского. Все цифры ниже — из оригинала; переведено только изложение.',
    tg: 'Аз инглисӣ ба забони тоҷикӣ тарҷума шудааст. Ҳамаи рақамҳои зерин аз асли матн ҳастанд; танҳо баён тарҷума шудааст.',
    uz: 'Inglizchadan tarjima qilingan. Quyidagi barcha raqamlar asl matnning; faqat bayon tarjima qilingan.',
    ar: 'مترجم من الإنجليزية. كل الأرقام أدناه من الأصل، ولم تُترجَم سوى الصياغة.'
  },
  translationNoticeName: {
    en: 'Translated from {language}.',
    ru: 'Переведено с языка {language}.',
    tg: 'Аз забонӣ {language} тарҷума шудааст.',
    uz: '{language} tilidan tarjima qilingan.',
    ar: 'مترجم من {language}.'
  },

  otherNotes: {
    en: 'Other notes',
    ru: 'Другие заметки',
    tg: 'Назарҳҳои дигар',
    uz: 'Boshqa maqolalar',
    ar: 'ملاحظات أخرى'
  },
  publishedLabel: {
    en: 'Published',
    ru: 'Опубликовано',
    tg: 'Нашршуда',
    uz: 'Nashr etilgan',
    ar: 'نُشر في'
  },
  updatedLabel: {
    en: 'updated',
    ru: 'обновлено',
    tg: 'наврӯзшуда',
    uz: 'yangilangan',
    ar: 'حُدِّث في'
  },
  measuredOnLabel: {
    en: 'measurements taken',
    ru: 'измерения проведены',
    tg: 'андозҳо гирифта шудааст',
    uz: 'oʻlchovlar oʻtkazilgan',
    ar: 'أُجريت القياسات في'
  },
  supersedesNotice: {
    en: 'This note supersedes an earlier one.',
    ru: 'Эта заметка заменяет более раннюю.',
    tg: 'Ин назарӣ мавзуи назарҳи қаблӣ аст.',
    uz: 'Bu maqola avvalgisini almashtiradi.',
    ar: 'هذه الملاحظة تحلّ محل ملاحظة أسبق.'
  },
  notesIndexAnswer: {
    en: '{count} notes on how the times are calculated, what was measured to check them, and the cases where a measurement changed the answer rather than confirming it.',
    ru: '{count} заметок о том, как считаются времена, что измерялось для их проверки и в каких случаях измерение изменило ответ, а не подтвердило его.',
    tg: '{count} назарӣ дар бораи он, ки вақтҳо чӣ гуна ҳисоб мешаванд, барои санҷидани онҳо чӣ чен шуд ва дар кадом ҳолатҳо андозӣ ҷавобро иваз кард, на ин ки тасдиқ кард.',
    uz: '{count} maqola: vaqtlar qanday hisoblanadi, ularni tekshirish uchun nima oʻlchandi, va qaysi holatlarda oʻlchov javobni tasdiqlash emas, uni oʻzgartirdi.',
    ar: '{count} ملاحظة عن كيفية حساب الأوقات، وما قيس للتحقق منها، والحالات التي غيّر فيها القياس الجواب بدل أن يؤكده.'
  },
  notesIndexCount: {
    en: '{count} notes',
    ru: '{count} заметок',
    tg: '{count} назарӣ',
    uz: '{count} maqola',
    ar: '{count} ملاحظة'
  },
  measuredShort: {
    en: 'measured',
    ru: 'измерено',
    tg: 'андозӣ',
    uz: 'oʻlchangan',
    ar: 'قِيست في'
  },
  /**
   * Shown on a note in a language it was not written in, including the English case.
   * "Translated from" is the honest word here and "originally published in" is not:
   * a reader deciding whether to trust a figure is asking where the measurement was
   * made, and the answer is the language of the sentence that reports it, not the
   * language the page happens to be served in.
   */
  originalIn: {
    en: 'Original: {language}.',
    ru: 'Оригинал: {language}.',
    tg: 'Асли матн: {language}.',
    uz: 'Asl matn: {language}.',
    ar: 'الأصل: {language}.'
  },

  // -------------------------------------------------------------------------
  // The 404
  // -------------------------------------------------------------------------
  //
  // Its own group because a 404 is where a reader is least able to cope with being
  // addressed in a language they do not read. They arrived by mistyping a place slug or
  // by following a link that moved, and the page's whole job is to get them somewhere
  // useful in the next click.

  notFoundMeta: {
    en: 'This address does not exist. The {count} countries published here are below, with their accuracy figures.',
    ru: 'По этому адресу ничего нет. Ниже — {count} стран, которые здесь публикуются, с их цифрами точности.',
    tg: 'Дар ин сураифа чизе нест. Дар зерида {count} давлатҳое, ки дар ин ҷо наш мешаванд, бо рақамҳои дақиқияшон.',
    uz: 'Bu manzilda narsa yoʻq. Quyida shu yerda eʼlon qilinadigan {count} mamlakat, ularning aniqlik koʻrsatkichlari bilan.',
    ar: 'لا يوجد شيء على هذا العنوان. في الأسفل الدول الـ{count} المنشورة هنا، مع أرقام دقّتها.'
  },
  notFoundPlaces: {
    en: 'If you were looking for a place, it is in one of these countries. Each page names every place it publishes and how far that place’s times have been checked.',
    ru: 'Если вы искали населённый пункт, он входит в одну из этих стран. На каждой странице перечислены все публикуемые места и то, насколько проверены времена для каждого из них.',
    tg: 'Агар шумо маконоер чухӣ мекарде, он дар яке аз ин давлатҳост. Дар ҳар як саҳифа ҳамаи маконоҳои нашршаванда ва дараҷаи санҷиши вақтҳои онҳо навишта шудааст.',
    uz: 'Agar siz aholi punktini izlagan boʻlsangiz, u ushbu mamlakatlardan birida. Har bir sahifada nashr etilgan barcha joylar va oʻsha joyning vaqtlari qanchalik tekshirilgani koʻrsatilgan.',
    ar: 'إن كنت تبحث عن بلدية، فهي في إحدى هذه الدول. تذكر كل صفحة كل بلدة تنشرها ومدى ما جرى فحص أوقات تلك البلدة.'
  },
  worstFieldShort: {
    en: 'worst field of a day {min} min',
    ru: 'худшее поле дня {min} мин',
    tg: 'хубалан рӯз {min} дақиқа',
    uz: 'bir kundagi eng yomoni {min} daq',
    ar: 'أسوأ صلوات اليوم {min} د'
  },
  publishesIntervalsShort: {
    en: 'publishes intervals',
    ru: 'публикует интервалы',
    tg: 'бурӯзаҳо мебарорад',
    uz: 'oraliq intervallar eʼlon qiladi',
    ar: 'ينشر مددًا لا أوقاتًا'
  },
  placesInCountry: {
    en: '{count} places',
    ru: '{count} мест',
    tg: '{count} маконо',
    uz: '{count} joy',
    ar: '{count} بلدية'
  },

  // -------------------------------------------------------------------------
  // The country hub
  // -------------------------------------------------------------------------

  countryHubMeta: {
    en: 'Prayer times for {count} places in {country}, computed by solar altitude and checked against the published timetable. Method {method}, {madhhab}.',
    ru: 'Время намаза для {count} мест в {country}: рассчитано по высоте солнца и сверено с опубликованным расписанием. Метод {method}, {madhhab}.',
    tg: 'Вақти намоз барои {count} маконо дар {country}: бо баландоҳи офтоб ҳисоб шуда ва бо рӯйхати нашршуда санҷида шудааст. Усул {method}, {madhhab}.',
    uz: '{country} dagi {count} joy uchun namoz vaqtlari: quyosh balandligi boʻyicha hisoblangan va nashr etilgan jadval bilan solishtirilgan. Usul {method}, {madhhab}.',
    ar: 'أوقات الصلاة لـ{count} بلدية في {country}، محسوبة بارتفاع الشمس ومقارَنة بالجدول المنشور. الطريقة {method}، والمذهب {madhhab}.'
  },
  countryHubAnswer: {
    en: '{count} places are published for {country}. Times use the {method} method with the {madhhab} madhhab{accuracy}.',
    ru: 'Для {country} публикуется {count} мест. Времена считаются методом {method} с мазхабом {madhhab}{accuracy}.',
    tg: 'Барои {country} {count} маконо наш мешавад. Вақтҳо бо усули {method} ва мазҳаби {madhhab} ҳисоб мешаванд{accuracy}.',
    uz: '{country} uchun {count} joy nashr etilgan. Vaqtlar {method} usuli va {madhhab} mazhabida hisoblanadi{accuracy}.',
    ar: 'تُنشر {count} بلدية لـ{country}. تُحسَب الأوقات بطريقة {method} بالمذهب {madhhab}{accuracy}.'
  },
  /**
   * The accuracy clause, appended to the hub's opening sentence.
   *
   * A separate string with an empty default rather than a `{accuracy}` placeholder,
   * because the clause is conditionally present and a placeholder that resolves to an
   * empty string leaves a dangling semicolon where the reader can see it. A sentence
   * that only exists when it has something to say is the honest shape.
   */
  countryHubAccuracyClause: {
    en: '; against {records} published times the worst field of a day averaged {min} minutes',
    ru: '; на {records} опубликованных временах худшее поле дня в среднем составляло {min} минуты',
    tg: '; дар {records} вақти нашршуда хубалан рӯз ба ҳисоби миёнгуна {min} дақиқа буд',
    uz: '; nashr etilgan {records} vaqt boʻyicha bir kundagi eng yomoni oʻrtacha {min} daqiqa',
    ar: '; مقابل {records} وقتًا منشورًا، كان أسوأ صلوات اليوم بمعدل {min} دقيقة'
  },
  countryHubAccuracyWindows: {
    en: '; the authority publishes each prayer as an interval, and the computed time falls inside {inside} of {total} of them',
    ru: '; орган публикует каждую молитву как интервал, и рассчитанное время попадает внутрь {inside} из {total} таких интервалов',
    tg: '; муассиса ҳар як молиттро ҳамчун бурӯза мебарорад, ва вақти ҳисобшуда дар {inside} аз {total} чунин бурӯза ҷой мегирад',
    uz: '; rasmiy tashkilot har bir namozni oraliq interval sifatida eʼlon qiladi va hisoblangan vaqt {total} tadan {inside} tasiga tushadi',
    ar: '; تنشر الجهة كل صلاة كمدة، ويقع الوقت المحسوب داخل {inside} من {total} منها'
  },
  countryHowHeading: {
    en: 'How the calculation works here',
    ru: 'Как здесь считается',
    tg: 'Дар ин ҷо чӣ гуна ҳисоб мешавад',
    uz: 'Bu yerdagi hisoblash',
    ar: 'كيف يُحسَب هنا'
  },
  countryHowBody: {
    en: 'Fajr and Isha are sun altitudes below the horizon; sunrise and sunset use the standard refraction value of 0.833 degrees; Asr is the shadow rule, and the madhhab decides its ratio. Dhuhr is true solar noon. Each prayer carries a small local convention on top, because authorities differ on whether they publish the astronomical instant or a rounded or delayed one.',
    ru: 'Фаджр и Иша — высоты солнца ниже горизонта; восход и закат используют стандартное значение рефракции 0,833°; Аср — правило тени, и его коэффициент определяет мазхаб. Зухр — истинный полдень. Поверх этого к каждой молитве добавляется небольшая местная условность, потому что органы власти расходятся во мнении, публикуют ли они астрономический момент или округлённый, или отложенный.',
    tg: 'Фаҷр ва Ишо азомати офтоб дар зери уфуқ мебошанд; толикодӯз бақар ва ғуруб аз қимати стандартии рефраксия 0,833 дараҷа истифода мекунанд; Аср қоидаи соя аст ва мазҳаб нисбати онро муайян мекунад. Зуҳр рухони марказӣ аст. Ба ҳар як молитт як конвенсияи маҳалӣ хурд афзуд мешавад, зеро муассисаҳо дар ин баён мувофиқ нестанд, ки офтоби онҳо лаҳзаи астрономиро бароварда мэъянд ё ҳақдод ва ё дертар.',
    uz: 'Fajr va Isha — quyoshning ufq ostidagi balandligi; quyosh chiqishi va botishi uchun standart refraksiya qiymati 0,833° ishlatiladi; Asr — soya qoidasi, uning nisbiini mazhab belgilaydi. Zuhr — haqiqiy quyosh choqishi vaqti. Har bir namoz ustiga kichik mahalliy shart qoʻshiladi, chunki rasmiy tashkilotlar astronomik onni nashr qiladimi yoki yumaloqlagan yoki kechiktirilgan onni nashr qiladimi borasida farq qiladi.',
    ar: 'الفجر والعشاء ارتفاعان للشمس تحت الأفق؛ والشروق والغروب يستخدمان قيمة الانكسار القياسية 0.833 درجة؛ والعصر قاعدة الظل، والمذهب هو الذي يحدّد نسبتها. الظهر هو الزوال الحقيقي. ويُضاف فوق كل صلاة عُرف محلي صغير، لأن الجهات تختلف في هل تنشر اللحظة الفلكية أم لحظة مقرّبة أو مؤجَّلة.'
  },
  countryMethodLink: {
    en: 'Full method, angles and how they were solved',
    ru: 'Метод целиком, углы и как они подобраны',
    tg: 'Усули пурра, кӯҳҳо ва чӣ гуна муайян шуданд',
    uz: 'Toʻliq usul, burchaklar va ular qanday aniqlangan',
    ar: 'الطريقة كاملة والزوايا وكيف حُدِّدت'
  },
  countryAccuracyLink: {
    en: 'Accuracy per country',
    ru: 'Точность по странам',
    tg: 'Дақиқӣ бо мувофиқи давлат',
    uz: 'Davlatlar kesimidagi aniqlik',
    ar: 'الدقة لكل بلد'
  },
  homeBreadcrumb: {
    en: 'Home',
    ru: 'Главная',
    tg: 'Асоси',
    uz: 'Bosh sahifa',
    ar: 'الرئيسية'
  },
  languageSwitchLabel: {
    en: 'Language',
    ru: 'Язык',
    tg: 'Забон',
    uz: 'Til',
    ar: 'اللغة'
  },

  // -------------------------------------------------------------------------
  // The country hub's verification block and its three lists
  // -------------------------------------------------------------------------

  checkedHeading: {
    en: 'What has actually been checked',
    ru: 'Что действительно проверено',
    tg: 'Воқти воқта фраҳ карда шуд',
    uz: 'Nima haqiqatan tekshirildi',
    ar: 'ما الذي فُحص فعلًا'
  },
  checkedPublishedTimes: {
    en: 'Published times compared',
    ru: 'Опубликованных времён сравнено',
    tg: 'Вақти нашршуда муқоиса шуд',
    uz: 'Nashr etilgan vaqtlar solishtirildi',
    ar: 'أوقات منشورة قُورنت'
  },
  checkedRecordsSpots: {
    en: '{records} across {spots} places, {from} to {to}.',
    ru: '{records} в {spots} местах, с {from} по {to}.',
    tg: '{records} дар {spots} маконо, аз {from} то {to}.',
    uz: '{spots} joyda {records}, {from} dan {to} gacha.',
    ar: '{records} عبر {spots} بلدية، من {from} إلى {to}.'
  },
  checkedNone: {
    en: 'None held.',
    ru: 'Ничего не хранится.',
    tg: 'Ҳеҷ чиз нигоҳ дорӯшт нашудааст.',
    uz: 'Hech narsa saqlanmagan.',
    ar: 'لا شيء محفوظ.'
  },
  checkedOfThese: {
    en: 'Of these {count} places',
    ru: 'Из этих {count} мест',
    tg: 'Аз ин {count} маконо',
    uz: 'Ushbu {count} joydan',
    ar: 'من هذه {count} البلدة'
  },
  checkedOfTheseBody: {
    en: '{verified} sit within 25 km of a place that was checked. The remaining {rest} are computed for their own coordinates and timezone from the same method, and are not individually verified.',
    ru: '{verified} находятся в пределах 25 км от проверенного места. Остальные {rest} рассчитаны по собственным координатам и часовому поясу тем же методом и индивидуально не проверены.',
    tg: '{verified} дар масофаи 25 км аз маконои тафтишшуда ҷойгиранд. Болотарин {rest} аз координата ва мантиқаи вақти худи худ бо ҳамин усул ҳисоб шудаанд ва алоҳида санҷида нашудаанд.',
    uz: '{verified} tekshirilgan joydan 25 km ichida joylashgan. Qolgan {rest} oʻz koordinatalari va vaqt zonasi boʻyicha shu usul bilan hisoblangan va alohida tekshirilmagan.',
    ar: '{verified} تقع ضمن 25 كم من مكان فُحص. أما البقية {rest} فمحسوبة من إحداثياتها ومنطقتها الزمنية بالطريقة نفسها، ولم تُفحص فرادى.'
  },
  checkedWorstField: {
    en: 'Worst field of a day',
    ru: 'Худшее поле дня',
    tg: 'Хубалан рӯз',
    uz: 'Bir kundagi eng yomoni',
    ar: 'أسوأ صلوات اليوم'
  },
  checkedWorstFieldBody: {
    en: 'Mean {mean} minutes, maximum {worst} minutes, over the records above.',
    ru: 'В среднем {mean} минуты, максимум {worst} минут, по приведённым выше записям.',
    tg: 'Ба ҳисоби миёнгуна {mean} дақиқа, болотарин {worst} дақиқа, аз рӯйхати боло.',
    uz: 'Oʻrtacha {mean} daqiqa, eng koʻpi {worst} daqiqa, yuqoridagi yozuvlar boʻyicha.',
    ar: 'بمعدل {mean} دقيقة، وأقصاه {worst} دقيقة، على السجلات أعلاه.'
  },
  checkedIntervalsTitle: {
    en: 'This authority publishes intervals',
    ru: 'Этот орган публикует интервалы',
    tg: 'Ин муассиса бурӯзаҳо мебарорад',
    uz: 'Bu tashkilot oraliq intervallar eʼlon qiladi',
    ar: 'هذه الجهة تنشر مددًا'
  },
  checkedIntervalsBody: {
    en: 'Each prayer is printed as a begin-to-end range. The times here are our computation, not the authority’s own figures.',
    ru: 'Каждая молитва печатается как диапазон от начала до конца. Времена здесь — наш расчёт, а не данные органа власти.',
    tg: 'Ҳар як молитт ҳамчун бурӯза аз оғоз то охир чоп мешавад. Вақтҳои ин ҷо ҳисоби мост, на рақамҳои худи муассиса.',
    uz: 'Har bir namoz boshidan oxirigacha oraliq sifatida chiqariladi. Bu yerdagi vaqtlar — bizning hisobimiz, tashkilotniki emas.',
    ar: 'كل صلاة تُطبع مدةً من بدايتها إلى نهايتها. الأوقات هنا حسابنا، لا أرقام الجهة نفسها.'
  },
  regionsHeading: {
    en: 'Regions',
    ru: 'Регионы',
    tg: 'Мавзӯъҳо',
    uz: 'Viloyatlar',
    ar: 'المناطق'
  },
  regionPopulation: {
    en: '{n}k population',
    ru: 'население {n} тыс.',
    tg: 'аҳолияти {n} ҳазор',
    uz: 'aholi {n} ming',
    ar: 'عدد السكان {n} ألفًا'
  },
  regionlessHeading: {
    en: '{count} places with no region recorded',
    ru: '{count} мест, у которых регион не записан',
    tg: '{count} маконо, ки барои онҳо мавзӯъ сахт нашудааст',
    uz: 'Viloyati qayd etilmagan {count} joy',
    ar: '{count} بلدية لا تُسجَّل لها منطقة'
  },
  regionlessBody: {
    en: 'The gazetteer lists these settlements with an administrative code of "not known", so there is no division to place them in. They are published anyway — they are places people live and ask about — under the country rather than under an invented region.',
    ru: 'Газетир перечисляет эти населённые пункты с административным кодом «неизвестно», поэтому поместить их некуда. Они всё равно публикуются — это места, где живут люди и которые они спрашивают, — под страной, а не под выдуманным регионом.',
    tg: 'Газетир ин маконоҳоро бо коди маъмурӣ «маълум нест» саҳ мекунад, бинобар ин онҳоро дар куҷо гузоран мумкин нест. Онҳо аз ҳама ҳолат нашр мешаванд — инҷо одамон зиндагӣ мекунанд ва дар бораи онҳо мепурсанд — зери давлат, на зери як мавзӯъи ихтироӣ.',
    uz: 'Gazetir ushbu aholi punktlarini maʼmuriy kodi "maʼlum emas" bilan keltiradi, shuning uchun ularni joylash oʻrn yoʻq. Ular baribir eʼlon qilinadi — ular odamlar yashaydigan va soʻraydigan joylar — davlat ostida, oʻylab topilgan viloyat ostida emas.',
    ar: 'يسجّل المعجم هذه البلدات برمز إداري «غير معروف»، فلا قسم يمكن وضعها فيه. وهي تُنشر على أي حال — إنها أماكن يسكنها الناس ويسألون عنها — تحت البلد لا تحت منطقة مُختلَعة.'
  },
  largestHeading: {
    en: 'Largest places',
    ru: 'Крупнейшие населённые пункты',
    tg: 'Калонтарин маконоҳо',
    uz: 'Eng katta joylar',
    ar: 'أكبر البلديات'
  },
  tierSeat: {
    en: 'regional centre',
    ru: 'областной центр',
    tg: 'маркази вилоят',
    uz: 'viloyat markazi',
    ar: 'مركز محافظة'
  },
  tierSettlement: {
    en: 'settlement',
    ru: 'населённый пункт',
    tg: 'маконо',
    uz: 'aholi punkti',
    ar: 'بلدة'
  },
  checkedNearby: {
    en: 'checked nearby',
    ru: 'проверено рядом',
    tg: 'дар наздикӣ санҷида шудааст',
    uz: 'yaqinda tekshirilgan',
    ar: 'فُحصت قريبةً'
  },
  peopleCount: {
    en: '{n} people',
    ru: '{n} жителей',
    tg: '{n} нафар аҳолӣ',
    uz: '{n} aholi',
    ar: '{n} نسمة'
  },
  restOnRegionPages: {
    en: 'The remaining {count} are listed on the region pages{caveat}.',
    ru: 'Остальные {count} перечислены на страницах регионов{caveat}.',
    tg: 'Болотарин {count} дар саҳифаҳои мавзӯъҳо оварда шудаанд{caveat}.',
    uz: 'Qolgan {count} viloyat sahifalarida koʻrsatilgan{caveat}.',
    ar: 'البقية {count} مدرجة في صفحات المناطق{caveat}.'
  },
  restCaveatRegionless: {
    en: ', not counting the {count} with no region',
    ru: ', без учёта {count} без региона',
    tg: ', бидуни ҳисобгирии {count} бе мавзӯъ',
    uz: ', viloyatsiz {count} hisobga oʻlinmagan',
    ar: '، دون حساب الـ{count} بلا منطقة'
  },
  restCaveatShare: {
    en: '; {inRegions} of {total} places are in a region',
    ru: '; в регионах {inRegions} из {total} мест',
    tg: '; дар мавзӯъҳо {inRegions} аз {total} маконо',
    uz: '; viloyatlarda {total} joydan {inRegions} tasi',
    ar: '؛ في المناطق {inRegions} من {total} بلدية'
  },
  noPopulation: {
    en: 'population not recorded',
    ru: 'население не указано',
    tg: 'аҳолия сахт нашудааст',
    uz: 'aholi qayd etilmagan',
    ar: 'عدد السكان غير مسجّل'
  },

  // -------------------------------------------------------------------------
  // The month page
  // -------------------------------------------------------------------------
  //
  // Its own group because it is the most multiplied page type on the site: 1,642 places
  // times five locales is 8,210 of the 17,000 addresses. A sentence left in English here
  // is not one English paragraph, it is eight thousand.

  monthCheckedHeading: {
    en: 'How far these have been checked',
    ru: 'Насколько это проверено',
    tg: 'Ин то чӣ гуна санҷида шудааст',
    uz: 'Bular qanchalik tekshirilgan',
    ar: 'إلى أي حد فُحصت هذه'
  },
  monthSolvedShort: {
    en: 'solved, not published.',
    ru: 'подобраны, не опубликованы.',
    tg: 'муайян шудаанд, нашр нашудаанд.',
    uz: 'aniqlangan, eʼlon qilinmagan.',
    ar: 'حُدِّدت بالاستدلال، غير منشورة.'
  },
  monthMethodLink: {
    en: 'full method',
    ru: 'метод целиком',
    tg: 'усули пурра',
    uz: 'toʻliq usul',
    ar: 'الطريقة كاملة'
  },
  monthCheckedBody: {
    en: '{records} published times across {spots} places. Worst field of a day averaged {mean} minutes, maximum {worst}.',
    ru: '{records} опубликованных времён в {spots} местах. Худшее поле дня в среднем {mean} минуты, максимум {worst}.',
    tg: '{records} вақти нашршуда дар {spots} маконо. Хубалан рӯз ба ҳисоби миёнгуна {mean} дақиқа, болотарин {worst}.',
    uz: '{spots} joyda nashr etilgan {records} vaqt. Bir kundagi eng yomoni oʻrtacha {mean} daqiqa, eng koʻpi {worst}.',
    ar: '{records} وقتًا منشورًا في {spots} بلدية. أسوأ صلوات اليوم بمعدل {mean} دقيقة، وأقصاه {worst}.'
  },
  monthPerCountryLink: {
    en: 'per-country figures',
    ru: 'цифры по странам',
    tg: 'рақамҳо бо мувофиқи давлат',
    uz: 'davlatlar kesimidagi raqamlar',
    ar: 'أرقام كل بلد'
  },
  monthAllCurrent: {
    en: 'All current times for {name}',
    ru: 'Все текущие времена для {name}',
    tg: 'Ҳамаи вақтҳои ҷорӣ барои {name}',
    uz: '{name} uchun barcha joriy vaqtlar',
    ar: 'كل الأوقات الحالية لـ{name}'
  },
  monthIshaNextDay: {
    en: 'falls after local midnight',
    ru: 'наступает после полуночи по местному времени',
    tg: 'баъди нимшани рӯзӣ меафтад',
    uz: 'mahalliy yarim kechadan keyin',
    ar: 'يحدث بعد منتصف الليل المحلي'
  },

  // -------------------------------------------------------------------------
  // The accuracy page
  // -------------------------------------------------------------------------
  //
  // The page that carries the site's central claim, and the one an answer engine is most
  // likely to quote. Its table headers are the most machine-read part of the whole site,
  // so they are strings rather than literals: a header left in English is an English
  // label on a table whose numbers are the site's defence.

  accuracyAnswer: {
    en: 'Against published timetables, {records} times were compared across {spots} distinct places. The figure quoted is the worst of the six prayers on a given day, averaged over the days, because a reader asks about one prayer and not about the average of six.',
    ru: 'С опубликованными расписаниями сверено {records} времён в {spots} различных местах. Указывается худшее из шести молитв за конкретный день, усреднённое по дням, потому что читателя интересует одна молитва, а не среднее по шести.',
    tg: 'Бо рӯйхатҳои нашршуда {records} вақт дар {spots} маконои гунун муқоиса шуд. Рақами зикршуда хубалан шаш молитт дар як рӯз аст, ки ба ҳисоби миёнгуна аз рӯзҳо — зеро хонанда дар бораи як молитт мепурсад, на дар бораи миёни шаш рақам.',
    uz: 'Nashr etilgan jadvallar bilan {spots} xil joyda {records} vaqt solishtirildi. Koʻrsatilgan raqam — oltita namozdan bir kunda eng yomoni, kunlar boʻyicha oʻrtacha, chunki oʻquvchi bitta namoz haqida soʻraydi, oltita raqamning oʻrtachasi haqida emas.',
    ar: 'مقابل الجداول المنشورة قُورنت {records} وقتًا في {spots} بلدية مختلفة. الرقم المذكور هو أسوأ الصلوات الست في يوم معيّن، معدَّلًا على الأيام، لأن القارئ يسأل عن صلاة واحدة لا عن متوسط ستّة أرقام.'
  },
  accuracyWhatMeasured: {
    en: 'What was measured',
    ru: 'Что измерялось',
    tg: 'Чӣ чен шуд',
    uz: 'Nima oʻlchandi',
    ar: 'ما الذي قيس'
  },
  accuracyCaption: {
    en: 'Difference from the published timetable, in minutes',
    ru: 'Отличие от опубликованного расписания, в минутах',
    tg: 'Фарқ аз рӯйхати нашршуда, ба дақиқа',
    uz: 'Nashr etilgan jadvaldan farqi, daqiqada',
    ar: 'الفارق عن الجدول المنشور، بالدقائق'
  },
  accuracyThCountry: {
    en: 'Country',
    ru: 'Страна',
    tg: 'Давлат',
    uz: 'Davlat',
    ar: 'البلد'
  },
  accuracyThRecords: {
    en: 'Times compared',
    ru: 'Времён сверено',
    tg: 'Вақтҳои муқоисашуда',
    uz: 'Solishtirilgan vaqtlar',
    ar: 'أوقات قُورنت'
  },
  accuracyThSpots: {
    en: 'Distinct places',
    ru: 'Разных мест',
    tg: 'Маконои гунун',
    uz: 'Xil joylar',
    ar: 'بلديات متمايزة'
  },
  accuracyThPeriod: {
    en: 'Period',
    ru: 'Период',
    tg: 'Давр',
    uz: 'Davr',
    ar: 'المدة'
  },
  accuracyThWorstMean: {
    en: 'Worst field, mean',
    ru: 'Худшее поле, среднее',
    tg: 'Хубалан, миёнгуна',
    uz: 'Eng yomoni, oʻrtacha',
    ar: 'أسوأ صلوات اليوم، المعدل'
  },
  accuracyThWorstDay: {
    en: 'Worst single day',
    ru: 'Худший день',
    tg: 'Болотарин як рӯз',
    uz: 'Eng yomon bir kun',
    ar: 'أسوأ يوم منفرد'
  },
  accuracyIntervalsHeading: {
    en: 'Authorities that publish intervals rather than times',
    ru: 'Органы, публикующие интервалы, а не времена',
    tg: 'Муассисаҳое, ки бурӯзаҳо мебароранд, на вақт',
    uz: 'Vaqt emas, oraliq interval eʼlon qiluvchi tashkilotlar',
    ar: 'الجهات التي تنشر مددًا لا أوقاتًا'
  },
  accuracyIntervalsBody: {
    en: '{country} prints each prayer as a begin-to-end range. The calculation falls inside {inside} of {total} of the published windows{gap}. The site shows its own computed time for these places and says so on the page, rather than presenting it as the authority’s figure.',
    ru: '{country} печатает каждую молитву как диапазон от начала до конца. Расчёт попадает внутрь {inside} из {total} опубликованных интервалов{gap}. Сайт показывает для этих мест своё рассчитанное время и говорит об этом на странице, а не выдаёт его за данные органа власти.',
    tg: '{country} ҳар як молиттро ҳамчун бурӯза аз оғоз то охир чоп мекунад. Ҳисоб дар {inside} аз {total} нашршудаи бурӯзаҳо ҷой мегирад{gap}. Сайт барои ин маконоҳо вақти ҳисобшудаи худро нишон медиҳад ва дар саҳифа мегӯяд, на ин ки онро рақами муассиса пеш мекунад.',
    uz: '{country} har bir namozni boshidan oxirigacha oraliq sifatida chiqaradi. Hisoblash {total} ta nashr etilgan intervaldan {inside} tasiga tushadi{gap}. Sayt bu joylar uchun oʻz hisoblangan vaqtini koʻrsatadi va sahifada buni aytadi — tashkilotniki deb taqdim etmaydi.',
    ar: 'تطبع {country} كل صلاة مدةً من بدايتها إلى نهايتها. يقع الحساب داخل {inside} من {total} من المدد المنشورة{gap}. ويعرض الموقع هنا وقته المحسوب ويقول ذلك في الصفحة، لا يقدّمه رقمًا للجهة.'
  },
  accuracyIntervalsGap: {
    en: ', and when it falls outside it is {gap} minutes before the window opens',
    ru: ', а когда попадает вне — на {gap} минут до открытия интервала',
    tg: ', ва берун аз он ҳаст, {gap} дақиқа пеш аз кушодашавии бурӯза аст',
    uz: ', va tashqarida boʻlsa, interval ochilishidan {gap} daqiqa oldin',
    ar: '، وإذا وقع خارجها فقبل فتح المدة بـ{gap} دقيقة'
  },
  accuracyWhereFrom: {
    en: 'Where the figures come from, per country',
    ru: 'Откуда цифры, по странам',
    tg: 'Рақамҳо аз куҷо омадаанд, бо мувофиқи давлат',
    uz: 'Raqamlar qayerdan, davlatlar kesimida',
    ar: 'من أين الأرقام، لكل بلد'
  },
  accuracyMadhhab: {
    en: 'Madhhab',
    ru: 'Мазхаб',
    tg: 'Мазҳаб',
    uz: 'Mazhab',
    ar: 'المذهب'
  },
  accuracyNotStated: {
    en: 'not stated',
    ru: 'не указан',
    tg: 'дар ёзилмааст',
    uz: 'koʻrsatilmagan',
    ar: 'غير مذكور'
  },
  accuracySolvedNote: {
    en: ' · parameters solved, not published by the authority',
    ru: ' · параметры подобраны, органом власти не опубликованы',
    tg: ' · параметрҳо муайян шудаанд, аз таҷрибаи худ бароварда нашудаанд',
    uz: ' · parametrlar aniqlangan, rasmiy tashkilot eʼlon qilmagan',
    ar: ' · حُدِّدت المعاملات بالاستدلال ولم تنشرها الجهة'
  },
  accuracyEvidence: {
    en: 'Evidence',
    ru: 'Доказательства',
    tg: 'Шаҳодатҳо',
    uz: 'Dalillar',
    ar: 'الأدلة'
  },
  accuracyEvidenceWindows: {
    en: '{records} published intervals at {spots} place, {from} to {to}.',
    ru: '{records} опубликованных интервалов в {spots} месте, с {from} по {to}.',
    tg: '{records} бурӯзаи нашршуда дар {spots} маконо, аз {from} то {to}.',
    uz: '{spots} joyda nashr etilgan {records} oraliq interval, {from} dan {to} gacha.',
    ar: '{records} مدة منشورة في {spots} بلدية، من {from} إلى {to}.'
  },
  accuracyEvidenceSingle: {
    en: '{records} published times at {spots} places, {from} to {to}, from {sources}.',
    ru: '{records} опубликованных времён в {spots} местах, с {from} по {to}, из {sources}.',
    tg: '{records} вақти нашршуда дар {spots} маконо, аз {from} то {to}, аз {sources}.',
    uz: '{spots} joyda nashr etilgan {records} vaqt, {from} dan {to} gacha, {sources}dan.',
    ar: '{records} وقتًا منشورًا في {spots} بلدية، من {from} إلى {to}، من {sources}.'
  },
  accuracyCovered: {
    en: 'Covered places',
    ru: 'Охваченные места',
    tg: 'Пӯшда маконоҳо',
    uz: 'Qamrab olingan joylar',
    ar: 'البلديات المشمولة'
  },
  accuracyCoveredBody: {
    en: '{covered} of the {total} published places sit within 25 km of a place that was checked ({share}%). Places outside that are computed from their own coordinates and timezone by the same method, and are not individually verified.',
    ru: '{covered} из {total} опубликованных мест находятся в пределах 25 км от проверенного места ({share}%). Остальные рассчитаны по собственным координатам и часовому поясу тем же методом и индивидуально не проверены.',
    tg: '{covered} аз {total} маконои нашршуда дар масофаи 25 км аз маконои тафтишшуда ҷойгиранд ({share}%). Болотарин бо координата ва мантиқаи вақти худи худ ва ҳамин усул ҳисоб шудаанд ва алоҳида санҷида нашудаанд.',
    uz: 'Nashr etilgan {total} joydan {covered} tasi tekshirilgan joydan 25 km ichida joylashgan ({share}%). Qolganlari oʻz koordinatalari va vaqt zonasi boʻyicha shu usul bilan hisoblangan va alohida tekshirilmagan.',
    ar: '{covered} من الـ{total} بلدية منشورة تقع ضمن 25 كم من مكان فُحص ({share}%). وما عدا ذلك يُحسَب من إحداثياته ومنطقته الزمنية بالطريقة نفسها، ولم يُفحص فردية.'
  },
  accuracyPlacesCompared: {
    en: 'Places compared',
    ru: 'Сравнено в местах',
    tg: 'Маконоҳои муқоисашуда',
    uz: 'Solishtirilgan joylar',
    ar: 'البلديات المقارَنة'
  },
  accuracyNotVerifiedHeading: {
    en: 'What is not verified',
    ru: 'Что не проверено',
    tg: 'Чӣ санҷида нашудааст',
    uz: 'Nima tekshirilmagan',
    ar: 'ما غير مفحوص'
  },
  accuracySingleDayBody: {
    en: '{countries} rests on a single published day. One day at one place cannot separate a shadow factor from a latitude term, so the parameters behind those figures are consistent rather than confirmed, and the site labels them so.',
    ru: '{countries} опирается на единственный опубликованный день. Один день в одном месте не позволяет отделить коэффициент тени от широтного члена, поэтому параметры за этими цифрами согласованы, а не подтверждены, и сайт так их и помечает.',
    tg: '{countries} танҳо ба як рӯзи нашршуда тая мекунад. Як рӯз дар як маконо наметавонад коэффитсенти соя аз азои кӯҳоиё ҷудо шавад, бинобар ин параметрҳои паси ин рақамҳо ҳамгиронанд, на тасдиқшуда, ва сайт ҳамин қайд мекунад.',
    uz: '{countries} bitta nashr etilgan kunga tayanadi. Bitta kun bitta joyda soya koeffitsientini kenglikhadagi haddan ajratib boʻlmaydi, shuning uchun bu raqamlar ortidagi parametrlar mos keladi, tasdiqlangan emas, va sayt shunday belgilaydi.',
    ar: 'تعتمد {countries} على يوم منشور واحد. يوم واحد في مكان واحد لا يمكنه فصل معامل الظل عن حدّ خط العرض، فالمعاملات وراء هذه الأرقام متسقة لا مؤكَّدة، والموقع يصفها كذلك.'
  },
  accuracyNotVerifiedBody: {
    en: 'No published timetable is held for the large majority of the {total} places on this site. A place page says which it is: if no checked place is within 25 km, the page states that the times are computed and not verified for that settlement.',
    ru: 'Опубликованного расписания нет для подавляющего большинства из {total} мест на этом сайте. Страница места говорит, к какому именно: если в пределах 25 км нет проверенного места, страница сообщает, что времена для этого населённого пункта рассчитаны и не проверены.',
    tg: 'Барои беш аз ҳазари як маконо дар ин сайт рӯйхати нашршуда мавҷуд нест. Саҳифаи маконо мегӯяд, ки кадом: агар дар масофаи 25 км маконои тафтишшуда набошад, саҳифа аз ҳолат хабар медиҳад, ки вақтҳо барои ин аҳоли пункт ҳисоб шуда ва тафтиш нашудаанд.',
    uz: 'Bu saytdagi {total} joyning katta qismi uchun nashr etilgan jadval mavjud emas. Joy sahifasi qaysini aytadi: agar 25 km ichida tekshirilgan joy boʻlmasa, sahifa shuni aytadiki, bu aholi punkti uchun vaqtlar hisoblangan va tekshirilmagan.',
    ar: 'لا يوجد جدول منشور لمعظم الـ{total} بلديات في هذا الموقع. وتذكر كل صفحة بلدية أيّها: فإن لم تكن هناك بلدية مفحوصة ضمن 25 كم، تقول الصفحة إن الأوقات محسوبة وغير مفحوصة لتلك البلدة.'
  },
  accuracyWhyHeading: {
    en: 'Why the worst field rather than the average',
    ru: 'Почему худшее поле, а не среднее',
    tg: 'Чаро хубалан, на миёнгуна',
    uz: 'Nega eng yomoni, oʻrtacha emas',
    ar: 'لماذا أسوأ صلاة لا المتوسط'
  },
  accuracyWhyBody: {
    en: 'Averaging six prayers on a day hides the one that is wrong. Across the Kazakh records a six-field mean of 1.01 minutes corresponded to a Maghrib that averaged 4.35 on its own and accounted for two thirds of the country’s total error. A reader standing in a mosque is asking about their Maghrib, not about a mean of six numbers.',
    ru: 'Усреднение по шести молитвам за день прячет ту, что считается неверно. По казахским записям среднее по шести полям в 1,01 минуты соответствовало магрибу, который сам по себе в среднем равнялся 4,35 и давал две трети всей погрешности по стране. Читатель, стоящий в мечети, спрашивает о своём магрибе, а не о среднем по шести числам.',
    tg: 'Миёнгуна гирифтан аз шаш молитти як рӯз он молиттеро пӯшонад, ки нодуруст аст. Дар рӯйхатҳои Қазоқистон миёни шаш хубалан ба 1,01 дақиқа ба магрибе мувофиқ буд, ки худ аз ӯ дар миёнгуна 4,35 буд ва ду сеҳро як сӯи хатои умумии мамлакатро ташкил мекард. Хонандае, ки дар масҷид истодааст, дар бораи магриби худ мепурсад, на дар бораи миёни шаш рақам.',
    uz: 'Bir kunda oltita namozni oʻrtalash notoʻgʻri hisoblanganini yashiradi. Qozogʻiston yozuvlarida oltita yoʻnalish oʻrtachasi 1,01 daqiqa boʻlgani, oʻziga xos oʻrtachasi 4,35 daqiqa boʻlgan Maghribga mos kelgan edi va mamlakatdagi umumiy xatoning uchdan ikki qismini tashkil etgan. Masjidda turgan oʻquvchi oʻz Maghribi haqida soʻraydi, oltita raqamning oʻrtachasi haqida emas.',
    ar: 'متوسط ستّ صلوات في يوم يخفي التي تُحسب خطأ. وفي السجلات القازاخستانية كان متوسط الحقول الستة 1.01 دقيقة يقابل مغربًا بلغ متوسطه وحده 4.35، وكان ثلثي خطأ البلد كله. والقارئ الواقف في المسجد يسأل عن مغربه، لا عن متوسط ستّة أرقام.'
  },
  accuracyBackToStart: {
    en: 'Back to the start',
    ru: 'Назад в начало',
    tg: 'Бозгашт ба сар',
    uz: 'Boshiga qaytish',
    ar: 'العودة إلى البداية'
  },

  // -------------------------------------------------------------------------
  // Table regions
  // -------------------------------------------------------------------------
  //
  // The accessible name on the scrollable wrapper around each wide table. Not
    // decoration: a region with no accessible name is announced as an unnamed one, and a
    // keyboard user has to know that the arrow keys will scroll it before trying.
  // keyboard user has to know the arrow keys will scroll it before trying.

  timesTableLabel: {
    en: 'Prayer times, scrollable sideways',
    ru: 'Время намаза, прокручивается вбок',
    tg: 'Вақтҳои намоз, ба паҳи гӯл мешавад',
    uz: 'Namoz vaqtlari, yon tomonga silinadi',
    ar: 'أوقات الصلاة، تُمرَّر جانبيًّا'
  },
  accuracyTableLabel: {
    en: 'Accuracy per country, scrollable sideways',
    ru: 'Точность по странам, прокручивается вбок',
    tg: 'Дақиқӣ бо мувофиқи давлат, ба паҳи гӯл мешавад',
    uz: 'Davlatlar kesimidagi aniqlik, yon tomonga silinadi',
    ar: 'الدقة لكل بلد، تُمرَّر جانبيًّا'
    },

  /**
   * The tagline under the wordmark, in the header of every page.
   *
   * It was `SITE_TAGLINE` — one English string from `site.config.mjs` — on all five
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

  // -------------------------------------------------------------------------
  // Month pages — 8,210 addresses
  // -------------------------------------------------------------------------
  //
  // The month page was the first thing localised, because it is 8,210 of the 17,000
  // addresses. The *table* got done. The sentences around it did not: the answer, the
  // caption and the Dataset description were English templates with translated prayer
  // names substituted into them, so a Russian page read
  //
  //   октябрь 2026 in Almaty: Фаджр 04:31, … Иша 18:53 on the 01th.
  //
  // and the caption read
  //
  //   октябрь 2026, местное гражданское время in Asia/Almaty
  //
  // Three things wrong with that, in order of how much they cost. It is not Russian, so a
  // reader concludes nothing. It is the *answer sentence* — the one line on the page an
  // answer engine is meant to parse and the one line a reader reads first. And `01th` is
  // an English ordinal suffix applied to a zero-padded number, which is not a date in any
  // language.
  //
  // It passed every check because the checks ask different questions. `coverage()` asks
  // whether a key is translated; these words were never a key. `verify:notes` asks whether
  // numbers survived translation; the numbers were right. The claim-surface check asks
  // whether the *evidence block* is in the right script; it was.
  //
  // The rule this adds: a localised page may not contain English function words outside a
  // proper noun. That is checkable mechanically, and `verify-site.mjs` now checks it.

  /** The one-line answer, above the table. Six prayers and a day phrase. */
  monthAnswer: {
    en: '{month} {year} in {name}: {prayers} {dayPhrase}.',
    ru: '{month} {year} в городе {name}: {prayers} {dayPhrase}.',
    tg: '{month} {year} дар {name}: {prayers} {dayPhrase}.',
    uz: '{year}-yil {month}da {name} shahri uchun: {prayers} {dayPhrase}.',
    ar: '{month} {year} في {name}: {prayers} {dayPhrase}.'
  },

  /**
   * How to write "on the 1st" in each language, as a phrase rather than a suffix.
   *
   * A suffix was the obvious design and it is wrong: English needs `1st/2nd/3rd/4th` while
   * Russian needs `1-го/2-го`, Tajik `рӯзи 1`, Uzbek `1-kun` and Arabic `يوم 1`. Five
   * different shapes, so the whole phrase is a string and only English carries an ordinal.
   */
  monthDayPhrase: {
    en: 'on the {day}{ordinal}',
    ru: '{day}-го числа',
    tg: 'рӯзи {day}',
    uz: '{day}-kun',
    ar: 'يوم {day}'
  },

  /** The table caption: which month, and what the clock is. */
  monthCaption: {
    en: '{month}, {localTime} in {tz}',
    ru: '{month}, {localTime} в {tz}',
    tg: '{month}, {localTime} дар {tz}',
    uz: '{month}, {localTime} — {tz}',
    ar: '{month}، {localTime} في {tz}'
  },

  /** `Dataset.name`, in the page's language rather than always in English. */
  monthJsonName: {
    en: 'Prayer times, {name}, {month}',
    ru: 'Время намаза, {name}, {month}',
    tg: 'Вақти намоз, {name}, {month}',
    uz: 'Namoz vaqtlari, {name}, {month}',
    ar: 'أوقات الصلاة، {name}، {month}'
  },

  monthJsonDescription: {
    en: 'Every prayer time for {name} in {month}, by local civil day.',
    ru: 'Все времена намаза для {name} за {month}, по местным календарным суткам.',
    tg: 'Ҳамаи вақтҳои намоз барои {name} дар {month}, аз рӯйи рӯзҳои шаҳронии маҳаллӣ.',
    uz: '{name} shahri uchun {month} dagi barcha namoz vaqtlari, mahalliy kunlik hisobda.',
    ar: 'جميع أوقات الصلاة في {name} خلال {month}، بحسب اليوم المدني المحلي.'
  },



  // ---------------------------------------------------------------------------
  // Locale home and region hubs
  // ---------------------------------------------------------------------------
  //
  // The last two page types left entirely in English, on 576 addresses: five locale
  // homes and 571 region hubs. They went unnoticed because nothing measured English.
  // The coverage report reads the strings table, and none of these sentences was ever
  // in it, so a page could report 100% coverage in four languages and be monolingual.
  //
  // `regionAnswer` avoids the predicate over the count on purpose. "of which 1 is an
  // administrative seat / of which 7 are administrative seats" is `1 является центром`
  // against `7 являются центрами` in Russian, and similar in the others — four forms
  // across two counts, each one a chance to ship the wrong variant. A form with no
  // predicate, `Административных центров среди них: 7.`, is grammatical at every count
  // in all five languages and costs nothing.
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


  // ---------------------------------------------------------------------------
  // Locale home and region hubs
  // ---------------------------------------------------------------------------
  //
  // The last two page types left entirely in English, on 576 addresses: five locale
  // homes and 571 region hubs. They went unnoticed because nothing measured English.
  // The coverage report reads the strings table, and none of these sentences was ever
  // in it, so a page could report 100% coverage in four languages and be monolingual.
  //
  // `regionAnswer` avoids the predicate over the count on purpose. "of which 1 is an
  // administrative seat / of which 7 are administrative seats" is `1 является центром`
  // against `7 являются центрами` in Russian, and similar in the others — four forms
  // across two counts, each one a chance to ship the wrong variant. A form with no
  // predicate, `Административных центров среди них: 7.`, is grammatical at every count
  // in all five languages and costs nothing.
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
  /**
   * The bare noun, for a list of notes rather than a note.
   *
   * A separate string rather than `translationNotice.split('.')[0]`, which is what the
   * index did first: splitting a sentence to get a fragment produces something that
   * reads as a label and stops being correct the moment anyone edits the sentence's
   * punctuation. Every string here is written to be used in the place it is used.
   */
  translationShort: {
    en: 'translation',
    ru: 'перевод',
    tg: 'тарҷума',
    uz: 'tarjima',
    ar: 'ترجمة'
  },
  /**
   * How many notes on this index are in another language, said once above the list.
   *
   * Per-item badges are visible and easy to ignore, and a reader who reads the first
   * two titles in English has already decided the Russian section is empty. One line
   * before the list is the only place the fact cannot be missed, and the count matters
   * more than the list of which ones.
   */
  notesBorrowed: {
    en: '{count} of these are in English because they have not been translated yet. The figures are the same; the wording is not.',
    ru: '{count} из них на английском, потому что их ещё не перевели. Цифры те же; изложение другое.',
    tg: '{count} аз инҳо ба забони инглисӣ аст, зеро онҳо ҳанӯз тарҷума нашудаанд. Рақамҳо як хел; баён не.',
    uz: 'Bularning {count} tasi inglizchada, chunki ular hali tarjima qilinmagan. Raqamlar bir xil; bayon boshqa.',
    ar: '{count} منها بالإنجليزية لأنها لم تُترجَم بعد. الأرقام نفسها، والصياغة غيرها.',
  },

  // Re-added after `undo-corrupted-string-insert.mjs` walked back too far and removed 15
  // keys it was not meant to touch. The values are the same translations; only their
  // position in the file is later than the blocks above.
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
  },

  // --------------------------------------------------------------------------
  // Method pages
  // --------------------------------------------------------------------------
  //
  // The last page type left in English, on 95 addresses: 19 methods in five locales.
  //
  // What is NOT here is deliberate. `method.name`, `method.source`, `method.notes` and
  // `method.highLatsRule` come from the registry and are the authority's own words, so
  // they stay Latin — as GeoNames transliterations and the brand stay Latin. Translating
  // a registry value would make the machine-readable identity disagree with what the
  // page says the authority is called.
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
  },

  // The method pages' evidence block and accuracy section — the last English prose.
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
  },

  // The worked-week demonstration and the closing list, added when the method template
  // was rewritten rather than patched.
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
    en: 'A worked week at {name}, computed with this method by the same code that produces every page on this site. The full month is on the city\'s own page.',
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
  },

  methodHowCloseNoneIntro: {
    en: 'The methods in use on this site each carry their own figures.',
    ru: 'Каждый из применяемых на этом сайте методов имеет свои цифры.',
    tg: 'Ҳар як аз усулҳое, ки дар ин сайт истифода мешаванд, рақамҳои худро дорад.',
    uz: 'Bu saytda ishlatiladigan usullarning har biri oʻz raqamlariga ega.',
    ar: 'لكل طريقة مستخدمة هنا أرقامها الخاصة.'
  },

}

/**
 * Each language in its own name.
 *
 * Autonyms, not English names, and the reason is that a reader who cannot read the
 * original has no use for "Russian" in any language but their own. `русский` is
 * recognisable to a Russian speaker as a language; "Russian" is recognisable to
 * approximately nobody who is on a Russian page because they do not read English.
 *
 * `en` is the exception. It has no autonym — English speakers call it English — and
 * the strings above use the adjectival form ("с английского", "من الإنجليزية") because
 * that is what reads correctly in those languages, which is why the notice is a
 * dedicated string per target language rather than one string with a placeholder.
 */
export const AUTONYM = {
  en: 'English',
  ru: 'русский',
  tg: 'тоҷикӣ',
  uz: 'Oʻzbekcha',
  ar: 'العربية'
}

/**
 * One string, in one language.
 *
 * Falls back to English rather than to the key. A missing translation must degrade to
 * an English sentence on a Russian page — which is legible and honest — and never to
 * `claimWorstField` printed on a page, which is neither.
 *
 * `{name}` placeholders are substituted from `vars`, and a missing one is left as the
 * placeholder rather than removed: "within {km} km of" reads as a bug, and "{km}" reads
 * as a mistake that someone can see.
 */
export function t (locale, key, vars = {}) {
  const entry = STRINGS[key]
  if (!entry) {
    throw new Error(`no string "${key}" — add it to STRINGS rather than typing it into a template`)
  }
  const text = entry[locale] ?? entry.en
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`))
}

/**
 * Whether a language's version of a string exists, or is the English fallback.
 *
 * The verifier uses this to report translation coverage, so that "the site has five
 * languages" and "five languages are written" stay separate claims.
 */
export const isTranslated = (locale, key) => locale !== 'en' && !!STRINGS[key]?.[locale]

/** Coverage per locale, for the verifier and for the wiki. */
export function coverage () {
  const keys = Object.keys(STRINGS)
  const out = {}
  for (const locale of LOCALES) {
    const translated = keys.filter((k) => isTranslated(locale, k)).length
    out[locale] = { translated, total: keys.length, share: translated / keys.length }
  }
  return out
  }



export { STRINGS }
