// Does the engine fingerprint actually detect a change to the engine?
//
// The fingerprint exists to stop a cached engine_output from being served after
// the engine it came from has been fixed. That failure already happened once: the
// day-offset bug was fixed, the revision was not bumped, and the database went on
// reporting the old answer.
//
// A cache-invalidation mechanism that is never tested is a comment. This proves
// it fires, by making a real change to the engine source and checking that the
// fingerprint moves, then putting the source back and checking that the cache
// survives again. The change is a comment, so no behaviour differs: if the
// fingerprint moves for a comment then it moves for anything.

import { readFileSync, writeFileSync, copyFileSync, unlinkSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { engineFingerprint } from './index.mjs'

const ENGINE = 'src/core/prayer-times.mjs'
const MARKER = '  // touched by the fingerprint control'

const before = engineFingerprint()
copyFileSync(ENGINE, ENGINE + '.fpcontrol')

let failed = 0
try {
  const src = readFileSync(ENGINE, 'utf8')
  if (src.includes(MARKER.trim())) { console.log('the marker is already in the engine, remove it first'); process.exit(1) }
  writeFileSync(ENGINE, src.replace('  return result\n}', `${MARKER}\n  return result\n}`), 'utf8')

  const after = engineFingerprint()
  console.log(`  fingerprint before the edit: ${before}`)
  console.log(`  fingerprint after a comment: ${after}`)
  if (after === before) {
    console.log('  FAILED: the fingerprint did not move, so a changed engine produces the same cache key')
    failed++
  } else {
    console.log('  the fingerprint moves, so stale output cannot be served after a code change')
  }
} finally {
  copyFileSync(ENGINE + '.fpcontrol', ENGINE)
  unlinkSync(ENGINE + '.fpcontrol')
}

const restored = engineFingerprint()
console.log(`  fingerprint after restoring: ${restored}`)
if (restored !== before) {
  console.log('  FAILED: restoring the source did not restore the fingerprint, so the edit is not clean')
  failed++
}

console.log('')
if (failed) {
  console.log('  the control did not pass')
  process.exitCode = 1
} else {
  console.log('  control passed: the engine is restored and the fingerprint tracks it')
}
