// The words that appear on every page, in every language.
//
// A page whose column headings are in English and whose body is in Russian is not a
// Russian page, and the five translations this site publishes are not five
// translations if the vocabulary a reader scans first is English on all of them. Prayer
// names in particular are the first thing anyone looks for.
//
// Deliberately not here: the long-form prose. The evidence blocks, the measurement
// write-ups and the blog are written in English and stay that way until they are
// translated properly. Half-translating a verification claim is worse than not
// translating it, because a reader cannot tell which half of a sentence was checked.
// That gap is named rather than papered over — see the `Prose` note below.
//
// Arabic is RTL, and `dir` is already set on <html> from the locale; nothing in this
// file needs to care, because the values are words and not layout.

const PRAYERS = {
  fajr: { en: 'Fajr', ru: 'Фаджр', tg: 'Фажр', uz: 'Fajr', ar: 'الفجر' },
  sunrise: { en: 'Sunrise', ru: 'Восход', tg: 'Тулобон', uz: 'Quyosh', ar: 'الشروق' },
  dhuhr: { en: 'Dhuhr', ru: 'Зухр', tg: 'Зухр', uz: 'Zuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ru: 'Аср', tg: 'Аср', uz: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ru: 'Магриб', tg: 'Мағриб', uz: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ru: 'Иша', tg: 'Ишо', uz: 'Isya', ar: 'العشاء' }
}

const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  tg: ['Яш', 'Дш', 'Се', 'Чо', 'Пан', 'Жм', 'Шан'],
  uz: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  ar: ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
}

/** BCP-47 tag for month and date formatting. */
const TAGS = {
  en: 'en-GB',
  ru: 'ru-RU',
  tg: 'tg-TJ',
  uz: 'uz-UZ',
  ar: 'ar'
}

/**
 * Interface labels.
 *
 * Only what appears on every place page. The longer sentences stay in English and
 * that is a deliberate, stated limitation rather than an oversight: a verification
 * claim has to be written once and checked once, and a half-translated one gives a
 * reader no way to tell which parts were measured.
 */
const LABELS = {
  home: { en: 'Home', ru: 'Главная', tg: 'Асоси', uz: 'Bosh sahifa', ar: 'الرئيسية' },
  accuracy: { en: 'Accuracy', ru: 'Точность', tg: 'Аниқ буд', uz: 'Aniqligi', ar: 'الدقة' },
  notes: { en: 'Notes', ru: 'Заметки', tg: 'Ёзоҳҳо', uz: 'Izohlar', ar: 'ملاحظات' },
  date: { en: 'Date', ru: 'Дата', tg: 'Сана', uz: 'Sana', ar: 'التاريخ' },
  language: { en: 'Language', ru: 'Язык', tg: 'Забон', uz: 'Til', ar: 'اللغة' },
  countries: { en: 'Countries', ru: 'Страны', tg: 'Мамлакатҳо', uz: 'Mamlakatlar', ar: 'الدول' },
  places: { en: 'places', ru: 'населённых пунктов', tg: 'шаҳарҳо', uz: 'joylar', ar: 'مكان' },
  times: { en: 'Times', ru: 'Времена', tg: 'Вақтҳо', uz: 'Vaqtlar', ar: 'الأوقات' },
  method: { en: 'Method', ru: 'Метод', tg: 'Усул', uz: 'Usul', ar: 'الطريقة' },
  madhhab: { en: 'Madhhab', ru: 'Мазхаб', tg: 'Мазҳаб', uz: 'Mazhab', ar: 'المذهب' },
  month: { en: 'Month', ru: 'Месяц', tg: 'Моҳ', uz: 'Oy', ar: 'الشهر' },
  current: { en: 'this month', ru: 'этот месяц', tg: 'ин моҳ', uz: 'shu oy', ar: 'هذا الشهر' },
  near: { en: 'Near', ru: 'Рядом', tg: 'Наздик', uz: 'Yaqin', ar: 'قرب' },
  localTime: { en: 'local civil time', ru: 'местное гражданское время', tg: 'вақти маҳаллӣ', uz: 'mahalliy fuqarolik vaqti', ar: 'التوقيت المحلي' },
  whereFrom: {
    en: 'Where these times come from',
    ru: 'Откуда эти времена',
    tg: 'Аз куҷо ин вақтҳо',
    uz: 'Bu vaqtlar qayerdan olinadi',
    ar: 'من أين تأتي هذه الأوقات'
  },
  csv: { en: 'CSV', ru: 'CSV', tg: 'CSV', uz: 'CSV', ar: 'CSV' },
  xml: { en: 'XML', ru: 'XML', tg: 'XML', uz: 'XML', ar: 'XML' },
  forYear: { en: 'for {value}', ru: 'за {value}', tg: 'барои {value}', uz: '{value} uchun', ar: 'لعام {value}' },
  fullMethod: { en: 'full method', ru: 'полный метод', tg: 'пурраи усул', uz: 'toʻliq usul', ar: 'الطريقة كاملة' },
  notFound: {
    en: 'no page at this address',
    ru: 'страницы по этому адресу нет',
    tg: 'бо ин сураифа саҳифа нест',
    uz: 'bu manzilda sahifa yoʻq',
    ar: 'لا توجد صفحة على هذا العنوان'
  },
  countries2: { en: 'Countries', ru: 'Страны', tg: 'Мамлакатҳо', uz: 'Mamlakatlar', ar: 'الدول' },
  regions: { en: 'Regions', ru: 'Регионы', tg: 'Минтақаҳо', uz: 'Viloyatlar', ar: 'المناطق' },
  about: { en: 'About', ru: 'О сайте', tg: 'Дар бораи сайт', uz: 'Sayt haqida', ar: 'عن الموقع' },
  dataExport: { en: 'Data', ru: 'Данные', tg: 'Маълумот', uz: 'Maʼlumot', ar: 'البيانات' },
  accuracyPerCountry: {
    en: 'Accuracy, per country',
    ru: 'Точность по странам',
    tg: 'Аниқ буд аз рӯи давлатҳо',
    uz: 'Davlatlar boʻyicha aniqligi',
    ar: 'الدقة حسب الدولة'
  },
  howCalculated: { en: 'How it is calculated', ru: 'Как это считается', tg: 'Чӣ тавр ҳисоб карда мешавад', uz: 'Qanday hisoblanadi', ar: 'كيف تُحسب' },
  allCountries: { en: 'All countries', ru: 'Все страны', tg: 'Ҳамаи давлатҳо', uz: 'Barcha davlatlar', ar: 'كل الدول' }
}

