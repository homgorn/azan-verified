-- Prayer-times research database.
--
-- The database is the system of record. The markdown wiki is generated from it,
-- so a number in prose cannot drift away from what was actually measured.
--
-- The table that matters most is `day_records`: the authority's own published
-- times, captured once and never re-fetched. That is not tidiness. The Kazakh
-- API served 21,900 records on every verification run, and the Russian ones came
-- from web.archive.org, which returned 503 twice in a single day. Re-measuring
-- is not free and is not always possible.
--
-- Reserved fields exist because authorities publish more than five prayers.
-- DUM KZ sends `imsak`; DUM KG sends `tahajjud` and a `sunset` distinct from
-- `maghrib`; several send `midnight`. A schema that only has the five plus
-- sunrise has nowhere to put them, and they are exactly the fields a competitor
-- cannot synthesise.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Provenance
-- ---------------------------------------------------------------------------

-- Every URL this project has ever read from, with when and how it behaved.
-- One row per observation, not per URL, because "blocked" verdicts are stored
-- with their timeout and a source that failed once and succeeded later needs
-- both records. A "blocked" verdict is not a fact until the timeout is stored
-- beside it, since a timeout manufactures a false negative.
CREATE TABLE IF NOT EXISTS sources (
  id            INTEGER PRIMARY KEY,
  url           TEXT NOT NULL,
  kind          TEXT,                    -- authority-api | archive | competitor | docs | dataset
  authority     TEXT,                    -- which body publishes it
  country       TEXT,
  reachable     INTEGER,                 -- 1 yes, 0 no, NULL untested
  status        INTEGER,                 -- last HTTP status
  bytes         INTEGER,
  latency_ms    INTEGER,
  note          TEXT,
  retrieved_at  TEXT NOT NULL,
  UNIQUE (url, retrieved_at)
);
CREATE INDEX IF NOT EXISTS idx_sources_url ON sources(url, retrieved_at);

-- ---------------------------------------------------------------------------
-- The registry
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS methods (
  id                  TEXT PRIMARY KEY,
  -- PRIMARY KEY is the unique constraint here, and it is never NULL, so this
  -- table cannot accumulate duplicates the way a nullable secondary key did.
  name                TEXT NOT NULL,
  name_localized      TEXT,              -- JSON object of locale -> name
  fajr_angle          REAL,
  isha_angle          REAL,
  sunrise_angle       REAL,
  maghrib_angle       REAL,
  shadow_factor       REAL,
  asr_offset_minutes  REAL,              -- a measured flat offset on Asr, not an angle error
  minutes_added       REAL,
  maghrib_delay_min   REAL,
  isha_interval_min   REAL,
  high_lats_rule      TEXT,
  high_lats_fajr_frac REAL,
  high_lats_isha_frac REAL,
  high_lats_threshold REAL,
  valid_below         REAL,
  max_latitude        REAL,
  countries           TEXT,              -- JSON array
  timezones           TEXT,              -- JSON array; every country-scoped method must have one
  unconfirmed         INTEGER NOT NULL DEFAULT 0,
  source              TEXT,
  notes               TEXT,
  updated_at          TEXT NOT NULL
);

