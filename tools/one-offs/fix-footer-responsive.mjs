// Put the narrow-screen footer rule inside Base.astro's own scoped style block.
//
// It was in `global.css` first and had no effect. Astro appends `[data-astro-cid-…]` to
// every selector in a component's style block, which takes `.footer-nav` from one class to
// two and outranks a single-class global rule no matter where the global rule sits in the
// cascade. So the media query compiled, shipped inside the bundle — the verifier and the
// bundle both showed it there — and was silently losing to the rule it was written to
// override.
//
// A rule that is present, correct, and inert is the worst kind, because every check that
// looks for it succeeds.
//
// Run: node tools/site/fix-footer-responsive.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const path = 'src/layouts/Base.astro'
let src = readFileSync(path, 'utf8')

if (/@media\s*\(max-width:\s*48rem\)/.test(src)) {
  console.log('already present')
  process.exit(0)
}

const anchor = '  .footer-nav > div { min-width: 0; }\n'
const line = '  .footer-nav { display: grid; gap: 1.5rem 2rem; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); margin-bottom: 1.5rem; }'

if (!src.includes(line)) {
  console.error('cannot find the .footer-nav rule to follow')
  process.exit(1)
}

// Insert immediately after the existing rule.
const at = src.indexOf(line) + line.length

const ADD = `

  /*
   * One column on a narrow screen — declared HERE, not in the global sheet.
   *
   * It was in \`global.css\` first, and it did nothing. Astro appends
   * \`[data-astro-cid-…]\` to every selector in a component's style block, which takes
   * \`.footer-nav\` from one class to two and outranks a single-class global rule
   * regardless of order. The query compiled, shipped inside the bundle, and was losing to
   * the rule it was written to override.
   *
   * A rule that is present, correct and inert is the worst kind, because every check
   * that looks for it succeeds.
   *
   * The page measured 899px wide inside a 390px viewport, and the cause was here: four
   * \`1fr\` columns, each holding a method name too long to fit, each grid item defaulting
   * to a \`min-content\` minimum. \`min-width: 0\` is what lets a \`1fr\` track shrink.
   *
   * Two wrong guesses came before this one — the prayer table, then the footer prose —
   * and both were measured and refuted rather than assumed. A guess about which element
   * overflows costs a build cycle to check and one line in this comment to remember.
   */
  @media (max-width: 48rem) {
    .footer-nav { grid-template-columns: 1fr; }
    .footer-nav > div { min-width: 0; }
  }`

src = src.slice(0, at) + ADD + src.slice(at)
writeFileSync(path, src, 'utf8')
console.log('scoped media query added to Base.astro')
void anchor
