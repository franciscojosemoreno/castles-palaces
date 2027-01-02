// Which castles the "Nearby Castles" block of every castle page shows. One calculation for the whole site,
// because the last step (orphans) needs to know what every other page links to.
//
// Rule (decided 2027-01-01). For each published castle, leaving out the hotels its own page already shows in
// "Stay in a castle nearby" and the castles behind a closed border (CLOSED_BORDERS):
//   1. Nothing within MAX_NEARBY_DISTANCE_KM: the NEARBY_FALLBACK_COUNT nearest castles, or none when even the
//      nearest is farther than NEARBY_HIDE_BEYOND_KM. The manual list is ignored here.
//   2. Otherwise: the manual `nearby_castles` list (up to NEARBY_TARGET, closest first), plus the nearest castle
//      if the list leaves it out (even if that makes 5), filled up to NEARBY_TARGET with the next closest.
//   3. Once that is done for every castle, a castle that no other page links to (an orphan) is added to the block
//      of its closest neighbour that still has room (NEARBY_MAX at most).
// Every list ends up sorted by distance.
//
// Plain CommonJS (like lib/country-hub.js) so lib/castles.ts, the tests and scripts/check-nearby.mjs share it.
//
//   const { buildNearbyMap, findOrphans, ... } = require('./nearby');

/** @typedef {import('../types').Castle} Castle */
/** @typedef {{ castle: Castle, distanceKm: number }} NearbyCastle */

/** Nothing farther than this is shown as "Nearby" (scripts/check-nearby.mjs enforces it on the manual lists). */
const MAX_NEARBY_DISTANCE_KM = 150;
/** A castle with nothing within MAX_NEARBY_DISTANCE_KM shows this many nearest castles anyway... */
const NEARBY_FALLBACK_COUNT = 2;
/** ...unless even the nearest one is farther than this: then there is no Nearby block at all. */
const NEARBY_HIDE_BEYOND_KM = 500;
/** A block is filled up to this many castles... */
const NEARBY_TARGET = 4;
/** ...and never has more than this, orphans included. */
const NEARBY_MAX = 6;
/** The "Stay in a castle nearby" block: castle hotels within this straight-line distance, and how many. */
const NEARBY_HOTEL_RADIUS_KM = 30;
const NEARBY_HOTEL_LIMIT = 3;
/** "More castles in <country>" shows at most this many. */
const MORE_IN_COUNTRY_LIMIT = 4;

// Pairs of countries (folder names) whose land border is closed: a castle just across it is close on the map but
// not reachable, e.g. Amberd Fortress and Ishak Pasha Palace, 97 km apart in a straight line.
const CLOSED_BORDERS = [['armenia', 'turkey']];

// Great-circle distance in km. "Nearby" is ranked and capped by this real distance (1° of longitude
// is ~111 km at the equator but ~70 km at Portugal's latitude, so degree distance is not usable).
/** @param {number} lat1 @param {number} lng1 @param {number} lat2 @param {number} lng2 @returns {number} */
function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** @param {Castle} a @param {Castle} b @returns {number} */
const distanceBetween = (a, b) => haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);

/** Closest first; same distance, by id. @param {NearbyCastle} a @param {NearbyCastle} b */
const byDistance = (a, b) => a.distanceKm - b.distanceKm || (a.castle.id < b.castle.id ? -1 : 1);

/** @param {Castle} a @param {Castle} b @returns {boolean} */
function isBorderClosed(a, b) {
  return CLOSED_BORDERS.some(([x, y]) => (a.country === x && b.country === y) || (a.country === y && b.country === x));
}

/** A castle with a visit product (a GetYourGuide tour or search): hotel-only pages have neither. @param {Castle} castle */
function hasVisitProduct(castle) {
  return Boolean(castle.gyg_featured_tours?.length) || Boolean(castle.gyg_search_query);
}

/**
 * The hotels of the "Stay in a castle nearby" block (see getNearbyHotels in lib/castles.ts).
 * @param {Castle} castle
 * @param {Castle[]} published
 * @returns {NearbyCastle[]}
 */
function findNearbyHotels(castle, published) {
  if (!hasVisitProduct(castle)) return [];
  return published
    .filter((c) => c.id !== castle.id && c.hotel?.is_hotel === true && !c.hotel.booking_paused)
    .map((c) => ({ castle: c, distanceKm: distanceBetween(castle, c) }))
    .filter((item) => item.distanceKm <= NEARBY_HOTEL_RADIUS_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, NEARBY_HOTEL_LIMIT);
}

/**
 * Steps 1 and 2 of the rule, for one castle.
 * @param {Castle} castle
 * @param {Castle[]} published
 * @param {ReadonlySet<string>} hotelIds  hotels already shown on the page
 * @returns {NearbyCastle[]}
 */