-- A method's fit is a measurement with a method, not a fact about the method.
-- Several calibrations can exist for one method over time; the current one is
-- whichever `is_current`.
CREATE TABLE IF NOT EXISTS calibrations (
  id             INTEGER PRIMARY KEY,
  method_id      TEXT NOT NULL REFERENCES methods(id),
  scope          TEXT NOT NULL,          -- normal-regime | high-latitude
  parameters     TEXT NOT NULL,          -- JSON, the fitted values
  record_count   INTEGER,
  mean_abs_min   REAL,
  p50_min        REAL,
  p95_min        REAL,
  max_min        REAL,
  tolerance_min  REAL,
  provenance     TEXT,                   -- which tool fitted it, from what
  is_current     INTEGER NOT NULL DEFAULT 1,
  measured_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cal_method ON calibrations(method_id, scope, is_current);

-- ---------------------------------------------------------------------------
-- Places
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS places (
  id          INTEGER PRIMARY KEY,
  country     TEXT NOT NULL,
  geoname_id  INTEGER,
  name        TEXT NOT NULL,
  ascii_name  TEXT,
  admin1      TEXT,
  admin1_code TEXT,
  admin2      TEXT,
  feature_code TEXT,
  population  INTEGER,                  -- 0 in GeoNames means unknown, not empty
  lat         REAL NOT NULL,
  lng         REAL NOT NULL,
  timezone    TEXT,                     -- as the source gives it, never silently corrected
  tz_offset   REAL,                     -- what that zone actually resolves to
  source_id   INTEGER REFERENCES sources(id),
  -- The key is (country, name, lat, lng) and NOT the more natural
  -- (country, geoname_id, name, lat). A UNIQUE index in SQLite does not
  -- constrain rows where any component is NULL, and every one of the 5,694
  -- Kazakh rows has a NULL geoname_id because the authority does not publish
  -- one. So the geoname_id variant constrained nothing, the ON CONFLICT clause
  -- never fired, and every run appended the whole file again: 16,851 rows became
  -- 33,702 after two runs, with every place present four times.
  --
  -- A unique constraint that silently constrains nothing is worse than none,
  -- because it reads as a guarantee. The guard below asserts the key is real.
  UNIQUE (country, name, lat, lng)
);
CREATE INDEX IF NOT EXISTS idx_places_country ON places(country);
CREATE INDEX IF NOT EXISTS idx_places_name ON places(country, name);
CREATE INDEX IF NOT EXISTS idx_places_geo ON places(lat, lng);

-- The source's timezone is kept verbatim even when it is wrong, because
-- overwriting it hides the defect rather than fixing it. An earlier build
-- "corrected" the Uzbekistan rows in place and blanked 6,747 of them, which was
-- wrong twice over: Asia/Samarkand is a real zone at the same UTC+5 offset and
-- was harmless, and destroying the source value makes the dataset unreproducible.
-- This view names the rows that need a human decision instead.
--
-- GeoNames gives 6,625 Uzbekistan places Asia/Samarkand, real zone, same offset.
-- The 122 that matter are near-border settlements given a neighbouring country's
-- zone: Aqtobe 41, Bishkek 38, Dushanbe 21, Ashgabat 9, Qyzylorda 9, Almaty 2,
-- Kyiv 1, Urumqi 1. Some of those are two hours out.
DROP VIEW IF EXISTS places_tz_mismatch;
CREATE VIEW places_tz_mismatch AS
SELECT country, timezone, tz_offset, COUNT(*) AS n
FROM places
WHERE tz_offset IS NOT NULL
  AND tz_offset <> (
    SELECT tz_offset FROM places p2
    WHERE p2.country = places.country AND p2.tz_offset IS NOT NULL
    GROUP BY p2.country ORDER BY COUNT(*) DESC LIMIT 1
  )
GROUP BY country, timezone, tz_offset
ORDER BY n DESC;

-- ---------------------------------------------------------------------------
-- The measured truth
-- ---------------------------------------------------------------------------

-- One row per place per day, as the authority published it.
-- Times are decimal hours local to the place. A NULL means the authority did
-- not publish that field, which is different from a value of 0.
CREATE TABLE IF NOT EXISTS day_records (
  id          INTEGER PRIMARY KEY,
  country     TEXT NOT NULL,
  method_id   TEXT NOT NULL REFERENCES methods(id),
  place_label TEXT NOT NULL,             -- the authority's own name for it
  lat         REAL NOT NULL,
  lng         REAL NOT NULL,
  utc_offset  REAL NOT NULL,
  zone        TEXT,
  date        TEXT NOT NULL,             -- ISO YYYY-MM-DD
  dow         TEXT,
  fajr        REAL,
  sunrise     REAL,
  dhuhr       REAL,
  asr         REAL,
  maghrib     REAL,
  isha        REAL,
  -- Fields the engine does not model yet, kept because they are published.
  sunset      REAL,
  tahajjud    REAL,
  imsak       REAL,
  midnight    REAL,
  -- Window ends, for the authorities that publish a begin-to-end range rather
  -- than an instant. Tajikistan is the one in scope: shuroiulamo.tj prints each
  -- prayer as "04:24 - 05:51", where the first time is the prayer and the second
  -- is when the window closes. Isha there runs 20:36 to 04:23, past midnight into
  -- the next civil day.
  --
  -- These are stored rather than discarded because the close is not derivable from
  -- the next prayer: on 2026-09-01 Maghrib closes at 19:46 and Isha does not begin
  -- until 20:36, a gap of fifty minutes in which the authority says no prayer is
  -- due. A model that computed the close as "the next prayer" would invent a time
  -- the authority has not published.
  fajr_end    REAL,
  dhuhr_end   REAL,
  asr_end     REAL,
  maghrib_end REAL,
  isha_end    REAL,
  source_id   INTEGER REFERENCES sources(id),
  capture_note TEXT,                     -- why this row looks odd, if it does
  UNIQUE (country, method_id, lat, lng, date)
);
CREATE INDEX IF NOT EXISTS idx_days_country_date ON day_records(country, date);
CREATE INDEX IF NOT EXISTS idx_days_method ON day_records(method_id);

-- Which engine produced a row of cached output, and a fingerprint of the code
-- that produced it.
--
-- The revision alone is not enough. verify.mjs skips re-scoring when a row exists
-- for the current revision, and that optimisation served stale rows after the
-- engine's day-offset bug was fixed without the revision being bumped. The
-- database reported the old, wrong answer with complete confidence, because
-- nothing connected the cached numbers to the code that produced them.
CREATE TABLE IF NOT EXISTS engine_runs (
  engine_rev  TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,            -- sha256 of src/core, so a code change is visible
  scored_at   TEXT NOT NULL,
  records     INTEGER
);

-- What the engine produced for the same place and day. Separate rather than
-- columns on day_records, so a record can be re-scored after the engine
-- changes without re-fetching the authority.
--
-- The *_day_offset columns exist because a prayer can legitimately fall on the
-- NEXT civil day. Isha at Murmansk in late summer is placed after local
-- midnight, and the authority prints it on the row for that same nominal day.
-- Both are right; comparing the folded hour values then reports a 24 hour error.
-- Storing the offset makes that visible instead of turning it into a 1,435
-- minute residual, and it is what a UI needs in order to render the day
-- boundary honestly.
CREATE TABLE IF NOT EXISTS engine_output (
  id            INTEGER PRIMARY KEY,
  day_record_id INTEGER NOT NULL REFERENCES day_records(id) ON DELETE CASCADE,
  engine_rev    TEXT NOT NULL,             -- which revision of the engine produced this
  fajr          REAL, sunrise REAL, dhuhr REAL, asr REAL, maghrib REAL, isha REAL,
  midnight      REAL,
  fajr_day_offset    INTEGER NOT NULL DEFAULT 0,
  sunrise_day_offset INTEGER NOT NULL DEFAULT 0,
  isha_day_offset    INTEGER NOT NULL DEFAULT 0,
  maghrib_day_offset INTEGER NOT NULL DEFAULT 0,
  UNIQUE (day_record_id, engine_rev)
);

-- Every revision, for asking what the engine used to produce. A superseded
-- revision's rows are kept because knowing what it said is worth something.
--
-- Residual per field, in minutes, signed, taking the SHORT way round the clock.
-- A linear difference reports 1,435 minutes for a four-minute disagreement that
-- straddles midnight, which is exactly how the Murmansk Isha case surfaced
-- before it was understood.
--
-- circ(a, b) in minutes = the value in (-720, 720] congruent to (a - b) * 60.
-- The circular form is inlined rather than delegated to a SQL function, because
-- SQLite has no CREATE FUNCTION IF NOT EXISTS and the schema has to be
-- re-runnable without a migration step. An earlier version used a CASE that
-- subtracted 1440 in both directions and could not survive a double wrap, which
-- turned a 1,435 minute residual into 2,875.
DROP VIEW IF EXISTS residuals;
DROP VIEW IF EXISTS residuals_all;
CREATE VIEW residuals_all AS
SELECT
  d.id            AS day_record_id,
  d.country,
  d.method_id,
  d.place_label,
  d.lat,
  d.date,
  o.engine_rev,
  ROUND(CASE WHEN o.fajr IS NULL OR d.fajr IS NULL THEN NULL
             ELSE (o.fajr - d.fajr) * 60.0 - 1440.0 * ROUND((o.fajr - d.fajr) * 60.0 / 1440.0) END, 3) AS fajr_delta,
  ROUND(CASE WHEN o.sunrise IS NULL OR d.sunrise IS NULL THEN NULL
             ELSE (o.sunrise - d.sunrise) * 60.0 - 1440.0 * ROUND((o.sunrise - d.sunrise) * 60.0 / 1440.0) END, 3) AS sunrise_delta,
  ROUND(CASE WHEN o.dhuhr IS NULL OR d.dhuhr IS NULL THEN NULL
             ELSE (o.dhuhr - d.dhuhr) * 60.0 - 1440.0 * ROUND((o.dhuhr - d.dhuhr) * 60.0 / 1440.0) END, 3) AS dhuhr_delta,
  ROUND(CASE WHEN o.asr IS NULL OR d.asr IS NULL THEN NULL
             ELSE (o.asr - d.asr) * 60.0 - 1440.0 * ROUND((o.asr - d.asr) * 60.0 / 1440.0) END, 3) AS asr_delta,
  ROUND(CASE WHEN o.maghrib IS NULL OR d.maghrib IS NULL THEN NULL
             ELSE (o.maghrib - d.maghrib) * 60.0 - 1440.0 * ROUND((o.maghrib - d.maghrib) * 60.0 / 1440.0) END, 3) AS maghrib_delta,
  ROUND(CASE WHEN o.isha IS NULL OR d.isha IS NULL THEN NULL
             ELSE (o.isha - d.isha) * 60.0 - 1440.0 * ROUND((o.isha - d.isha) * 60.0 / 1440.0) END, 3) AS isha_delta,
  o.isha_day_offset
FROM day_records d
JOIN engine_output o ON o.day_record_id = d.id;

-- Only the CURRENT engine revision.
--
-- The view used to span every revision, and once a second revision was scored it
-- held 7,598 rows for 3,799 records, so every count taken from it silently came
-- out doubled. A figure that claims to describe today's engine must not quietly
-- include what last month's engine said.
--
-- The current revision is the most recently scored one, read from engine_runs,
-- rather than a string repeated here, so bumping ENGINE_REV cannot leave this
-- view reading stale data.
--
-- SQLite has no CREATE OR REPLACE VIEW, only DROP then CREATE, which is why the
-- drop is spelled out. CREATE VIEW IF NOT EXISTS silently keeps a stale
-- definition: the circular formula below was corrected on disk and two runs later
-- the stored view was still the original CASE version, reporting a 2,875 minute
-- residual for what is a 4 minute disagreement.
DROP VIEW IF EXISTS residuals;
CREATE VIEW residuals AS
SELECT * FROM residuals_all
WHERE engine_rev = (
  SELECT engine_rev FROM engine_runs
  ORDER BY scored_at DESC, engine_rev DESC LIMIT 1
);

-- ---------------------------------------------------------------------------
-- Findings, decisions, prose
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS decisions (
  id       INTEGER PRIMARY KEY,
  decided_at TEXT NOT NULL,
  claim     TEXT NOT NULL,               -- what was decided or claimed
  why      TEXT,                         -- why it was believed at the time
  evidence TEXT,                         -- what the measurement actually showed
  outcome  TEXT,                         -- what was done
  retracted INTEGER NOT NULL DEFAULT 0, -- 1 where the row records a retraction
  -- The claim is the identity. Without this the table doubled from 146 to 292 on
  -- the second build, because build.mjs re-imports decisions.tsv and nothing
  -- stopped it appending a second copy of every row. A decision trail that
  -- contains each decision twice cannot be read as a sequence.
  UNIQUE (claim)
);

-- A verification run: what was claimed, how it was checked, what came back.
-- The wiki's verification table is generated from here, which is the point.
CREATE TABLE IF NOT EXISTS verifications (
  id           INTEGER PRIMARY KEY,
  claim        TEXT NOT NULL,
  method       TEXT NOT NULL,            -- how it was checked
  scope        TEXT,                     -- which country/method
  records      INTEGER,
  mean_abs_min REAL,
  p50_min      REAL,
  p95_min      REAL,
  max_min      REAL,
  verdict      TEXT NOT NULL,            -- VERIFIED | NOT VERIFIED | PARTIAL
  ran_at       TEXT NOT NULL
);

-- Competitor sites, measured not recalled.
CREATE TABLE IF NOT EXISTS competitors (
  id          INTEGER PRIMARY KEY,
  domain      TEXT NOT NULL,
  country     TEXT,
  platform    TEXT,
  method_claimed TEXT,
  app_downloads INTEGER,
  app_rating  REAL,
  app_reviews INTEGER,
  notes       TEXT,
  source_id   INTEGER REFERENCES sources(id),
  measured_at TEXT NOT NULL,
  UNIQUE (domain, measured_at)
);

-- The wiki itself. Prose is hand-written and lives here so the pages and the
-- numbers behind them are in one place; `generated_at` records when the
-- measured figures were last injected.
CREATE TABLE IF NOT EXISTS wiki_pages (
  slug         TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  position     INTEGER,
  confidence   TEXT,
  body         TEXT NOT NULL,            -- the markdown
  generated_at TEXT
);
