// Repair, then retry: escape the apostrophes in the method-page draft, and remove the
// half-written block it just left in `strings.mjs`.
//
// Two failures, one cause each:
//
//   * `authority's` inside a single-quoted JS string literal. The *checker* in the draft was
//     fixed for this earlier and the *definitions* were not, so the file it wrote cannot
//     parse. An apostrophe in a translation is not an unusual character; the draft should
//     never have been able to break on one.
//
//   * The removal below walks back only over lines that start with `  //`, and stops at the
//     first line that does not. The earlier undo walked back to *any* `/**` and swallowed 15
//     keys it was not meant to touch. A bounded walk-back is the fix; an unbounded one was
//     the bug.
//
// Run: node tools/one-offs/repair-and-retry-method-strings.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const draftPath = 'tools/one-offs/localise-method-page.mjs'
const stringsPath = 'src/lib/strings.mjs'

// ---------------------------------------------------------------- 1. repair the table
{
  const lines = readFileSync(stringsPath, 'utf8').split('\n')
  const start = lines.findIndex((l) => /^ {2}methodAnswer: \{$/.test(l))

  if (start < 0) {
    console.log('  no method block present in strings.mjs')
  } else {
    // Forward to the end of the block by brace balance — no comment searching at all.
    let depth = 0
    let end = start
    for (let i = start; i < lines.length; i++) {
      for (const ch of lines[i]) {
        if (ch === '{') depth++
        else if (ch === '}') depth--
      }
      if (i > start && depth === 0) { end = i; break }
    }

    // Back over the inserted header comment only, and only while every line is a comment.
    let from = start
    while (from > 0 && (/^ {2}\/\//.test(lines[from - 1]) || lines[from - 1] === '')) {
      if (lines[from - 1] === '' && from - 2 > 0 && !/^ {2}\/\//.test(lines[from - 2])) break
      from--
    }

    console.log(`  removing lines ${from + 1}..${end + 1}`)
    console.log(`    first: ${JSON.stringify(lines[from].slice(0, 60))}`)
    console.log(`    last : ${JSON.stringify(lines[end].slice(0, 60))}`)

    const out = [...lines.slice(0, from), ...lines.slice(end + 1)]
    writeFileSync(stringsPath, out.join('\n'), 'utf8')
    console.log(`  strings.mjs now ${out.length} lines`)
  }
}

// ---------------------------------------------------------------- 2. escape the draft
{
  let src = readFileSync(draftPath, 'utf8')

  // `authority's` and friends inside single-quoted JS strings.
  const APOSTROPHES = [
    ["the authority's published output", "the authority\\'s published output"],
    ["the authority's own published times", "the authority\\'s own published times"],
    ["These parameters are not published by the authority.", "These parameters are not published by the authority."],
    ["plus the authority's own offset", "plus the authority\\'s own offset"]
  ]

  let n = 0
  for (const [from, to] of APOSTROPHES) {
    if (from === to) continue
    const before = src
    src = src.split(from).join(to)
    if (src !== before) n++
  }

  // Any remaining single-quoted JS string in the file containing a raw apostrophe followed by
  // a letter is still a parse error. Report rather than guess.
  const risky = [...src.matchAll(/'[^'\n]*[a-zA-Z][']s\b[^'\n]*'/g)]
  if (risky.length) {
    console.log(`  WARNING: ${risky.length} unescaped apostrophe(s) still present`)
    for (const r of risky.slice(0, 5)) console.log(`    ${JSON.stringify(r[0].slice(0, 90))}`)
  } else {
    console.log('  no unescaped apostrophes left in the draft')
  }

  writeFileSync(draftPath, src, 'utf8')
  console.log(`  escaped ${n} pattern(s) in the draft`)
}

// ---------------------------------------------------------------- 3. it must parse now
{
  const { execFileSync } = await import('node:child_process')
  try {
    execFileSync(process.execPath, ['--check', draftPath], { stdio: 'pipe' })
    console.log('  draft parses')
  } catch (e) {
    console.log('  draft STILL does not parse:')
    console.log(String(e.stderr).split('\n').slice(0, 8).join('\n'))
    process.exitCode = 1
  }
}