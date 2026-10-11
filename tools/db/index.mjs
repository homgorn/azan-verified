// Database access and the shared vocabulary of the research project.
//
// node:sqlite ships with Node 22, so this needs no npm dependency at all. It is
// still flagged experimental, so the warning is suppressed here rather than
// shouted on every run, and re-enabled if NODE_TRACE_SQLITE is set for whoever
// is debugging.

import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const ROOT = join(HERE, '..', '..')
export const DB_PATH = process.env.PRAYER_DB ?? join(ROOT, 'data', 'research.db')
export const SCHEMA_PATH = join(HERE, 'schema.sql')

/**
 * Open the database, creating the schema if it is not there yet.
 *
 * `busyTimeout` matters more than it looks: the importers write in large
 * transactions and a second Node process starting at the same moment will
 * otherwise fail with SQLITE_BUSY and, because the importers are re-runnable,
 * look like a data problem rather than a concurrency one.
 */
export function open (path = DB_PATH, { create = true } = {}) {
  if (create) mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true })
  db.exec('PRAGMA busy_timeout = 5000;')
  if (create) db.exec(readFileSync(SCHEMA_PATH, 'utf8'))
  return db
}

/**
 * The engine revision every engine_output row is attributed to.
 *
 * Bumped to 2026-10-01 when the Kazakh method gained latitude bands and per-field
 * offsets and every angle was re-solved against them. The revision is what the
 * `residuals` view keys on, so without a bump the new output would be scored
 * against the old and the reports would show the change as an improvement of
 * nothing.
 */
export const ENGINE_REV = '2026-10-01'

/**
 * A fingerprint of the engine's own source files.
 *
 * verify.mjs skips re-scoring when a row already exists for the current
 * revision, which is what makes a re-run cheap. That optimisation has a failure
 * mode: the engine is fixed, the revision is not bumped, and the cached rows are
 * served as if they described the fixed engine. It happened here. The day-offset
 * columns had been wrong on every prayer everywhere, the fix was one line, and
 * the database went on reporting the old answer with total confidence, because
 * nothing connected the cached numbers to the code that produced them.
 *
 * A stale cache that reads as fresh is the same defect as a stale view, which
 * cost two runs here already. The fingerprint makes the two impossible to confuse:
 * if the engine's bytes change, the fingerprint changes, and any tool that reads
 * cached output can tell.
 */
export function engineFingerprint () {
  const h = createHash('sha256')
  for (const f of ['prayer-times.mjs', 'solar.mjs', 'methods.mjs', 'timezone.mjs']) {
    h.update(readFileSync(join(HERE, '..', '..', 'src', 'core', f)))
  }
  return h.digest('hex').slice(0, 16)
}

/** Run fn inside one transaction, rolling back on any throw. */
export function tx (db, fn) {
  db.exec('BEGIN')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (e) {
    try { db.exec('ROLLBACK') } catch { /* the transaction is already gone */ }
    throw e
  }
}

/** Insert-or-replace a source row and return its id. */
export function upsertSource (db, s) {
  const row = {
    url: s.url,
    kind: s.kind ?? null,
    authority: s.authority ?? null,
    country: s.country ?? null,
    reachable: s.reachable === undefined ? null : (s.reachable ? 1 : 0),
    status: s.status ?? null,
    bytes: s.bytes ?? null,
    latency_ms: s.latency_ms ?? null,
    note: s.note ?? null,
    retrieved_at: s.retrievedAt ?? new Date().toISOString().slice(0, 10),
  }
  db.prepare(`
    INSERT INTO sources (url, kind, authority, country, reachable, status, bytes, latency_ms, note, retrieved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (url, retrieved_at) DO UPDATE SET
      kind = excluded.kind, authority = excluded.authority, country = excluded.country,
      reachable = excluded.reachable, status = excluded.status, bytes = excluded.bytes,
      latency_ms = excluded.latency_ms, note = excluded.note
  `).run(row.url, row.kind, row.authority, row.country, row.reachable, row.status, row.bytes, row.latency_ms, row.note, row.retrieved_at)
  const got = db.prepare('SELECT id FROM sources WHERE url = ? AND retrieved_at = ?').get(row.url, row.retrieved_at)
  return got.id
}

/** "HH:MM" to decimal hours. NaN-safe, and treats 24:00 as 0. */
export function hhmm (s) {
  if (s == null) return null
  const m = String(s).trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null
  return (h % 24) + min / 60
}

/** Decimal hours to "HH:MM", for display. */
export function toHHMM (h) {
  if (!Number.isFinite(h)) return null
  const t = Math.round(h * 60)
  return `${String(Math.floor((t % 1440) / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const q = (s) => `\`${s.replace(/`/g, '')}\``

/** Count rows, for the import report. */
export function count (db, table) {
  return db.prepare(`SELECT COUNT(*) AS n FROM ${q(table)}`).get().n
}

/** A one-line summary of what is in the database, for verifying a build. */
export function summary (db) {
  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name",
  ).all().map((r) => r.name)
  const out = {}
  for (const t of tables) {
    try { out[t] = count(db, t) } catch { out[t] = 'n/a' }
  }
  return out
}
