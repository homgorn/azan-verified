# The Research Database

Everything the project has measured, in one place, queryable and re-runnable.

## Why this exists

The findings were in markdown and the evidence was in transient variables. That
is a specific failure, not a stylistic one: every verification run re-fetched
21,900 Kazakh records and six archived captures, and `web.archive.org` returned
503 twice in a single day. A claim that could be re-checked yesterday could not
be re-checked today, so nothing in the wiki was reproducible — it could only be
trusted, and trust is what the whole project is trying to avoid.

The database fixes the reproducibility, not the tidiness. `day_records` holds
what each authority actually published, captured once. After that, scoring the
engine is arithmetic.

## How to use it

```bash
node --no-warnings=ExperimentalWarning tools/db/all.mjs
```

That runs the whole pipeline in order and ends with a control that fails if the
verification has stopped discriminating. Individual steps:

| Step | Command | Network | What it does |
|---|---|---|---|
| 1 | `tools/db/build.mjs` | no | Registry, sources, decisions and places from files already on disk |
| 2 | `tools/db/import-docs.mjs` | no | Competitors, calibrations, wiki pages |
| 3 | `tools/db/record-decisions.mjs` | no | Adds this session's decisions, idempotent on the claim text |
| 4 | `tools/db/import-days.mjs` | **yes** | Fetches the authorities' published times |
| 5 | `tools/db/verify.mjs` | no | Re-scores the engine against every stored record |
| 6 | `tools/db/fit-highlat.mjs` | no | Joint grid search over the high-latitude rule |
| 7 | `tools/db/gen-wiki.mjs` | no | Regenerates the measured figures in the wiki |
| 8 | `tools/db/gen-wiki.mjs --check` | no | Exits 1 if any wiki figure disagrees with the database |
| — | `tools/db/export-decisions.mjs` | no | Writes `decisions.tsv` from the table |
| — | `tools/db/summary.mjs` | no | Prints what the database holds, including what is missing from it |

Step 4 is the only one that touches the network, and it skips any country already
stored in full. It is the step to run when an authority publishes something new,
and the only step that can fail for reasons outside this project.

## The tables that matter

`day_records` is the evidence. One row per place per day, holding the times the
authority published, including the fields the engine does not model yet
(`sunset`, `tahajjud`, `imsak`, `midnight`) because those are the fields a
competitor cannot synthesise.

`engine_output` is the engine's answer to the same row, keyed by an engine
revision. Separate from `day_records` so a record can be re-scored after the
engine changes without re-fetching anything.

`residuals` is a view over the two, taking the difference the short way round
the clock. It is a view and not a table so it cannot disagree with them.

`calibrations` records a fit with its provenance and a verdict. Only a row
marked current is a claim; a fit that could not beat the values already in use is
recorded as a decision not to change them, which is a real result and was
previously recorded as a set of NULLs.

`places`, `sources`, `competitors`, `decisions`, `methods`, `verifications`,
`wiki_pages` carry the rest.

## Idempotence, and the key that constrained nothing

The build runs clean, and running it twice must produce the same numbers. It did
not, and nothing said so.

`places` was keyed `UNIQUE (country, geoname_id, name, lat)`. In SQLite a UNIQUE
index does not constrain rows where any component is `NULL`, and none of the
5,694 Kazakh rows has a `geoname_id`, because the authority does not publish one.
So the key constrained nothing, the `ON CONFLICT` clause never fired, and every
run appended the whole file. After two runs the table held **33,702 rows for
16,851 real places**, every place present four times. `decisions` had no key at
all and reached 292 rows for 146 claims.

The fix is two-part, and the second part is the important one:

- the key is now `(country, name, lat, lng)`, which has no nullable component;
- `build.mjs` and `import-docs.mjs` **delete before inserting**, so correctness no
  longer depends on a subtlety of SQL NULL semantics.

It also compares its own row counts against the previous run and prints the
difference, so a change in the inputs is distinguishable from a change in the
behaviour. Three consecutive runs now print `identical to the previous run`.

The collapsed rows are real, and the build says so:

| Country | Distinct | Source rows | Why |
|---|---:|---:|---|
| KZ | 5,685 | 5,694 | 9 rows repeat a name and coordinate exactly; the authority publishes no id, so a genuine second place cannot be told from a duplicated row |
| UZ | 11,151 | 11,157 | 6 places appear twice at identical coordinates under different GeoNames ids, for instance Jomboy Shahri as 1346469 and 1217414. Unmerged settlements |

Collapsing is the safe direction in both cases: two rows at one coordinate produce
one URL either way.

