// The predicate vocabulary.
//
// A closed list, not free text, because every consumer of the triples — the site's own
// prose, a future RDF export, an answer engine — has to be able to ask "what does the
// graph say about this place" without knowing which spelling of "is located in" a given
// row used. Sixteen predicates is enough for this domain; adding one is a decision, and
// this file is where the decision is recorded.
//
// `object_kind` is what makes a query safe. "Show me the places in a given region" is a
// join on `object_id`; "show me the places with a population over N" reads `object_value`
// as a number. A predicate that declares the wrong kind fails at the query rather than
// silently returning nothing, which is the failure mode a nullable object column invites.

const PREDICATES = [
  {
    slug: 'publishes-timetable-for',
    label: 'publishes a timetable for',
    object_kind: 'entity',
    description:
      'The authority that publishes a timetable covering this country. Read: "Kazakhstan publishes-timetable-for the Spiritual Administration of Muslims of Kazakhstan" is backwards, so this points from the authority to the country.'
  },
  {
    slug: 'uses-method',
    label: 'uses calculation method',
    object_kind: 'entity',
    description: 'Which method a country or place computes its times with.'
  },
  {
    slug: 'method-parameters-published',
    label: 'has parameters published by the authority',
    object_kind: 'boolean',
    description:
      'False when the angles were solved against the authority output rather than taken from a stated convention. This is the single most important relation in the graph: it is what separates "official" from "matches what we observed".'
  },
  {
    slug: 'uses-madhhab',
    label: 'follows the madhhab',
    object_kind: 'string',
    description: 'hanafi, shafi, maliki, hanbali, jafari — determines the Asr shadow ratio.'
  },
  {
    slug: 'located-in',
    label: 'is located in',
    object_kind: 'entity',
    description: 'Containment: place in region, region in country.'
  },
  {
    slug: 'has-timezone',
    label: 'uses the timezone',
    object_kind: 'entity',
    description:
      'The IANA zone the place\'s civil time is expressed in. Not the offset: the offset is resolved per day, because Kazakhstan was UTC+6 until March 2024.'
  },
  {
    slug: 'utc-offset-january',
    label: 'has UTC offset in January',
    object_kind: 'number',
    description: 'Hours. Published as a fact about the place, not as the value used for a date.'
  },
  {
    slug: 'utc-offset-july',
    label: 'has UTC offset in July',
    object_kind: 'number',
    description: 'Hours.'
  },
  {
    slug: 'observes-daylight-saving',
    label: 'observes daylight saving',
    object_kind: 'boolean',
    description: 'Only true for Russia among the countries published here.'
  },
  {
    slug: 'population',
    label: 'has population',
    object_kind: 'number',
    description:
      'From GeoNames, and present on only 1.3 to 2.3% of populated places in these countries — which is why it is a publication threshold and never a filter.'
  },
  {
    slug: 'is-administrative-seat',
    label: 'is a seat of',
    object_kind: 'entity',
    description: 'The division this settlement administers.'
  },
  {
    slug: 'checked-against',
    label: 'was checked against',
    object_kind: 'entity',
    description:
      'The nearest place whose times were actually compared with a published timetable, when one is within 25 km. Null otherwise, and that null is what the city page prints.'
  },
  {
    slug: 'verified-nearby',
    label: 'sits within 25 km of a checked place',
    object_kind: 'boolean',
    description: 'Derived from the distance in checked-against. 268 of 1,642 places are true.'
  },
  {
    slug: 'accuracy-worst-field-mean',
    label: 'has a mean worst-field error of',
    object_kind: 'number',
    description:
      'Minutes. The worst of the six prayers on a given day, averaged over the days — never the mean of six, which hides the prayer that is wrong.'
  },
  {
    slug: 'accuracy-worst-case',
    label: 'has a worst single day of',
    object_kind: 'number',
    description: 'Minutes. The maximum over the records compared.'
  },
  {
    slug: 'publishes-intervals',
    label: 'publishes intervals rather than times',
    object_kind: 'boolean',
    description:
      'True for Tajikistan, where each prayer is printed as a begin-to-end range. It changes what "correct" means, so the site scores it against the window and not against its start.'
  }
]

export default PREDICATES
