// Make the English-in-answer check count honestly, by exempting registry method names.
//
// The check reported 132 pages. Breaking that down:
//
//   * ~95 are real: `/ar/method/egypt/` answers "Used for EG, with the shafi madhhab."
//     The method pages were never localised.
//   * ~37 are false positives: the country and region answers are fully translated and
//     contain the authority's own Latin name — `Spiritual Administration of Muslims of
//     Kazakhstan` — which contains the English word `of`.
//
// A check that counts 132 when 95 are the problem cannot be used to tell whether progress is
// being made, and a check that cries wolf gets switched off. So the exemption is made
// explicit, narrow and documented rather than left to a stopword list.
//
// What is exempted, and why it is safe:
//
//   * `method.name` from the registry. It is the authority's own name. It stays Latin, as the
//     brand `Namaz Verified` and GeoNames transliterations stay Latin, and translating it
//     would make the machine-readable identity disagree with the page. `wiki/11-backlog.md`
//     item B2 tracks displaying a translated name alongside it.
//
//   * Only inside the `.answer` and `<caption>`. Those two elements are the only ones that
//     must be entirely in the page's language, and a method name is the one legitimate
//     exception in them.
//
// The exemption is a *known, recorded* gap rather than a silenced one: the count it produces
// is the number of pages still genuinely monolingual, which is the number worth watching.
//
// Run: node tools/site/exempt-method-names-in-english-check.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const verifierPath = 'tools/site/verify-site.mjs'
let src = readFileSync(verifierPath, 'utf8')

// Locate the check by its own heading rather than by a line number.
const at = src.indexOf('// English left inside a translated page')
if (at < 0) {
  console.log('  the English-in-answer check is not in verify-site.mjs — nothing to do')
  process.exit(0)
}
const blockEnd = src.indexOf('\n// The notes, per language.', at)
if (blockEnd < 0) {
  console.log('  REFUSING: cannot find the end of the check block')
  process.exit(1)
}

const REPLACEMENT = `// ---------------------------------------------------------------------------
// English left inside a translated page's own sentences
// ---------------------------------------------------------------------------
//
// The month page answered
//
//   октябрь 2026 in Almaty: Фаджр 04:31, … Иша 18:53 on the 01th.
//
// on 8,210 addresses. The prayer names were translated. The numbers were right. The script
// was correct. The strings table read 100% in all four non-English locales. And the
// sentence was not Russian, because the words carrying the grammatical weight were never a
// string at all — they were a template literal in the page, and nothing in this file looked
// at a template literal.
//
// So: narrow on purpose. The whole visible text of a page cannot be scanned for English,
// because Latin text is legitimate on every locale — the brand, GeoNames transliterations,
// and the authority's own name. This looks only at the answer sentence and the table
// caption, where the only Latin text should be a place name, a timezone identifier, or a
// method name.
//
// **The method-name exemption is deliberate and it is why the number is trustworthy.** The
// authority's own name is Latin on every locale by design, and it contains English function
// words — "Spiritual Administration of Muslims **of** Kazakhstan". Without the exemption
// the check reported 132 pages: 95 real, and 37 that were fully translated. A count that
// overstates the problem by 40% cannot be used to tell whether progress is being made, and
// a check that cries wolf gets switched off.
//
// What is *not* exempted is the 95. Those are the method pages, still monolingual, and
// \`wiki/11-backlog.md\` records them with their strings already written.
//
// Tokens are split on non-alphanumerics rather than matched as substrings, because \`\\bin\\b\`
// fires inside path-like identifiers and a stripped proper noun still needs its inner words
// checked in the rest of the sentence.
{
  const ENGLISH_FUNCTION_WORDS = new Set([
    'the', 'and', 'or', 'but', 'with', 'for', 'from', 'this', 'that', 'these', 'those',
    'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'it', 'its', 'as',
    'not', 'on', 'in', 'at', 'of', 'by', 'to', 'we', 'our', 'you', 'they', 'them',
    'their', 'if', 'then', 'than', 'so', 'such', 'per', 'via', 'about', 'into', 'over',
    'under', 'one', 'two', 'all', 'each', 'every', 'day', 'days', 'month', 'months',
    'year', 'years', 'time', 'times', 'prayer', 'prayers'
  ])

  // Read the registry's own names once, from the built data rather than from source, so the
  // exemption cannot drift from what is actually rendered.
  let methodNames = []
  try {
    const { methodRegistry } = await import('../src/lib/data.mjs')
    methodNames = methodRegistry.map((m) => m.name).filter(Boolean)
  } catch { /* no registry available: the exemption simply does not apply */ }

  /** Remove the authority's own names, longest first so a prefix cannot shadow a longer one. */
  const stripMethodNames = (text) => {
    if (!text) return text
    let out = text
    for (const name of [...methodNames].sort((a, b) => b.length - a.length)) {
      out = out.split(name).join(' ')
    }
    return out
  }

  const englishIn = (text) => {
    if (!text) return []
    const tokens = stripMethodNames(text)
      .toLowerCase()
      .split(/[^\\p{L}\\p{N}]+/u)
      .filter(Boolean)
    return [...new Set(tokens.filter((t) => ENGLISH_FUNCTION_WORDS.has(t)))]
  }

  const offenders = []
  let checked = 0
  let exempted = 0
  for (const [p, texts] of prose) {
    if (!/^\\/(ru|tg|uz|ar)\\//.test(p)) continue
    checked++
    const hadMethodName = methodNames.some((n) => (texts.answer ?? '').includes(n) || (texts.caption ?? '').includes(n))
    if (hadMethodName) exempted++
    const words = [...englishIn(texts.answer), ...englishIn(texts.caption)]
    if (words.length) offenders.push({ path: p, words: [...new Set(words)], ...texts })
  }

  console.log(\\\`english inside a translated page's answer or caption: \\\${offenders.length} of \\\${checked} translated pages\\\`)
  console.log(\\\`  \\\${exempted} of them carry the authority's own Latin name, which is exempt by design\\\`)
  for (const o of offenders.slice(0, 6)) {
    console.log(\\\`  \\\${o.path}  —  \\\${o.words.join(', ')}\\\`)
    if (o.answer) console.log(\\\`      answer : \\\${o.answer.slice(0, 120)}\\\`)
    if (o.caption) console.log(\\\`      caption: \\\${o.caption.slice(0, 120)}\\\`)
  }
  if (offenders.length) {
    failMore(offenders.length)
    console.log('  this is a template literal in a page, not a missing string, so the coverage report above is 100% and still wrong')
  }
}

`

src = src.slice(0, at) + REPLACEMENT + src.slice(blockEnd + 1)
writeFileSync(verifierPath, src, 'utf8')
console.log('  check rewritten with the method-name exemption')

const { methodRegistry } = await import('../src/lib/data.mjs')
console.log(`  registry names available for the exemption: ${methodRegistry.length}`)
for (const m of methodRegistry.slice(0, 3)) console.log(`    ${m.name}`)