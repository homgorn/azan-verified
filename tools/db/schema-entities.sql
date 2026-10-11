-- Entity and ontology layer.
--
-- Why this exists as tables and not as more columns on `places`.
--
-- The site publishes a claim that can be checked: these times were compared against a
-- timetable an authority publishes. That claim rests on facts about *entities* and
-- *relations between them* — an authority publishes a timetable; a timetable was
-- captured over a period; a place lies inside an administrative division; a method is
-- used by a country. Modelling those as rows rather than as prose is what lets the same
-- facts answer more than one question, and what lets an answer engine resolve the site
-- as a source rather than as a set of pages.
--
-- It is also what makes a knowledge graph possible without hand-writing RDF: the triples
-- are already here as (subject, predicate, object), and an export is a SELECT.

-- ---------------------------------------------------------------------------
-- Entities
-- ---------------------------------------------------------------------------

-- Authorities: the body that publishes a timetable. One authority may publish for
-- several countries, and one country may have more than one authority over the period we
-- cover, which is why this is not a column on `places`.
CREATE TABLE IF NOT EXISTS entities (
  id            INTEGER PRIMARY KEY,
  -- Stable public identifier, and the stem of its IRI: /e/{slug}
  slug          TEXT NOT NULL UNIQUE,
  -- The class from the ontology below, not a free string. Constrained by a table so a
  -- typo cannot create a seventh kind of thing.
  kind          TEXT NOT NULL CHECK (kind IN (
                  'authority',       -- a body that publishes a timetable
                  'method',          -- a published or solved calculation convention
                  'country',
                  'admin_area',      -- region, oblast, province
                  'place',           -- a settlement
                  'timezone',
                  'source',          -- a document or API that was read
                  'concept'          -- dawn, shadow ratio, twilight angle…
                )),
  label         TEXT NOT NULL,
  label_localized TEXT,          -- JSON object, locale -> label
  description   TEXT,
  -- IRI, so the same entity can be identified outside this site and matched to Wikidata
  -- or another vocabulary. Null where nothing corresponds.
  iri           TEXT,
  -- Where the entity came from, and when it was last confirmed. Every row in this
  -- database is either read from something or derived from something, and the
  -- difference matters when a figure is challenged.
  source_id     INTEGER REFERENCES sources(id),
  confirmed_on  TEXT,
  notes         TEXT
);

CREATE INDEX IF NOT EXISTS idx_entities_kind ON entities(kind);
CREATE INDEX IF NOT EXISTS idx_entities_label ON entities(label);

-- ---------------------------------------------------------------------------
-- Triples
-- ---------------------------------------------------------------------------
--
-- (subject, predicate, object) over entity ids. `object_id` is null when `object_value`
-- carries a literal: a number, a date, a unit. The predicates are the vocabulary; there
-- is a controlled list in `predicates` so that a query can rely on them.

CREATE TABLE IF NOT EXISTS predicates (
  slug        TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  -- What an object of this predicate is: entity, string, number, date, duration.
  -- `boolean` was added after the table was first created, because two of this domain's
  -- most important relations are booleans: whether an authority published its parameters,
  -- and whether a place sits within 25 km of a checked one. Modelling those as strings
  -- would mean every query comparing them re-implements a boolean parse.
  object_kind TEXT NOT NULL CHECK (object_kind IN ('entity', 'string', 'number', 'date', 'boolean')),
  description TEXT
);

CREATE TABLE IF NOT EXISTS triples (
  id          INTEGER PRIMARY KEY,
  subject_id  INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
  predicate   TEXT NOT NULL REFERENCES predicates(slug),
  object_id   INTEGER REFERENCES entities(id) ON DELETE CASCADE,
  object_value TEXT,
  -- Provenance for the triple itself, which is not always the provenance of the subject.
  -- "Kazakhstan uses method X" is derived from 3,650 day-records; the entity is from
  -- GeoNames. Collapsing those into one source_id would lose the distinction between
  -- what was read and what was concluded.
  source_id   INTEGER REFERENCES sources(id),
  derived_from TEXT,             -- what this was computed from, in words
  measured_on TEXT,              -- date the measurement was taken, where there was one
  confidence  REAL               -- null rather than 1.0 where it was not established
);

