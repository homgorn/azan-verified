// Split the "not published by the authority" sentence in two.
//
// The evidence block printed it twice:
//
//   не опубликован органом власти. не опубликован органом власти. Углы подобраны…
//
// The template bolds a short warning and then follows it with a longer string that
// *begins with the same words*, because the longer string was written first as a
// standalone sentence for the month page and the short one was added later for emphasis
// without trimming the long one.
//
// Nothing caught it. The verifier checks that the block contains no English function
// words and that it is in the right script; a doubled Russian sentence passes both. It
// was found by reading the rendered text of a page, which is the only check that reads
// what a reader reads.
//
// `evidenceNotPublished` has exactly one use, so it becomes the *continuation* of the
// bold warning rather than a second copy of it.
//
// Run: node tools/site/fix-not-published.mjs   (one-off; safe to delete after)

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/lib/strings.mjs'
let src = readFileSync(path, 'utf8')

const START = '  evidenceNotPublished: {'
const at = src.indexOf(START)
if (at < 0) throw new Error('evidenceNotPublished is not in strings.mjs')

const end = src.indexOf('\n  },', at)
if (end < 0) throw new Error('cannot find the end of evidenceNotPublished')

const block = src.slice(at, end + '\n  },'.length)

// Each language: the same sentence, with the leading warning removed.
const REST = {
  en: 'The angles were solved against the timetable the authority does publish, so they describe its behaviour rather than a convention it has stated.',
  ru: 'Углы подобраны по расписанию, которое орган всё же публикует, поэтому они описывают его поведение, а не заявленную им конвенцию.',
  tg: 'Зӯрҳо аз рӯйхати, ки муассиса бароварда, муайян шудаанд, бинобар ин онҳо рафтори ӯро нишон медиҳанд, на ин ки конвенсияи изомани кардаро.',
  uz: 'Burchaklar rasmiy tashkilot eʼlon qilgan jadval asosida aniqlangan, shuning uchun ular uning xulqini koʻrsatadi, xilosi uni eʼlon qilgan qoidani emas.',
  ar: 'حُدِّدت الزوايا بالاستدلال على الجدول الذي تنشره الجهة، فهي تصف سلوكها لا قاعدةً صرّحت بها.'
}

const LABEL = `  /**
   * The explanation that follows the bolded warning on the evidence block.
   *
   * It is a continuation, not a sentence. The warning itself is
   * \`methodNotPublishedShort\`, which is what carries the emphasis; this starts where
   * that one stops. It was originally \`evidenceNotPublished\` and began with the same
   * words, so the page printed the warning twice in every language.
   */
  methodNotPublishedRest: {`

const rebuilt = [
  LABEL,
  `    en: '${REST.en}',`,
  `    ru: '${REST.ru}',`,
  `    tg: '${REST.tg}',`,
  `    uz: '${REST.uz}',`,
  `    ar: '${REST.ar}'`
].join('\n')

src = src.slice(0, at) + rebuilt + src.slice(end + '\n  },'.length)
writeFileSync(path, src, 'utf8')
console.log(`strings.mjs: evidenceNotPublished -> methodNotPublishedRest, leading warning removed from all five languages`)
