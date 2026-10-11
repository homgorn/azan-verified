// A static file server for previewing the built output.
//
// Not a production component and not a stand-in for one: `wrangler pages dev` is the
// honest local stand-in, because it reads `public/_headers` and applies it, and this
// does not. It exists because wrangler's local runtime refused to start — a SQLITE_BUSY
// in its own state database — and a preview is worth more than a workaround that
// would hide a malformed `_headers` rule.
//
// The two differences that matter when reading a preview:
//   * trailing-slash paths resolve to `<path>/index.html`
//   * no compression, no edge headers, no HTTP/2

import { createServer } from 'node:http'
import { readFile, stat, readdir } from 'node:fs/promises'
import { join, extname, normalize } from 'node:path'

const root = process.argv[2] ?? 'dist'
const port = Number(process.argv[3] ?? 8918)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.xsl': 'application/xml; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg'
}

/**
 * A content type per extension, or a warning.
 *
 * `.css` was missing from this table when the server was first written, so the stylesheet
 * went out as `application/octet-stream` and every page rendered unstyled. That is the
 * worst class of preview bug: not an error and not a 404 — a page that renders and looks
 * broken in a way that reads as a broken site. Nothing in an HTTP status check catches
 * it. It was found by opening the preview in a browser and looking at it.
 *
 * So an unmapped extension is announced, once, on stderr. A preview server that quietly
 * invents a content type is worse than one that refuses to.
 */
const warned = new Set()

function contentType (file) {
  const ext = extname(file).toLowerCase()
  const type = TYPES[ext]
  if (type) return type
  if (!warned.has(ext)) {
    warned.add(ext)
    console.warn(
      `serve-dist: no MIME type for "${ext || '(no extension)'}" — served as ` +
      `application/octet-stream, which a browser may refuse to use. Add it to TYPES.`
    )
  }
  return 'application/octet-stream'
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  // Reject traversal before touching the filesystem: normalize collapses `..`, and a
  // preview server that can read outside its own directory is still a server that can.
  const clean = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[\\/])+/, '')
  const candidates = clean.endsWith('/')
    ? [join(root, clean, 'index.html')]
    : [join(root, clean), join(root, clean, 'index.html'), join(root, clean + '.html')]

  for (const file of candidates) {
    try {
      const st = await stat(file)
      if (!st.isFile()) continue
      const body = await readFile(file)
      res.writeHead(200, {
        'Content-Type': contentType(file),
        'Content-Length': body.length,
        'Cache-Control': 'no-store'
      })
      res.end(body)
      return
    } catch { /* try the next shape */ }
  }

  const body = Buffer.from('404\n', 'utf8')
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': body.length })
  res.end(body)
}).listen(port, '127.0.0.1', async () => {
  console.log(`previewing ${root} on http://127.0.0.1:${port}/`)

  // At startup, report every extension the build actually contains that has no type
  // mapped. A preview that cannot serve its own output faithfully is not a preview, and
  // this is the only moment at which the answer is cheap.
  const seen = new Set()
  const missing = []
  const stack = [root]
  while (stack.length) {
    const d = stack.pop()
    let entries
    try { entries = await readdir(d, { withFileTypes: true }) } catch { continue }
    for (const e of entries) {
      const p = join(d, e.name)
      if (e.isDirectory()) { stack.push(p); continue }
      const ext = extname(e.name).toLowerCase()
      if (!ext || seen.has(ext)) continue
      seen.add(ext)
      if (!TYPES[ext]) missing.push(ext)
    }
  }
  console.log(`  build uses: ${[...seen].sort().join(' ')}`)
  if (missing.length) {
    console.warn(`  UNMAPPED: ${missing.join(' ')} — a browser may refuse to use these`)
  } else {
    console.log('  every extension in the build has a MIME type')
  }
})