CREATE INDEX IF NOT EXISTS idx_triples_subject ON triples(subject_id);
CREATE INDEX IF NOT EXISTS idx_triples_predicate ON triples(predicate);
CREATE INDEX IF NOT EXISTS idx_triples_object ON triples(object_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_triples_unique
  ON triples(subject_id, predicate, COALESCE(object_id, -1), COALESCE(object_value, ''));

-- ---------------------------------------------------------------------------
-- Facets: the attributes a reader would filter by
-- ---------------------------------------------------------------------------
--
-- Deliberately a *list of attributes*, not a set of generated filter pages. A filter page
-- exists only when a reader has a reason to ask the question its URL answers, and "all
-- cities with more than 50,000 people" is a list that exists to be linked. The attribute
-- has to survive a visitor asking "what is the timezone of Almaty" in prose before it is
-- allowed anywhere near a URL.
--
-- So this table records the attribute and its vocabulary, which supports the prose and
-- the data export, and the verifier refuses to generate a facet page from a row here
-- unless the facet is also listed in `site.config.mjs` with a stated reader question.

CREATE TABLE IF NOT EXISTS facet_attributes (
  slug        TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  label_localized TEXT,
  -- The reader question this attribute answers. Null means there isn't one, and the
  -- attribute is data-only.
  question    TEXT,
  kind        TEXT NOT NULL CHECK (kind IN ('number', 'string', 'entity', 'date', 'boolean')),
  unit        TEXT,
  -- Whether a facet URL may exist for it. Default off.
  publishable INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS facet_values (
  attribute   TEXT NOT NULL REFERENCES facet_attributes(slug),
  value       TEXT NOT NULL,
  label       TEXT,
  entity_id   INTEGER REFERENCES entities(id),
  PRIMARY KEY (attribute, value)
);

-- place_id -> attribute -> value. Narrow table because most places carry most
-- attributes, and a wide table with three nullable columns is worse for both storage and
-- every query that does not want them.
--
-- `place_id` is the GeoNames id, NOT `places.id`. That is not a shortcut, it is the only
-- correct key: `places` holds 16,836 rows from the authority APIs' city lists and every
-- one of them has a NULL `geoname_id`, because those APIs do not return one. The
-- published registry is built from the GeoNames dump, which is where geonameid comes
-- from. The two sets share no key, so joining them means guessing — by name, by
-- coordinates, by both — and a facet attached to the wrong place is worse than no facet.
-- There is therefore no foreign key here, and the ids are the registry's own.
CREATE TABLE IF NOT EXISTS place_facets (
  place_id    INTEGER NOT NULL,
  attribute   TEXT NOT NULL REFERENCES facet_attributes(slug),
  value       TEXT NOT NULL,
  numeric_value REAL,
  PRIMARY KEY (place_id, attribute)
);

CREATE INDEX IF NOT EXISTS idx_place_facets_attr ON place_facets(attribute, value);

-- ---------------------------------------------------------------------------
-- User-facing questions, with the answer's provenance
-- ---------------------------------------------------------------------------
--
-- The intent layer. A reader arrives asking something; this records what they asked, the
-- page that answers it, and — the part that matters — whether that page can say how far
-- its own answer has been checked.
--
-- It exists because FAQPage schema was retired on 2026-05-07 and "we removed the markup"
-- is not the same as "we removed the questions". The questions are real and they are
-- answered in prose on the pages; this table makes them enumerable so they can be
-- checked for coverage and translated deliberately rather than by whoever edits a
-- template next.

CREATE TABLE IF NOT EXISTS questions (
  id            INTEGER PRIMARY KEY,
  -- The question as a reader would type it, in each locale.
  text_localized TEXT NOT NULL,
  -- Which of the site's pages answers it. Null means nothing answers it yet.
  answered_by   TEXT,            -- path template, e.g. /{locale}/{country}/{city}/
  -- Whether the answer can state its own verification status.
  verifiable    INTEGER NOT NULL DEFAULT 0,
  -- Why there is no answer, when answered_by is null. This is the useful column.
  gap           TEXT,
  priority      INTEGER,
  recorded_on   TEXT
);

-- ---------------------------------------------------------------------------
-- Content: the notes, and their translations
-- ---------------------------------------------------------------------------
--
-- The notes were English-only and the templates were English-only, which meant four
-- languages got a Russian or English page with a translated title. Both halves are
-- recorded here so a translation is a row with a status rather than an edit to a
-- markdown file, which means "which languages does this note exist in" is a query.
--
-- `slug` is NOT unique on its own. One note has one row per language, and this table
-- first declared `slug TEXT NOT NULL UNIQUE` alongside the composite
-- `UNIQUE (slug, locale)` — two constraints on the same fact, one of which contradicts
-- the other. The single-column one made the *second* translation of any note impossible
-- to insert, which is the exact operation the table exists to record. A note is
-- identified by the pair; the slug alone identifies the document, and four documents
-- share it.

CREATE TABLE IF NOT EXISTS notes (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL,
  title       TEXT NOT NULL,
  locale      TEXT NOT NULL,
  -- Source language of the original, so a machine translation can be labelled as one.
  source_locale TEXT NOT NULL DEFAULT 'en',
  kind        TEXT CHECK (kind IN ('original', 'translation', 'machine-translation')),
  body_path   TEXT,              -- where the markdown lives
  -- Which measurement the note reports, so a correction to a figure points at it.
  measures_verification_id INTEGER REFERENCES verifications(id),
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'published')),
  published_on TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_slug_locale ON notes(slug, locale);
CREATE INDEX IF NOT EXISTS idx_notes_status ON notes(status);

-- ---------------------------------------------------------------------------
-- Site pages, so the wiki index and the verifier agree on what exists
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS site_pages (
  id          INTEGER PRIMARY KEY,
  path        TEXT NOT NULL UNIQUE,
  kind        TEXT NOT NULL CHECK (kind IN (
                'root', 'locale-home', 'country', 'region', 'place',
                'month', 'method', 'accuracy', 'note', 'note-index',
                'feed', 'export', 'utility'
              )),
  locale      TEXT,
  entity_id   INTEGER REFERENCES entities(id),
  -- What this page claims, and whether it can back it up. Read by the verifier.
  claims      TEXT,
  verifiable  INTEGER NOT NULL DEFAULT 0,
  generated_on TEXT
);

CREATE INDEX IF NOT EXISTS idx_site_pages_kind ON site_pages(kind);
