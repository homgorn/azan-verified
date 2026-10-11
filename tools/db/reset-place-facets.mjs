// One-off: recreate place_facets keyed on geonameid rather than places.id.
//
// The first version had a foreign key to `places(id)` and could not be populated. The
// reason is structural, not a bad join: `places` holds 16,836 rows from the authority
// APIs' city lists, and every one of them has a NULL `geoname_id` because those APIs do
// not return one. The published registry is built from the GeoNames dump, which is where
// geonameid comes from. Two sets, no shared key.
//
// Coordinate matching was tried as a bridge and matched 178 of 1,642 — the authority
// lists give a city-centre point, GeoNames gives the settlement's own, and they disagree
// by more than any honest tolerance. A facet attached to the wrong settlement is worse
// than no facet, so the key is the registry's own id and there is no foreign key.
//
// Run: node tools/db/reset-place-facets.mjs

import { open } from './index.mjs'

const db = open()

db.exec('delete from place_facets')
db.exec('drop table if exists place_facets')
db.exec(`create table place_facets (
  place_id     INTEGER NOT NULL,
  attribute    TEXT NOT NULL REFERENCES facet_attributes(slug),
  value        TEXT NOT NULL,
  numeric_value REAL,
  primary key (place_id, attribute)
)`)

console.log('place_facets recreated, keyed on geonameid, no foreign key to places')
db.close()
