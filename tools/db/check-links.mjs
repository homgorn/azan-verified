// Check that every link in the wiki resolves, and that every file is reachable.
//
// A wiki that links to a page which does not exist is worse than one with no
// links, because it looks navigable. And a page that nothing links to is a page
// nobody will find, which is the same problem wearing a disguise.
//
// This reads the files directly. It does not open a browser and does not consult
// the network: an external link is reported as unverified rather than as good,
// because a link checker that fetches every URL turns a two-second check into a
// two-minute one and reports the state of the internet rather than the state of
// the wiki.

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'

const WIKI = 'wiki'
const files = readdirSync(WIKI).filter((f) => f.endsWith('.md')).sort()

let broken = 0
let external = 0
let internal = 0
const linked = new Set()
const anchorsByFile = new Map()

// Collect the anchors each file defines, so an intra-page link can be checked too.
for (const f of files) {
  const body = readFileSync(join(WIKI, f), 'utf8')
  const anchors = new Set()
  for (const m of body.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const slug = m[1]
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-')
    anchors.add(slug)
  }
  anchorsByFile.set(f, anchors)
}

console.log(`checking ${files.length} files`)

for (const f of files) {
  const body = readFileSync(join(WIKI, f), 'utf8')
  for (const m of body.matchAll(/\[([^\]]*)\]\(([^)]+)\)/g)) {
    const [, text, target] = m
    if (/^(https?:|mailto:)/.test(target)) { external++; continue }
    internal++
    const [pathPart, anchor] = target.split('#')
    const targetFile = pathPart ? pathPart.replace(/^\.\//, '') : f
    if (pathPart && !existsSync(join(WIKI, targetFile))) {
      console.log(`  BROKEN FILE  wiki/${f} -> ${target}   (link text: ${text.slice(0, 40)})`)
      broken++
      continue
    }
    linked.add(targetFile)
    if (anchor) {
      const anchors = anchorsByFile.get(targetFile)
      if (anchors && !anchors.has(anchor.toLowerCase())) {
        console.log(`  BROKEN ANCHOR  wiki/${f} -> ${target}   no heading "${anchor}" in ${targetFile}`)
        broken++
      }
    }
  }
}

const orphans = files.filter((f) => !linked.has(f) && f !== 'README.md')

console.log('')
console.log(`  ${internal} internal links, ${external} external, ${broken} broken`)
console.log(`  ${files.length - orphans.length} of ${files.length} files are linked to from somewhere`)

if (orphans.length) {
  console.log('')
  console.log('  not linked to from any other page:')
  for (const o of orphans) console.log(`    wiki/${o}`)
}

if (broken > 0) process.exitCode = 1