/** The six prayer columns, in order, in one language. */
export function prayerLabels (locale) {
  return ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => PRAYERS[k][locale] ?? PRAYERS[k].en)
}

/** Weekday abbreviations, Sunday first. */
export function weekdayLabels (locale) {
  return WEEKDAYS[locale] ?? WEEKDAYS.en
}

/** A localised month name and year, e.g. `октябрь 2026 г.`. */
export function monthLabel (locale, year, month) {
  try {
    return new Date(Date.UTC(year, month - 1, 1))
      .toLocaleDateString(TAGS[locale] ?? TAGS.en, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  } catch {
    return `${month}/${year}`
  }
}

/** Just the month name, for a sentence like "in October". */
export function monthName (locale, year, month) {
  try {
    return new Date(Date.UTC(year, month - 1, 1))
      .toLocaleDateString(TAGS[locale] ?? TAGS.en, { month: 'long', timeZone: 'UTC' })
  } catch {
    return String(month)
  }
}

/**
 * Page titles and headings.
 *
 * A title is the one string a search result shows and a reader reads first, so an
 * English title on a Russian page costs the page its query. The descriptions are
 * narrower: they carry the five prayer names and six times, which are language-neutral
 * apart from the names, so localising the frame around them is what makes the numbers
 * findable.
 *
 * `{name}` and `{value}` are filled by `fill`.
 */
const TITLES = {
  city: {
    en: 'Prayer times — {name}',
    ru: 'Время намаза — {name}',
    tg: 'Вақти намоз — {name}',
    uz: 'Namoz vaqtlar — {name}',
    ar: 'أوقات الصلاة — {name}'
  },
  cityToday: {
    en: 'Prayer times in {name} on {value}',
    ru: 'Время намаза в {name} на {value}',
    tg: 'Вақти намоз дар {name} дар {value}',
    uz: '{name} shahridagi namoz vaqtlar {value} kuni',
    ar: 'أوقات الصلاة في {name} يوم {value}'
  },
  answerOn: {
    en: 'On {value} in {name}:',
    ru: 'В {value} в городе {name}:',
    tg: 'Дар {value} дар шаҳри {name}:',
    uz: '{value} kuni, {name} shahri uchun:',
    ar: 'بتاريخ {value} في {name}:'
  },
  month: {
    en: 'Prayer times {name} — {value}',
    ru: 'Время намаза {name} — {value}',
    tg: 'Вақти намоз {name} — {value}',
    uz: '{name} — namoz vaqtlari, {value}',
    ar: 'أوقات الصلاة {name} — {value}'
  },
  country: {
    en: 'Prayer times in {name}',
    ru: 'Время намаза в Казахстане — {name}',
    tg: 'Вақти намоз дар {name}',
    uz: '{name} — namoz vaqtlari',
    ar: 'أوقات الصلاة في {name}'
  },
  accuracy: {
    en: 'Accuracy, per country',
    ru: 'Точность расчёта по странам',
    tg: 'Аниқ буд, аз рӯи давлатҳо',
    uz: 'Aniqligi, davlatlar boʻyicha',
    ar: 'الدقة حسب الدولة'
  },
  method: {
    en: '{name} — calculation method',
    ru: 'Метод расчёта: {name}',
    tg: 'Усули ҳисоб: {name}',
    uz: 'Hisob usuli: {name}',
    ar: 'طريقة الحساب: {name}'
  },
  notes: {
    en: 'Notes on how the times are calculated and checked',
    ru: 'Заметки о расчёте и проверке времён',
    tg: 'Ёзоҳҳо дар бораи ҳисоб ва санҷиш',
    uz: 'Vaqt hisobi va tekshiruvi haqida izohlar',
    ar: 'ملاحظات حول حساب الأوقات والتحقق منها'
  },
  notFound: {
    en: 'No page at this address',
    ru: 'Страницы по этому адресу нет',
    tg: 'Бо ин сураифа саҳифа нест',
    uz: 'Bu manzilda sahifa yoʻq',
    ar: 'لا توجد صفحة على هذا العنوان'
  }
}

/** One interface label. Falls back to English, which is never wrong, only unauthentic. */
export function label (locale, key) {
  return LABELS[key]?.[locale] ?? LABELS[key]?.en ?? key
}

/**
 * A title or heading, with `{name}` and `{value}` filled in.
 *
 * Falls back to English when a language is missing rather than to a key name, so a
 * gap in the table degrades to an English heading instead of to `cityToday` printed
 * on a page.
 */
export function title (locale, key, vars = {}) {
  const pattern = TITLES[key]?.[locale] ?? TITLES[key]?.en ?? key
  return pattern.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''))
}

