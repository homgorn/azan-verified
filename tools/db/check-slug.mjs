// What is in admin1, and can a URL be built from it?
//
// The URL scheme was blocked on the brand decision because the slug was wrong
// first. "Tashkent" came out as "tashkent-1512569", and 1512569 is a GeoNames
// admin code, not a word. So the slug was built from a code where a name belongs.
//
// This shows what the fields actually hold, so the fix is written against the data
// rather than assumed, and it checks whether a readable slug is even derivable: a
// scheme that needs admin1 needs admin1 to be populated, and for Tashkent it may
// be empty because the city is its own region.

import { open } from './index.mjs'

const db = open()

for (const [country, like] of [['UZ', '%Tashkent%'], ['KZ', '%Almaty%'], ['TJ', '%Dushanbe%']]) {
  console.log(`  ${country}, names like ${like}:`)
  const rows = db.prepare(`
    SELECT name, ascii_name, admin1, admin1_code, admin2, feature_code, population
    FROM places WHERE country = ? AND name LIKE ? LIMIT 4
  `).all(country, like)
  for (const r of rows) {
    console.log(`    name ${JSON.stringify(r.name).padEnd(18)} admin1 ${JSON.stringify(r.admin1).padEnd(22)} admin1_code ${JSON.stringify(r.admin1_code).padEnd(8)} admin2 ${JSON.stringify(r.admin2)}  ${r.feature_code}  pop ${r.population}`)
  }
  console.log('')
}

console.log('  how much of each country has a populated admin1 at all:')
for (const c of ['KZ', 'UZ', 'TJ']) {
  const t = db.prepare("SELECT COUNT(*) n FROM places WHERE country = ?").get(c).n
  const withAdmin = db.prepare("SELECT COUNT(*) n FROM places WHERE country = ? AND admin1 IS NOT NULL AND admin1 <> ''").get(c).n
  console.log(`    ${c}  ${withAdmin} of ${t}  (${((withAdmin / t) * 100).toFixed(1)}%)`)
}

console.log('')
console.log('  and the distinct admin1 values, so a name-based slug has something to use:')
for (const r of db.prepare(`
  SELECT admin1, admin1_code, COUNT(*) n FROM places
  WHERE country = 'UZ' AND admin1 IS NOT NULL GROUP BY admin1 ORDER BY n DESC LIMIT 6
`).all()) {
  console.log(`    ${JSON.stringify(r.admin1).padEnd(24)} code ${String(r.admin1_code).padEnd(6)} ${r.n} places`)
}

db.close()
