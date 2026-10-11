// Time the Astro build and refuse to pass a build that would fail in production.
//
// Cloudflare Pages kills a build at 20 minutes and gives no partial output, so a build
// that takes 19m59s on a laptop is a build that fails on deploy for reasons that have
// nothing to do with the code. This sits between `npm run build` and `astro build`,
// measures what actually happened, writes it where the generated wiki index reads it,
// and fails the build locally if it has left Cloudflare no headroom.
//
// The margin is not a guess. Two things are being defended:
//
//   * machine variance — this ran on one laptop, Cloudflare runs on shared hardware that
//     is routinely 1.5 to 2x slower. A 16-minute local build is not a 16-minute deploy.
//   * growth — every page type added from here on costs build time as well as files, and
//     the file budget is checked by verify-site.mjs while this was not checked by
//     anything. Two budgets, two guards.
//
// 15 minutes is the local ceiling: below the 20-minute platform limit with enough room
// for slower hardware, and above the current 16 only by failing loudly first. Raise it
// only with a number attached, the way DEPLOY.reserveFiles is raised.
//
// Run: node tools/site/timed-build.mjs   (invoked by `npm run build`)

import { spawn } from 'node:child_process'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')

/** Cloudflare Pages Free: a build is killed at 20 minutes. */
const PLATFORM_LIMIT_SECONDS = 20 * 60

/**
 * The heap cap, and why it is passed explicitly rather than inherited.
 *
 * The build reads 526 MB of generated HTML and writes 17,122 files. V8 sizes the old
 * space from the machine's total RAM, so on a 12 GB desktop it lets garbage accumulate
 * towards several gigabytes before collecting — and on a machine already running a
 * browser and an editor, the OS kills the process before V8 ever decides to collect.
 *
 * The verifier was killed twice exactly that way, exit code -1, after four lines of
 * output. Nothing about the code was wrong; there was nowhere to put the garbage.
 * Capping the heap turns that into ordinary frequent collection: slightly slower, and it
 * runs.
 */
const BUILD_HEAP_MB = 1024

/**
 * The local ceiling.
 *
 * 15 minutes is 75% of the platform limit. That is a deliberate margin rather than a
 * round number chosen for looks: this build has been observed at 12 and at 16 minutes on
 * the same machine with no code change large enough to explain it, which means machine
 * variance alone is worth several minutes. A limit set at the observed maximum would
 * have passed a build that had already grown past what the deploy can survive.
 */
const LOCAL_CEILING_SECONDS = 15 * 60

/**
 * The Astro CLI, resolved from the package rather than hardcoded.
 *
 * The first version ran `node_modules/astro/astro.js`. Astro 7 ships `bin/astro.mjs`,
 * so that path does not exist and the wrapper failed before the build started. A
 * hardcoded path into another package's internals is a path that only ever works for the
 * version it was written against, and it fails as `MODULE_NOT_FOUND` — which reads as a
 * broken install rather than as a wrong path.
 *
 * npm resolves a package's executables through its own `bin` field, so this does the same
 * thing, and keeps working when Astro moves the file again.
 */
function astroEntry () {
  const pkgPath = join(root, 'node_modules', 'astro', 'package.json')
  let pkg
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  } catch {
    console.error(`cannot read ${pkgPath}. Run npm install before npm run build.`)
    process.exit(1)
  }
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.astro
  if (!bin) {
    console.error(`astro ${pkg.version} declares no "astro" bin, so its CLI cannot be invoked directly`)
    console.error(`  run \`npx astro build\` instead`)
    process.exit(1)
  }
  const entry = join(root, 'node_modules', 'astro', bin)
  if (!existsSync(entry)) {
    console.error(`astro ${pkg.version} declares bin "${bin}" but ${entry} does not exist`)
    process.exit(1)
  }
  return { entry, version: pkg.version }
}

const astro = astroEntry()

const started = Date.now()