/**
 * `ru` is the default locale, so `dir` is derived here rather than in the layout:
 * Arabic is the only right-to-left locale here, and putting that knowledge in one
 * place means a sixth language is one entry rather than a search for `=== 'ar'`.
 */
export const dirFor = (locale) => (locale === 'ar' ? 'rtl' : 'ltr')

/**
 * The five countries, in the reader's language.
 *
 * A bare ISO code is a language-neutral label, and it is what every country hub, region
 * hub, breadcrumb and the 404 used to show. That is a real gap and an odd one: the code
 * is meaningful to nobody except whoever wrote the database row, and a Russian reader
 * looking for «Казахстан» on a page headed `KZ` has to guess that the code is the country
 * before they can navigate.
 *
 * Five countries and five languages is twenty-five strings, which is a smaller amount of
 * work than the problem it removes. The code stays available for anything that needs a
 * machine-readable identity — the `Country` node in the JSON-LD, the CSV export, the
 * database — because those consumers read codes and no amount of translation helps them.
 */
const COUNTRY_NAMES = {
  KZ: {
    en: 'Kazakhstan', ru: 'Казахстан', tg: 'Қазахон', uz: 'Qozogʻiston', ar: 'كازاخستان'
  },
  KG: {
    en: 'Kyrgyzstan', ru: 'Киргизия', tg: 'Қирғистон', uz: 'Qirgʻiziston', ar: 'قيرغيزستان'
  },
  UZ: {
    en: 'Uzbekistan', ru: 'Узбекистан', tg: 'Ӯзбекистон', uz: 'Oʻzbekiston', ar: 'أوزبكستان'
  },
  TJ: {
    en: 'Tajikistan', ru: 'Таджикистан', tg: 'Тоҷикистон', uz: 'Tojikiston', ar: 'طاجيكستان'
  },
  RU: {
    en: 'Russia', ru: 'Россия', tg: 'Русия', uz: 'Rossiya', ar: 'روسيا'
  }
}

/**
 * A country name in the reader's language, falling back to the code.
 *
 * The fallback is the code rather than the English name, and that is deliberate: if a
 * country is ever added to the site before its name is translated here, the page shows
 * `TJ` and a reader can still recognise it. It shows `Tajikistan` on a Tajik page,
 * which looks like an oversight, and it looks less like an oversight than a code does.
 */
export function countryName (locale, code) {
  if (!code) return ''
  return COUNTRY_NAMES[code]?.[locale] ?? COUNTRY_NAMES[code]?.en ?? code
}

/** The country list in reading order, for anything that enumerates them. */
export const COUNTRIES_LOCALIZED = Object.keys(COUNTRY_NAMES)

export const LOCALES = Object.keys(TAGS)

void PRAYERS