function pickNearby(castle, published, hotelIds) {
  const ranked = published
    .filter((c) => c.id !== castle.id && !hotelIds.has(c.id) && !isBorderClosed(castle, c))
    .map((c) => ({ castle: c, distanceKm: distanceBetween(castle, c) }))
    .sort(byDistance);
  if (!ranked.length || ranked[0].distanceKm > NEARBY_HIDE_BEYOND_KM) return [];
  if (ranked[0].distanceKm > MAX_NEARBY_DISTANCE_KM) return ranked.slice(0, NEARBY_FALLBACK_COUNT);

  const manual = new Set(castle.nearby_castles ?? []);
  const picked = new Set(ranked.filter((item) => manual.has(item.castle.id)).slice(0, NEARBY_TARGET));
  picked.add(ranked[0]);
  for (const item of ranked) {
    if (picked.size >= NEARBY_TARGET || item.distanceKm > MAX_NEARBY_DISTANCE_KM) break;
    picked.add(item);
  }
  return [...picked].sort(byDistance);
}

/** @param {Castle[]} published @returns {Map<string, Set<string>>} castle id -> ids of the hotels on its page */
function hotelIdsByCastle(published) {
  return new Map(published.map((c) => [c.id, new Set(findNearbyHotels(c, published).map((h) => h.castle.id))]));
}

/**
 * The "More castles in <country>" block: the hand-written `more_castles_in_country` ids without the castles already
 * in "Nearby Castles" on the same page (a remote castle's 2 nearest can also be in its list), up to
 * MORE_IN_COUNTRY_LIMIT. Empty when none is left: the page then shows no block.
 * @param {Castle} castle
 * @param {string[]} nearbyIds  the page's "Nearby Castles"
 * @returns {string[]}
 */
function pickMoreInCountry(castle, nearbyIds) {
  return (castle.more_castles_in_country ?? []).filter((id) => !nearbyIds.includes(id)).slice(0, MORE_IN_COUNTRY_LIMIT);
}

/**
 * Published castles that no other castle page links to, sorted by id. What counts as a link: "Nearby Castles",
 * "Stay in a castle nearby", "More castles in <country>" and any /castles/<country>/<id> in another ficha's text.
 * @param {Castle[]} published
 * @param {Map<string, string[]>} nearbyIds
 * @param {Map<string, Set<string>>} [hotelIds]
 * @returns {Castle[]}
 */
function findOrphans(published, nearbyIds, hotelIds = hotelIdsByCastle(published)) {
  /** @type {Set<string>} */
  const linked = new Set();
  const idByPath = new Map(published.map((c) => [`${c.country}/${c.id}`, c.id]));
  for (const c of published) {
    const targets = [
      ...(nearbyIds.get(c.id) ?? []),
      ...(hotelIds.get(c.id) ?? []),
      ...pickMoreInCountry(c, nearbyIds.get(c.id) ?? []),
      ...[...JSON.stringify(c).matchAll(/\/castles\/([a-z0-9-]+\/[a-z0-9-]+)/g)].map((m) => idByPath.get(m[1])),
    ];
    for (const id of targets) if (id && id !== c.id) linked.add(id);
  }
  return published.filter((c) => !linked.has(c.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * The whole site's "Nearby Castles" blocks: castle id -> ids to show, closest first.
 * @param {Castle[]} castles  all castles (drafts are ignored)
 * @returns {Map<string, string[]>}
 */
function buildNearbyMap(castles) {
  const published = castles.filter((c) => c.status === 'published');
  const hotelIds = hotelIdsByCastle(published);
  const blocks = new Map(published.map((c) => [c.id, pickNearby(c, published, hotelIds.get(c.id) ?? new Set())]));
  const toIds = () => new Map([...blocks].map(([id, items]) => [id, items.map((item) => item.castle.id)]));

  for (const orphan of findOrphans(published, toIds(), hotelIds)) {
    const host = published
      .filter((c) => c.id !== orphan.id && !isBorderClosed(orphan, c))
      .map((c) => ({ castle: c, distanceKm: distanceBetween(orphan, c) }))
      .filter(({ castle: c, distanceKm }) =>
        distanceKm <= MAX_NEARBY_DISTANCE_KM && (blocks.get(c.id) ?? []).length < NEARBY_MAX && !hotelIds.get(c.id)?.has(orphan.id))
      .sort(byDistance)[0];
    if (!host) continue; // too isolated: it needs a `more_castles_in_country` entry (scripts/check-nearby.mjs fails)
    const block = [...(blocks.get(host.castle.id) ?? []), { castle: orphan, distanceKm: host.distanceKm }];
    blocks.set(host.castle.id, block.sort(byDistance));
  }
  return toIds();
}

module.exports = {
  MAX_NEARBY_DISTANCE_KM, NEARBY_FALLBACK_COUNT, NEARBY_HIDE_BEYOND_KM, NEARBY_TARGET, NEARBY_MAX,
  NEARBY_HOTEL_RADIUS_KM, MORE_IN_COUNTRY_LIMIT, CLOSED_BORDERS,
  haversineDistanceKm, hasVisitProduct, findNearbyHotels, pickMoreInCountry, findOrphans, buildNearbyMap,
};