/** The build's own lines, so a failure prints its output rather than a spinner. */
const tail = []
const keep = (line) => {
  tail.push(line)
  if (tail.length > 60) tail.shift()
}

const child = spawn(
  process.execPath,
  [
    `--max-old-space-size=${BUILD_HEAP_MB}`,
    astro.entry,
    'build'
  ],
  { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: process.env }
)

for (const stream of [child.stdout, child.stderr]) {
  stream.setEncoding('utf8')
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      keep(line)
      // Progress goes to stderr and is one line per page; writing it all out would be
      // 17,000 lines nobody reads. Only the milestones and the failures are echoed.
      //
      // Inside the loop. It sat just after it on the first version, where `line` is out
      // of scope — so the first page's worth of output threw a ReferenceError in the
      // handler and took the wrapper down before the build started. The build it was
      // wrapping had not produced a single page.
      if (/ERROR|Error:|✗|built in|Complete|page\(s\)/.test(line)) {
        process.stdout.write(line + '\n')
      }
    }
  })
}

const code = await new Promise((resolve) => child.on('close', resolve))
const seconds = Math.round((Date.now() - started) / 1000)

if (code !== 0) {
  console.error('\nastro build failed. Its last lines:\n')
  for (const line of tail.slice(-30)) console.error('  ' + line)
  process.exit(code ?? 1)
}

// The page count, read back out of the tail.
//
// ANSI first: astro colourises its output, so the line on disk is
// `ESC[2m[build]ESC[22m  17121 page(s) built in 13m 6s`, and a regex written against the
// bare text matches nothing. The first version did exactly that and reported
// `13m 45s for 0 pages` — a number that looks like a measurement and is not one.
const plain = tail.join('\n').replace(/\u001b\[[0-9;]*m/g, '')
const pages = Number(plain.match(/(\d+)\s+page\(s\)\s+built\s+in/)?.[1] ?? 0)

// Where the wiki index reads it. Written after the fact rather than printed, because a
// number that only appears in a log has to be hunted for and a number that appears in a
// generated document is read.
mkdirSync(join(root, 'site', 'data'), { recursive: true })
const timing = {
  builtOn: new Date().toISOString().slice(0, 10),
  seconds,
  human: `${Math.floor(seconds / 60)}m ${seconds % 60}s`,
  pages,
  platformLimitSeconds: PLATFORM_LIMIT_SECONDS,
  localCeilingSeconds: LOCAL_CEILING_SECONDS,
  shareOfPlatform: Number((seconds / PLATFORM_LIMIT_SECONDS).toFixed(3)),
  /** What a slower machine would see, at the ratio Cloudflare's hardware is usually at. */
  projectedOnCloudflareSeconds: Math.round(seconds * 1.6)
}
writeFileSync(join(root, 'site', 'data', 'build-timing.json'), JSON.stringify(timing, null, 2))

console.log('')
console.log(`build: ${timing.human} for ${pages.toLocaleString('en-GB')} pages`)
console.log(`  ${Math.round(timing.shareOfPlatform * 100)}% of the ${PLATFORM_LIMIT_SECONDS / 60}-minute platform limit`)
console.log(`  projected on Cloudflare hardware at 1.6x: ${(timing.projectedOnCloudflareSeconds / 60).toFixed(1)} minutes`)

if (seconds > LOCAL_CEILING_SECONDS) {
  console.error('')
  console.error(`  FAILED: ${timing.human} exceeds the local ceiling of ${LOCAL_CEILING_SECONDS / 60} minutes.`)
  console.error('  Cloudflare kills a build at 20 minutes and returns nothing, so this has')
  console.error('  to fail here rather than there. Find the page type that grew the build')
  console.error('  before raising the ceiling — raising it is a decision, not a fix.')
  process.exit(1)
}

if (!existsSync(join(root, 'dist', 'sitemap-index.xml'))) {
  console.error('  FAILED: no sitemap-index.xml. The build reported success without one.')
  process.exit(1)
}