#!/usr/bin/env node
// Fixture tests for lib/nearby.js. Run directly:  node lib/nearby.test.mjs
import { createRequire } from 'node:module';
const { buildNearbyMap, findOrphans, findNearbyHotels, pickMoreInCountry, haversineDistanceKm } = createRequire(import.meta.url)('./nearby.js');

let failures = 0;
const eq = (label, actual, expected) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) { console.error(`FAIL: ${label}\n  expected ${e}\n  got      ${a}`); failures++; } else console.log(`ok: ${label}`);
};

// Castles on the equator: `km` is the position along the line, so the distance between two of them is the difference.
const KM_PER_DEGREE = haversineDistanceKm(0, 0, 0, 1);
const castle = (id, km, o = {}) => ({ id, country: 'france', status: 'published', lat: 0, lng: km / KM_PER_DEGREE, ...o });
const block = (castles, id) => buildNearbyMap(castles).get(id);
// Fixture castles link to each other unless the test is about orphans: `hub`, far from everything, links to all of them.
const linked = (castles) => [...castles, castle('hub', 5000, { text: castles.map((c) => `/castles/${c.country}/${c.id}`).join(' ') })];

const line = [castle('a', 0), castle('b', 10), castle('c', 20), castle('d', 30), castle('e', 40), castle('f', 60), castle('g', 90)];
const withA = (o, rest = line.slice(1)) => linked([castle('a', 0, o), ...rest]);

// Manual list and filling
eq('no manual list: the 4 closest', block(withA({}), 'a'), ['b', 'c', 'd', 'e']);
eq('manual list kept, filled up to 4, closest first', block(withA({ nearby_castles: ['g', 'b'] }), 'a'), ['b', 'c', 'd', 'g']);
eq('full manual list with the nearest: left as it is', block(withA({ nearby_castles: ['g', 'f', 'e', 'b'] }), 'a'), ['b', 'e', 'f', 'g']);
eq('full manual list without the nearest: the nearest makes 5', block(withA({ nearby_castles: ['g', 'f', 'e', 'd'] }), 'a'), ['b', 'd', 'e', 'f', 'g']);
eq('manual list longer than 4: its 4 closest', block(withA({ nearby_castles: ['g', 'f', 'e', 'c', 'b'] }), 'a'), ['b', 'c', 'e', 'f']);
eq('filling stops at 150 km', block(linked([castle('a', 0), castle('b', 149), castle('c', 151)]), 'a'), ['b']);
eq('same distance: by id', block(linked([castle('a', 0), castle('z', 10), castle('m', -10)]), 'a'), ['m', 'z']);
eq('drafts are never shown', block(linked([castle('a', 0), castle('b', 10, { status: 'draft' }), castle('c', 20)]), 'a'), ['c']);

// Remote castles
eq('nothing within 150 km: the 2 nearest, manual list ignored', block(linked([castle('a', 0, { nearby_castles: ['d'] }), castle('b', 200), castle('c', 300), castle('d', 400)]), 'a'), ['b', 'c']);
eq('nearest farther than 500 km: no block', block(linked([castle('a', 0), castle('b', 501)]), 'a'), []);

// "More castles in <country>" never repeats a castle of the Nearby block
const remote = [castle('a', 0, { more_castles_in_country: ['c', 'e'] }), castle('b', 200), castle('c', 300), castle('e', 450)];
eq('more in country: without the ones already in Nearby', pickMoreInCountry(remote[0], block(linked(remote), 'a')), ['e']);
eq('more in country: empty when all are in Nearby', pickMoreInCountry(castle('a', 0, { more_castles_in_country: ['b'] }), ['b', 'c']), []);
eq('more in country: list order kept, 4 at most', pickMoreInCountry(castle('a', 0, { more_castles_in_country: ['z', 'b', 'y', 'x', 'w', 'v'] }), ['b']), ['z', 'y', 'x', 'w']);
eq('more in country: no list, no block', pickMoreInCountry(castle('a', 0), ['b']), []);