There is a related trap in the same family. `CREATE TABLE IF NOT EXISTS` silently
keeps the existing definition, so changing a key in `schema.sql` does nothing to a
database that already exists. Two of the errors in this section were only visible
because the file was inspected and the live `sqlite_master` read back and
compared, which is what `tools/db/diag-keys.mjs` now does.

## Two counts that are not the same

A **day-record** is one place on one day. A **day-comparison** is one field of
one day-record. The Kazakh sample is 3,650 day-records and 21,900
day-comparisons.

The wiki previously said "21,900 day-records", which overstated the sample
sixfold. The generated table now carries both columns and the generator asserts
`comparisons = records × 6`, which is what caught a bug in the generator itself
that reported 6 comparisons for 3,650 records.

Any figure quoted anywhere has to name which of the two it is.

## The database is the source; the wiki is generated

Prose stays hand-written. Numbers do not. Every measured table in the wiki sits
between markers and is replaced on each run:

```markdown
<!-- db:verifications -->
...generated...
<!-- /db:verifications -->
```

`gen-wiki.mjs --check` exits 1 if the file on disk differs from what the database
produces now, so a hand edit to a generated figure cannot survive. This was
tested by making exactly such an edit.

That is not ceremony. Three separate figures in this project were wrong in three
separate ways that a reader could not detect: a threshold of −16° for Russia from
a circular classification test that scored a label instead of the output; a
residual inflated to 2,875 minutes by subtracting across midnight instead of the
short way round; and the six-comparisons-for-3,650-records query above. Each was
caught by a check that had to be able to fail.

## What this does not fix

Persisting the records does not create records that do not exist. Kyrgyzstan
serves one day and Uzbekistan serves one day, and one day cannot separate a
shadow factor from a latitude term, so both are reported as `PARTIAL` in the
`verifications` table regardless of how small their residuals look. Turkmenistan
has no public authority, so there is nothing to compare against and no method is
claimed for it.

The high-latitude rule is now scored rather than asserted, and the exhaustive
search over 516,304 parameter triples could not beat the values already in the
registry. That is a confirmation of the existing values, not a new solution, and
the difference between those two statements is the whole point of keeping the
evidence.

## The failures worth knowing about

Every one of these was mine, and every one was caught by a control rather than by
reading the output.

- **Threshold comparison inverted.** `useFallback = midnightAltitude > threshold`.
  I wrote the rule the other way round, which inverted the entire day set and
  produced an empty sample for Russia.
- **Precompute passes swapped.** A high threshold switches the night fraction
  *off*. I used `+99` to force it on, and then read the ordinary angle times as
  though they were the night-fraction times.
- **Opposite slope signs.** Fajr moves *earlier* as its fraction grows and Isha
  moves *later*. Using one sign for both put Isha out by up to 1,252 minutes, and
  a hand test missed it because the hand test only checked Fajr.
- **Unreachability ignored.** The engine's condition is a disjunction: altitude
  above the threshold *or* the angle simply unreachable. Implementing only the
  first was wrong by 1,346 minutes on a single day at Petropavlovsk.
- **Score computed on different day sets.** A candidate scored on the days it
  itself selects can win by ignoring the days it handles badly. The first run
  reported a 0.25-minute improvement while comparing 5,082 comparisons against
  6,228.
- **`CREATE VIEW IF NOT EXISTS` keeps a stale definition.** A corrected formula on
  disk was ignored for two runs. SQLite has no `CREATE OR REPLACE VIEW`, so the
  schema drops and recreates.
- **`.all().length` on an aggregate returns 1**, not the count. It reported one
  scored row when nothing had been scored at all.
- **Data destroyed by a "fix".** A build "corrected" 6,747 Uzbekistan timezones;
  6,625 were `Asia/Samarkand`, a real zone at the same offset. The 40 genuine
  defects were hidden by the repair, and the earlier wiki's count of 122 was
  counting zone *names* rather than resolved *offsets*.
- **A unique key that constrained nothing.** `places` was keyed on a column that
  is `NULL` for every Kazakh row, so `ON CONFLICT` never fired and the table
  doubled on every run. A constraint that silently does nothing is worse than no
  constraint, because it reads as a guarantee.
- **A checker that checked its own output.** The `decisions.tsv` export wrote the
  file and then validated the file, so damaging it on disk and re-running
  reported no problem. Testing that by damaging the file was how it was found.
- **A detector with the wrong scope.** The mojibake detector flagged 189
  legitimate characters across ten clean files, so it was distrusted; then its run
  detection stopped one character short and it silently repaired nothing while
  reporting that it had considered all 24 occurrences.
- **A background job racing an edit.** A pipeline left running in the background
  recreated the database from the schema file *while* the schema was being
  changed underneath it, which made three separate fixes appear not to work. The
  lesson is not technical: a long job must not share files with the process
  editing them.
