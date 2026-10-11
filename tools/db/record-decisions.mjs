// Record the decisions taken while building the research database.
//
// Written as a separate file from build.mjs because build.mjs re-imports
// decisions.tsv, and the TSV is now an export of the table. Without this file
// the next build would overwrite the table with the exported rows and the
// decisions recorded here would survive only in the export, which is circular.

import { open, tx } from './index.mjs'

const TODAY = '2026-09-29'

const DECISIONS = [
  ['RETRACTED: azan.su publishes wrong times for Noyabrsk',
    'The coordinates for Noyabrsk used in this project were 65.9706 N, 86.8472 E, a value that was never checked against any source. Against those coordinates the best month of any year was 96.6 minutes out on sunrise, which is far too large for a rounding or timezone effect, and the conclusion drawn was that azan.su was publishing times for somewhere else',
    'The coordinates were wrong, not azan.su. GeoNames geonameid 1496503 puts Noyabrsk at 63.19309 N, 75.43728 E, and both the Russian and the English Wikipedia give 63.20 N, 75.45 E. At those coordinates the engine reproduces the page to 0.94 minutes mean absolute across all six fields, against 48.72 minutes at the invented ones. Solving for the coordinates that do reproduce the page returned 63.20 N 75.40 E, two kilometres from the gazetteer entry',
    'azan.su is faithful to the gazetteer. Noyabrsk is now a verified city at 63.19 N, and the high-latitude rule is verified at that latitude, which was a stated blocker'],

  ['RETRACTED: the Russian high-latitude data was unusable because a capture could not be dated',
    'The snapshot stamps said June and July 2026 and the pages print 30 days beginning on a Wednesday, which is no month of 2026, so the weekday guard rejected the captures',
    'The month is identified from the weekday pattern, the length of the month, and the published sunrise, in that order of necessity. Yakutsk and Murmansk are April 2026, reproduced to 0.45 and 0.94 minutes on sunrise against a 57 to 84 minute margin over the next candidate. Noyabrsk is June 2026 to 0.27 minutes',
    'The stamps were wrong and the data was good. data/ru-resolved.json records the identification and the importer reads it'],

  ['Kyrgyzstan is a range, not a single day',
    'The API was recorded as serving today only, which is what it does with no date parameters. Both start and end are accepted, as DD-MM-YYYY',
    'ISO dates return 400 "Invalid Start and/or End date Field", which reads as a rejected request rather than a rejected format. The span is capped at 60 days and the cap is silent: 90, 180, 365 and 730 days all return the same 60 with no error, so a naive importer stores January to March and calls it a year. Five cities, 365 days each, 1,825 day-records',
    'Kyrgyzstan is no longer a single-day result and can be fitted properly'],

  ['The Asr rule is measured per authority, and it is not what inference said',
    'The shadow factor was previously inferred, and across four authorities every inferred value was wrong. Kyrgyzstan had one day, which cannot separate a shadow factor from a latitude term',
    'Fitting 16 candidate factors against 1,825 Kyrgyz records: 2.00 scores 0.248 minutes and 1.0 scores 54.79, and 2.00 is the only value within 0.001 of the best, with the runner-up 1.9 three and a half minutes behind. Kazakhstan 2.00, Russia 1.00, each uniquely identified against a Shafi-to-Hanafi gap of 50 to 72 minutes',
    'Kyrgyzstan and Kazakhstan are Hanafi and Russia is Shafi, by measurement. The Asr gap is the largest single disagreement between sites in this region'],

  ['Kyrgyzstan carries a 1.33 minute constant on Asr, and it is a time offset not an angle error',
    'After the shadow factor was confirmed, a residual of 1.33 minutes remained on Asr while every other field showed a clean half-minute truncation bias',
    'The residual is flat at -1.80 to -1.90 in every month of 2026 with a standard deviation of 0.29, while the Hanafi Asr angle runs from about 20 to 23 degrees, so a wrong angle would vary. Truncating the angle to whole degrees, half degrees or tenths does not improve it and every quantisation gives an identical result. Removing the constant takes Asr from 1.330 to 0.248 and the worst case to 0.52, with the standard deviation unchanged',
    'asrOffsetMinutes 1.33 on the Kyrgyz method. The same constant is NOT applied to Kazakhstan or Russia, where it moves the residual by less than the noise'],

  ['Tajikistan is modelled as windows, because that is what the authority publishes',
    'shuroiulamo.tj prints each prayer as a begin-to-end range with the first time being the prayer, and Isha runs 20:36 to 04:23, past midnight',
    'The close of a window is not the next prayer: on every one of 30 days Maghrib closes at 19:46 and Isha does not open until 20:36, a gap of exactly 50 minutes in which the authority says nothing is due. A model that computed the close as the next prayer would invent a time the authority has not published. The site also publishes the time the sun sets as makruh, for which praying is forbidden, and no sunrise at all',
    'day_records carries a close for each prayer, the generator reports which fields each authority publishes, and the angles are marked as unfitted placeholders rather than dressed up as a solution'],

  ['A snapshot filename is not a date, and a guard that a coincidence can pass is not a guard',
    'The Russian captures were dated from the Wayback snapshot stamp, checked only by the weekday printed for day 1',
    '1 July 2026 is genuinely a Wednesday, so the stamp 20260705 passed the guard and thirty July rows were stored for Yakutsk while the page had served April. Those rows then scored a 186 minute residual and read as a broken engine. Separately, an archived Murmansk page printed a 31 April, which the plausibility filter accepted because a stray row is still in prayer order',
    'The month is identified from the published times, rows in any other month are deleted rather than averaged in, and a day that does not exist in its month is dropped with a message'],

  ['The Russian captures are read from disk, not re-fetched',
    'Dropping the database to rebuild it destroyed 147 Russian day-records, because the only copy was in the database and web.archive.org was unreachable. It has returned 503 twice on other days',
    'The captured pages were summarised into data/ru-highlat-raw.json, and the importer reads that. The cache also holds Noyabrsk, which the network path never collected, and holding data only in the database it populates means the evidence disappears the first time the source is down',
    'Russian data is reproducible with no network at all, and the loss was recovered from disk in a form that is better identified than what was lost'],

  ['The day-boundary offset is read off the unwrapped value, not compared to noon',
    'The offset was computed as "the folded time differs from noon by 23 hours", which can never be true because the folded value is always within 24 of noon. Every prayer on every day returned 0, while 11 Russian records genuinely have an Isha on the following civil day',
    'tools/db/check-dayoffset.mjs compares the reported offset against floor(unwrapped/24) on named dates and across every stored record: 11 of 11 now correct, against 0 of 11 before. Four schema columns that were always zero',
    'The offset is a property of the value the engine had before folding, so it is derived from that value directly'],

  ['Every cache key carries a fingerprint of the engine source',
    'verify.mjs skips re-scoring when a row exists for the current revision. The one-line offset fix therefore did not take effect, and the database went on reporting the old wrong answer with complete confidence. A stale cache that reads as fresh is the same defect as a stale view, which had already cost two runs',
    'engine_runs records a sha256 of src/core. tools/db/control-fingerprint.mjs edits a comment in the engine, asserts the fingerprint moves, restores the file and asserts it moves back: d84fe916 -> 94c12770 -> d84fe916',
    'A code change is now visible to anything reading the cache, and the control is in the pipeline'],

  ['The residuals view covers only the current engine revision',
    'It spanned every revision, so once a second revision was scored it held 7,598 rows for 3,799 records and every count taken from it silently came out doubled',
    'residuals_all keeps the history and residuals filters to the most recently scored revision, read from engine_runs rather than a repeated string. The per-country figures are unchanged at 22,794 comparisons',
    'A figure claiming to describe today\'s engine cannot quietly include what last month\'s engine said'],

  ['data/highlat-calibration.json is no longer imported',
    'import-docs.mjs inserted its rows on every run, reintroducing NULL statistics that the wiki generator then crashed formatting. The file records a fit that was never scored, with a Russian half of zero records',
    'The rows are dropped on sight by import-docs.mjs and tools/db/fit-highlat.mjs is the only writer. The generator renders an unscored calibration as "not scored" rather than throwing, because a generator that crashes on unexpected data turns a data problem into a pipeline failure',
    'A superseded artefact is disconnected, not merely deprioritised'],

  ['Every table the importers own is cleared before re-inserting',
    'The build relied on ON CONFLICT clauses, and two of the keys they targeted constrained nothing. places was keyed on geoname_id, which is NULL for all 5,694 Kazakh rows, and a UNIQUE index does not constrain rows with a NULL component, so the clause never fired and every run appended the whole file. decisions had no key at all',
    'places reached 33,702 rows for 16,851 real places after two runs, and decisions 292 rows for 146 claims. The build now deletes first, and compares its row counts against the previous run, printing "identical to the previous run" across three consecutive runs',
    'Correctness no longer depends on a subtlety of SQL NULL semantics, and a change in behaviour is distinguishable from a change in inputs'],

  ['The places key is (country, name, lat, lng), not geoname_id',
    'A key with a nullable component constrains nothing, and every Kazakh row has no id to key on. The remaining question was whether collapsing rows loses places, so the count difference is reported rather than hidden',
    'KZ 5,685 distinct from 5,694 source rows, 9 exact name+coordinate repeats. UZ 11,151 from 11,157, 6 places at identical coordinates under different GeoNames ids, for instance Jomboy Shahri as 1346469 and 1217414',
    'Two rows at one coordinate produce one URL either way, so collapsing is the safe direction in both countries'],

  ['A long job must not share files with the process editing them',
    'A pipeline left running in the background recreated the database from schema.sql while the schema was being changed underneath it, so three separate correct fixes appeared to do nothing and the live sqlite_master disagreed with the file on disk',
    'tools/db/diag-keys.mjs reads the stored DDL and the ON CONFLICT clauses and prints them side by side, which is how the mismatch was finally visible',
    'CREATE TABLE IF NOT EXISTS keeps the existing definition, so a key change in the file does nothing to a database that already exists'],

  ['Wiki files are written from Node, never from PowerShell',
    'A PowerShell Set-Content on wiki/README.md read the file with the console code page, so 48 characters came back as 48 different wrong characters: 24 em-dashes became "â€”", seven degree signs became "Â°", and a byte order mark appeared at position 0. The file stayed VALID UTF-8 with zero replacement characters, so a check for U+FFFD called it clean while it displayed as garbage',
    'tools/db/fix-mojibake.mjs maps each suspect character back to the Windows-1252 byte it stands for and decodes the run as UTF-8. Valid encoding is not correct content, and those are separate questions',
    'README.md repaired, 31 em-dashes and 7 degree signs restored, BOM removed. The repair declines to write unless it strictly reduces the damage'],

  ['Never use PowerShell Set-Content or Out-File on these files',
    'It re-encodes with the console code page, which on this machine is not UTF-8. Two separate rounds of damage came from it, the second one silently undoing the first',
    'Every file in wiki/ now round-trips as UTF-8 with no byte order mark. tools/db/fix-mojibake.mjs is idempotent and reports zero damage on all eleven files',
    'All file writes go through Node writeFile or the edit tool, both of which write UTF-8 unconditionally'],

  ['A checker must be able to fail, and must be tested doing so',
    'Four tools in this project passed while measuring nothing: the export checker wrote the file and then checked its own output, the misdecode detector matched 189 legitimate characters, the residuals view reported a fabricated 1,436 minute error, and the search compared different day sets while reporting an improvement',
    'Each was tested by breaking it deliberately and confirming the failure, then restoring. tools/db/gen-wiki.mjs --check was tested by editing one generated digit; the export checker was tested by stripping the tabs from a line',
    'Every verification in the pipeline now has a control that must fail, and the pipeline runs one of them at the end'],

  ['Research moved into SQLite at data/research.db',
    'Markdown held the narrative but the evidence was transient. Every verification run re-fetched 21,900 Kazakh records and 6 Wayback captures, and the archive returned 503 twice in one day, so a claim re-checkable yesterday was not reproducible today',
    'tools/db/all.mjs rebuilds the whole database from nothing. 3,799 day-records = 22,794 field comparisons across KZ, RU, KG and UZ',
    'The database is the system of record and the wiki is generated from it'],

  ['The wiki numbers are generated, and a check fails if they drift',
    'A number written by hand in prose is a number that goes stale, and this project has already produced wrong figures three ways: a circular classification test put the Russian threshold at -16 degrees, a linear subtraction across midnight inflated a four-minute error to 2,875 minutes, and a generated table reported 6 comparisons for 3,650 records',
    'tools/db/gen-wiki.mjs --check exits 1 after a one-character edit to a generated figure, which was tested by making exactly that edit',
    '33 measured figures regenerate from the database'],

  ['The residuals view takes the circular difference',
    'A linear subtraction calls a four-minute disagreement that straddles midnight 1,436 minutes, which hid a real Isha error inside a fabricated day-long one',
    'RU Isha max fell from 2,875.75 min to 8.33 min once the view mapped differences into (-720, 720]',
    'residuals now takes the short way round, and agrees with verify.mjs to two decimals'],

  ['SQLite has no CREATE OR REPLACE VIEW, so the schema drops and recreates',
    'CREATE VIEW IF NOT EXISTS silently keeps a stale definition. The circular formula was corrected on disk and two runs later the stored view was still the original CASE version, still reporting -2,875 minutes',
    'tools/db/check-view.mjs compares the stored SQL against the file and now reports they agree',
    'Every schema edit to a view takes effect on the next run'],

  ['Sources are one row per observation, not per URL',
    'A blocked verdict stored without its timeout is not a fact, and a source that failed once and succeeded later needs both records. The first schema made url UNIQUE at the column level, so a re-check on a new date could not be written at all',
    'The second insert into sources failed with UNIQUE constraint failed: sources.url',
    '22 source observations across 9 URLs'],

  ['Timezone defects are reported, never repaired',
    'An earlier build "corrected" 6,747 Uzbekistan zones and blanked them. 6,625 were Asia/Samarkand, a real zone at the same UTC+5 offset, so the fix destroyed good data and hid the 40 real defects',
    'places_tz_mismatch lists Bishkek 38, Urumqi 1, Kyiv 1. The earlier wiki said 122, which counted zone NAMES rather than resolved OFFSETS',
    'The zone is kept as the source gave it; 40 places genuinely resolve to the wrong offset'],

  ['The high-latitude fitter has a fast path, and it is verified against the engine',
    'The search is 516,304 candidates over 1,787 days, which is a billion engine calls if done naively. The fraction enters as a linear term, so one pass with debug:true captures everything a candidate needs',
    'checkFastPath compared the arithmetic to real engine calls and caught four errors: the inverted threshold comparison, swapped precompute passes, a day set built with Math.min when the rule engages on an altitude ABOVE the threshold, and Fajr and Isha having opposite slope signs',
    'Worst disagreement 0.0000 min over 540 comparisons, and the fit runs in 9 minutes instead of hours'],

  ['The high-latitude objective is the residual over the whole fixed day set',
    'Optimising only the rule-governed days rewards a candidate for demoting the days it handles badly. A threshold of -14.5 "beat" the registry on 194 rule-days while leaving 1,593 days to a branch averaging 8.13 min',
    'Like for like on the same 3,574 comparisons, the exhaustive search is 0.00 min better than the registry values, so nothing is adopted',
    'Both methods are now scored rather than asserted: KZ 1.36 min over 3,574 comparisons, RU 1.48 min over 294'],

  ['A day-record and a day-comparison are different counts and are labelled as such',
    'The wiki said 21,900 day-records for Kazakhstan. That is 3,650 records across 6 fields, so calling the comparisons records overstated the sample sixfold',
    'The generated table carries both columns and asserts comparisons = records x 6, which is what caught the 6-for-3,650 bug in the generator itself',
    'Every table states which count it reports'],

  ['Day-records are persisted so verification needs no network',
    'The Kazakh API and web.archive.org are re-fetched on every run today, and the archive is rate-limited, so no claim could be re-checked without paying for the fetch again',
    'tools/db/verify.mjs re-scores 3,799 records offline and produced the same figures as the network harness',
    'Verification is reproducible offline'],

  ['decisions.tsv became an export of the decisions table',
    'A PowerShell Set-Content collapsed the file tabs and left 110 of 136 rows as a single column. The rows survived in the database, which is exactly the argument for the database being the source',
    'tools/db/export-decisions.mjs writes the file and reads it back, and every line parses to 4 columns',
    'The table is the record and the TSV is a lossy-free export of it'],
]

const db = open()
const existing = new Set(db.prepare('SELECT claim FROM decisions').all().map((r) => r.claim))
let added = 0
let skipped = 0

tx(db, () => {
  const stmt = db.prepare('INSERT INTO decisions (decided_at, claim, why, evidence, outcome, retracted) VALUES (?,?,?,?,?,0)')
  for (const [claim, why, evidence, outcome] of DECISIONS) {
    // Idempotent on the claim text, so a re-run does not duplicate a row and
    // the build stays re-runnable.
    if (existing.has(claim)) { skipped++; continue }
    stmt.run(TODAY, claim, why, evidence, outcome)
    added++
  }
})

const total = db.prepare('SELECT COUNT(*) n FROM decisions').get().n
console.log(`decisions: ${added} added, ${skipped} already present, ${total} total`)
db.close()