// Closed border, both ways, also for a manual entry
const border = linked([
  castle('amberd', 0, { country: 'armenia', nearby_castles: ['ishak'] }),
  castle('ishak', 97, { country: 'turkey' }),
  castle('azeula', 110, { country: 'georgia' }),
]);
eq('closed border: left out from one side', block(border, 'amberd'), ['azeula']);
eq('closed border: left out from the other side', block(border, 'ishak'), ['azeula']);

// Hotels of "Stay in a castle nearby"
const hotel = { hotel: { is_hotel: true } };
const visit = { gyg_search_query: 'x' };
const withHotel = (o, h = hotel) => linked([castle('a', 0, o), castle('h', 5, h), ...line.slice(1)]);
eq('a hotel shown in the other block is left out and the block still fills up', block(withHotel({ ...visit, nearby_castles: ['h'] }), 'a'), ['b', 'c', 'd', 'e']);
eq('a hotel-only page has no hotel block, so the hotel stays', block(withHotel({}), 'a'), ['h', 'b', 'c', 'd']);
eq('a paused hotel is not in the hotel block, so it stays', block(withHotel(visit, { hotel: { is_hotel: true, booking_paused: true } }), 'a'), ['h', 'b', 'c', 'd']);
eq('findNearbyHotels: within 30 km, 3 at most, never itself', findNearbyHotels(castle('a', 0, { ...visit, ...hotel }), [castle('a', 0, hotel), castle('h1', 29, hotel), castle('h2', 31, hotel), castle('h3', 3, hotel), castle('h4', 4, hotel), castle('h5', 5, hotel)]).map((x) => x.castle.id), ['h3', 'h4', 'h5']);

// Orphans. `o` is 100 km from a tight cluster whose blocks are full without it.
const cluster = [castle('a', 0), castle('b', 1), castle('c', 2), castle('d', 3), castle('e', 4)];
const o = (x = {}) => castle('o', 104, x);
eq('orphan: added to its closest neighbour', block([...cluster, o()], 'e'), ['d', 'c', 'b', 'a', 'o']);
eq('orphan: nobody else changes', block([...cluster, o()], 'd'), ['c', 'e', 'b', 'a']);
eq('not an orphan when a text links to it', block([castle('a', 0, { how_to_visit: '[O](/castles/france/o)' }), ...cluster.slice(1), o()], 'e'), ['d', 'c', 'b', 'a']);
eq('not an orphan when a More castles list has it', block([castle('a', 0, { more_castles_in_country: ['o'] }), ...cluster.slice(1), o()], 'e'), ['d', 'c', 'b', 'a']);
eq('its own text does not count as a link', block([...cluster, o({ text: '/castles/france/o' })], 'e'), ['d', 'c', 'b', 'a', 'o']);
// `m` already has 5 (its manual list plus the nearest); `east` and `west` both have it as closest neighbour.
const north = (id, km, x = {}) => castle(id, 0, { lat: km / KM_PER_DEGREE, ...x });
const crowded = buildNearbyMap([
  castle('m', 0, { nearby_castles: ['n2', 'n3', 'n4', 'n5'] }), north('n1', 1), north('n2', 2), north('n3', 3), north('n4', 4), north('n5', 5),
  castle('east', 140), castle('west', -140),
]);
eq('orphans: a block takes them in up to 6', crowded.get('m'), ['n1', 'n2', 'n3', 'n4', 'n5', 'east']);
eq('orphans: when the closest neighbour is full, the next one takes over', crowded.get('n1'), ['m', 'n2', 'n3', 'n4', 'west']);
eq('orphan behind a closed border: not added there', block([...cluster.map((c) => ({ ...c, country: 'armenia' })), o({ country: 'turkey' })], 'e'), ['d', 'c', 'b', 'a']);
const isolated = [...cluster, castle('o', 300)];
eq('orphan with no neighbour within 150 km: still an orphan, so the check fails', findOrphans(isolated, buildNearbyMap(isolated)).map((c) => c.id), ['o']);

if (failures) { console.error(`\n${failures} test(s) failed`); process.exit(1); }
console.log('\nAll nearby tests passed.');
