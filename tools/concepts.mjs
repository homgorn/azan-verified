// Reports, for a capture, whether a set of iqamah / extra-marker concepts are
// present, with the surrounding text so a hit can be judged rather than
// assumed. Absence of a hit means the concept was not found in the served HTML.
//
// Run: node tools/concepts.mjs <file.html> [lang]
//   lang: latin (default) | cyrillic

import { readFile } from 'node:fs/promises'

const f = process.argv[2]
const lang = process.argv[3] || 'latin'
const h = await readFile(f, 'utf8')
const flat = h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

const SETS = {
  latin: {
    iqamah: /iqam?ah|iqomet|iqamət|naq?y?met|azan time|adhan time|ittikaf|kutub/i,
    tahajjud: /tahajjud|tehaccud|qiyam al-layl/i,
    witr: /witr|vitir|javm(?!a)/i,
    midnight: /midnight|night middle|islamic midnight/i,
    lastThird: /last third/i,
    iftar: /iftar/i,
    suhur: /suhur|sehri|imsak|subh/i,
    tarawih: /tarawih|terawih/i,
    duha: /duha/i,
    rakaat: /rak.?at|rakat/i,
    shuruqSunrise: /sunrise|tuluq/i,
    adhan: /adhan time|ezan vakti/i,
  },
  cyrillic: {
    iqamah: /иқамет|икамет|нақымет|накымет/i,
    tahajjud: /тахажжуд|таұжжуд|тахаждуд/i,
    witr: /үітір|уітір|витир/i,
    midnight: /түн ортасы|тун ортасы|полночь/i,
    lastThird: /үштен|уштен|ұштен/i,
    iftar: /ауызашар|аузашар|ифтар|iftar/i,
    suhur: /sehri|сеһр|sehр|сәһр/i,
    tarawih: /tarawih|тарауих|таравих|жамаат/i,
    duha: /дұха|зуха|чуут/i,
    rakaat: /рақат|ракаат|ракат/i,
    shuruqSunrise: /шуруқ|шурук|толық/i,
    adhan: /азан/i,
  },
}

for (const [name, re] of Object.entries(SETS[lang])) {
  const m = new RegExp(re.source, 'i').exec(flat)
  const n = (flat.match(new RegExp(re.source, 'gi')) || []).length
  const snip = m ? flat.slice(Math.max(0, m.index - 70), m.index + 90).trim() : ''
  console.log(`${name.padEnd(15)} ${n === 0 ? 'ABSENT' : 'n=' + String(n).padEnd(3)} ${snip}`)
}
