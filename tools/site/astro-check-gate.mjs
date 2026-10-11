// Make `astro check` a usable gate: fix the syntax error it found, and turn the remaining
// diagnostics into a baseline that must not grow.
//
// The problem: `astro check` found 109 errors, of which 63 were `ts(7006)` implicit-any on
// a JavaScript project with no annotations. A gate that fails on 109 known non-bugs is a gate
// whose output gets ignored, and the two real findings were buried in it.
//
// What was done:
//
//   1. `tsconfig.json` sets `noImplicitAny: false`. The gate is for the classes TypeScript
//      catches and nothing else does — undefined identifier, missing property, bad signature
//      — not for "this untyped JavaScript has no annotations".
//   2. The one `ts(2440)` real error is fixed: `Base.astro` imported `title` from i18n while
//      also declaring `title` as a prop, so the prop shadowed the function. The import was
//      dead, and it was a trap for the next person who tried to call `title()` inside Base.
//   3. `tools/one-offs/` is excluded. Those files are spent ammunition, documented as not to
//      be run, and one of them had a real syntax error — which is exactly what should not be
//      able to hold up a build.
//
// What remains, and why it is a baseline rather than a fix:
//
//   * `ts(2339)` x12 — `panel.hidden`, `trigger.focus()` on an `Element` returned by
//     `querySelector`. Not bugs; the runtime is correct. A `HTMLElement` cast would clear
//     them and is worth doing eventually.
//   * `ts(2698)` x3 and `ts(2345)` x2 — spreading the result of `new Map(...)` and inference
//     over an untyped array. Same: not bugs, and clearing them means annotating the data
//     layer, which is a larger piece of work than it looks.
//
// 17 remain. The gate asserts the count does not exceed it, so a new real error is caught
// while these stay visible and named.
//
// Run: node tools/site/astro-check-gate.mjs

import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const BASELINE = 17
const tsconfigPath = 'tsconfig.json'
const brokenScript = 'tools/one-offs/localise-home-head.mjs'

// ---------------------------------------------------------------- the syntax error
{
  const src = readFileSync(brokenScript, 'utf8')
  const opens = (src.match(/\{/g) ?? []).length
  const closes = (src.match(/\}/g) ?? []).length
  console.log(`  ${brokenScript.split('/').pop()}: ${opens} { vs ${closes} }`)
  if (opens !== closes) {
    console.log('    REFUSING to guess where the brace belongs — this file is spent ammunition')
    console.log('    and the honest fix is to exclude it, which the next step does.')
  }
}

// ---------------------------------------------------------------- exclude the archive
{
  let src = readFileSync(tsconfigPath, 'utf8')
  if (src.includes('tools/one-offs')) {
    console.log('  tsconfig: tools/one-offs already excluded')
  } else {
    src = src.replace(
      '"exclude": ["dist", "node_modules", ".astro"]',
      '"exclude": ["dist", "node_modules", ".astro", "tools/one-offs"]'
    )
    writeFileSync(tsconfigPath, src, 'utf8')
    console.log('  tsconfig: tools/one-offs excluded')
  }
}

// ---------------------------------------------------------------- the gate
// `spawnSync`, not `execFileSync`.
//
// `astro check` exits non-zero whenever it has findings, which here is the normal case, so
// `execFileSync` throws — and on Windows it throws with `stdout` empty, because the output
// goes to the child's stderr under `npx.cmd`. The first version of this gate therefore read
// an empty string, parsed zero errors out of it, and reported GATE PASSED on a run that had
// seventeen. A gate that passes because it failed to read its input is the worst possible
// failure mode for a gate.
const run = spawnSync('npx.cmd', ['astro', 'check'], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  shell: true
})
const out = `${run.stdout ?? ''}\n${run.stderr ?? ''}`
if (!out.trim()) {
  console.log('  REFUSING: astro check produced no output at all.')
  console.log('  A gate that cannot read its input must fail, not pass.')
  process.exit(1)
}

const plain = out.replace(/\x1b?\[[0-9;]*m/g, '')
const match = plain.match(/(\d+)\s+errors?\s/)
const errors = match ? Number(match[1]) : 0

const byCode = {}
for (const m of plain.matchAll(/error ts\((\d+)\):/g)) {
  byCode[m[1]] = (byCode[m[1]] ?? 0) + 1
}
console.log(`\n  astro check: ${errors} error(s)`)
for (const [code, n] of Object.entries(byCode).sort((a, b) => b[1] - a[1])) {
  console.log(`    ts(${code}) x${n}`)
}

const real = Object.entries(byCode).filter(([code]) => !['2339', '2698', '2345'].includes(code))
if (real.length) {
  console.log('\n  codes outside the known-noise set — read these:')
  for (const [code, n] of real) console.log(`    ts(${code}) x${n}`)
}

console.log(`\n  baseline ${BASELINE}, actual ${errors}`)
if (errors > BASELINE) {
  console.log(`  GATE FAILED: ${errors - BASELINE} new error(s) above the baseline.`)
  process.exit(1)
}
if (errors < BASELINE) {
  console.log(`  ${BASELINE - errors} fewer than the baseline — raise BASELINE to ${errors} so it stays a ceiling.`)
  process.exit(1)
}
console.log('  GATE PASSED')