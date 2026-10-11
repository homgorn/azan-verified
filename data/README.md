# `data/` — source datasets, not code

**Nothing in this directory is in git.** It is roughly 400 MB of downloaded input, and every
byte of it is reproducible from a public URL. Committing it would push the repository over
GitHub's 100 MB per-file limit for no benefit: the build never reads these files directly, it
reads `site/data/`, which *is* committed and which `npm run data` generates from here.

The distinction that matters:

| | what it is | in git |
|---|---|---|
| `data/` | raw downloads — GeoNames dumps, place lists, the research SQLite database | **no** |
| `site/data/` | generated, derived, and consumed by the build | **yes** |

If `data/` is empty after a clone, `npm run data` will fail with a missing-file error that
names the file. That is intentional: a build that silently proceeds without its inputs would
produce a site with fewer places and no explanation.

## What goes here, and where it comes from

Everything below is from **GeoNames**, licensed CC BY 4.0. Attribution is required and is
carried in the site's footer and on the accuracy page.

| file | what it is | source |
|---|---|---|
| `geonames/alternateNamesV2.zip` | every alternate name for every place on earth, in every language. **195 MB.** The source for `altnames.json`, which is what would close the Arabic-name gap for KZ/KG/UZ/TJ | `https://download.geonames.org/export/dump/alternateNamesV2.zip` |
| `geonames/RU.txt`, `geonames/KZ.txt`, `geonames/UZ.txt` | per-country place dumps with coordinates, timezone, population, feature class | `https://download.geonames.org/export/dump/{CC}.zip` |
| `geonames/admin2Codes.txt` | second-level administrative divisions, used to derive the 131 regions | `https://download.geonames.org/export/dump/admin2Codes.txt` |
| `geonames-RU.txt`, `RU.zip`, `KZ.zip` | earlier copies kept alongside the `geonames/` ones. **Duplicates by size** — check which one the build reads before deleting either | same as above |
| `uz-places.json`, `kz-places.json` | per-country place lists prepared for this project, trimmed to the fields the build uses | derived |
| `research.db` | the research SQLite database: entity graph, triples, predicates, the notes table | written by `tools/db/` |

## Reproducing `data/`

The downloads are straightforward; the *derived* files are not, and the derivation is in the
tools rather than here:

```powershell
# 1. GeoNames. Only the countries the site publishes are needed; the full
#    alternateNamesV2 dump is 195 MB and is the expensive one.
mkdir data\geonames -Force
curl -o data\geonames\RU.zip https://download.geonames.org/export/dump/RU.zip
curl -o data\geonames\KZ.zip https://download.geonames.org/export/dump/KZ.zip
curl -o data\geonames\UZ.zip https://download.geonames.org/export/dump/UZ.zip
curl -o data\geonames\admin2Codes.txt https://download.geonames.org/export/dump/admin2Codes.txt
curl -o data\geonames\alternateNamesV2.zip https://download.geonames.org/export/dump/alternateNamesV2.zip

# 2. Unpack, then build. `npm run data` is the step that turns all of the above into
#    site/data/, and it is the step that fails loudly when an input is missing.
npm run data
```

## Why the alternate-names dump is worth the 195 MB

It is the only route to **Arabic** toponyms for Kazakhstan, Kyrgyzstan, Uzbekistan and
Tajikistan. GeoNames has no Arabic entries for those countries, so those pages fall back to
the Latin name and say so on the page with a `latin-fallback` marker — which is honest but is
not the same as having the name.

The filter matters more than the download: an `altname` tagged `Arab` can be a transliteration
of a Russian form, and silently preferring those would be worse than the fallback it replaces.
See `wiki/11-backlog.md` item B3.

## Provenance rule

A file in this directory is unverified input until `npm run data` has run and the verifier has
passed. Nothing here is checked into the repository on the grounds that it is "just data" —
the *derived* artefact is what is committed, and that is what gets verified.