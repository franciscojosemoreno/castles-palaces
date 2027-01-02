import fs from 'fs';
import path from 'path';
import { Castle, CountryStats } from '@/types';
import { buildNearbyMap, findNearbyHotels, haversineDistanceKm, hasVisitProduct, pickMoreInCountry, NEARBY_HOTEL_RADIUS_KM } from '@/lib/nearby';

export { haversineDistanceKm, hasVisitProduct, NEARBY_HOTEL_RADIUS_KM };

const CASTLES_DIR = path.join(process.cwd(), 'data/castles');

export function getAllCastles(): Castle[] {
  const castles: Castle[] = [];
  const countries = fs.readdirSync(CASTLES_DIR);

  for (const country of countries) {
    const countryPath = path.join(CASTLES_DIR, country);
    const stat = fs.statSync(countryPath);
    if (!stat.isDirectory()) continue;

    const files = fs.readdirSync(countryPath).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(countryPath, file), 'utf-8');
      const castle = JSON.parse(content) as Castle;
      castles.push(castle);
    }
  }

  return castles.sort((a, b) => {
    const avDiff = (b.annual_visitors ?? 0) - (a.annual_visitors ?? 0);
    if (avDiff !== 0) return avDiff;
    return a.name.localeCompare(b.name);
  });
}

export function getPublishedCastles(): Castle[] {
  return getAllCastles().filter((c) => c.status === 'published');
}

export function getCastlesByCountry(country: string): Castle[] {
  const countryPath = path.join(CASTLES_DIR, country);
  if (!fs.existsSync(countryPath)) return [];

  const files = fs.readdirSync(countryPath).filter((f) => f.endsWith('.json'));
  return files
    .map((f) => JSON.parse(fs.readFileSync(path.join(countryPath, f), 'utf-8')) as Castle)
    .filter((c) => c.status === 'published')
    .sort((a, b) => {
      const avDiff = (b.annual_visitors ?? 0) - (a.annual_visitors ?? 0);
      if (avDiff !== 0) return avDiff;
      return a.name.localeCompare(b.name);
    });
}

export function getCastleBySlug(country: string, slug: string): Castle | null {
  const filePath = path.join(CASTLES_DIR, country, `${slug}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Castle;
}

export function getFeaturedCastles(limit = 6): Castle[] {
  return getPublishedCastles()
    .filter((c) => c.featured)
    .slice(0, limit);
}

export function getCastlesByIds(ids: string[]): Castle[] {
  const all = getAllCastles();
  return ids
    .map((id) => all.find((c) => c.id === id))
    .filter((c): c is Castle => c !== undefined);
}

export interface NearbyCastle {
  castle: Castle;
  distanceKm: number;
}

interface NearbyIndex {
  /** castle id -> ids of its "Nearby Castles" block, closest first (lib/nearby.js) */
  ids: Map<string, string[]>;
  published: Map<string, Castle>;
}

let nearbyIndex: NearbyIndex | null = null;

/**
 * The Nearby blocks of the whole site, worked out together because a castle that nobody links to is added to a
 * neighbour's block. Built once per process in production; in development it is rebuilt on every request, so an
 * edit to the data shows on reload.
 */
function getNearbyIndex(): NearbyIndex {
  if (nearbyIndex) return nearbyIndex;
  const castles = getPublishedCastles();
  const index = {
    ids: buildNearbyMap(castles),
    published: new Map(castles.map((c) => [c.id, c] as [string, Castle])),
  };
  if (process.env.NODE_ENV === 'production') nearbyIndex = index;
  return index;
}

/**
 * The "Nearby Castles" block, closest first, with the distance. The manual `nearby_castles` list is kept, the
 * nearest castle is always there, and the block is filled up to 4 with the closest castles within 150 km; it can
 * reach 6 when it takes in castles that no other page links to. A castle with nothing within 150 km (an island or
 * a remote site) shows its 2 nearest; if even the nearest is farther than 500 km (Angra do Heroísmo, in the Azores)
 * the block is empty and the page lists castles of its own country under "More castles in <country>" instead.
 * Hotels already shown in "Stay in a castle nearby" are left out. Full rule: lib/nearby.js.
 */
export function getNearbyCastles(castle: Castle): NearbyCastle[] {
  const { ids, published } = getNearbyIndex();
  return (ids.get(castle.id) ?? []).flatMap((id) => {
    const c = published.get(id);
    return c ? [{ castle: c, distanceKm: haversineDistanceKm(castle.lat, castle.lng, c.lat, c.lng) }] : [];
  });
}

/**
 * The "Stay in a castle nearby" block of a visit page: up to 3 published castle hotels within
 * NEARBY_HOTEL_RADIUS_KM in a straight line, closest first, with their distance. The castle itself is never listed
 * (a castle that is both a visit and a hotel), and a hotel whose booking is paused is left out. Hotel-only pages
 * show no block: it is for the visit pages, which are the ones that receive the traffic of the well-known castles.
 */
export function getNearbyHotels(castle: Castle): NearbyCastle[] {
  if (!hasVisitProduct(castle)) return [];
  return findNearbyHotels(castle, getPublishedCastles());
}

/**
 * The "More castles in <country>" block: same-country castles listed by hand that are too far to be "nearby" (max 4).
 * A castle already shown in "Nearby Castles" on the same page is left out, so a page never repeats one (a remote
 * castle shows its 2 nearest, which can also be in this list). When none is left the page shows no block.
 */
export function getMoreCastlesInCountry(castle: Castle): Castle[] {
  return getCastlesByIds(pickMoreInCountry(castle, getNearbyIndex().ids.get(castle.id) ?? []));
}

export function getCountryStats(country: string): CountryStats {
  const castles = getCastlesByCountry(country);
  return {
    total: castles.length,
    featured: castles.filter((c) => c.featured).length,
    unesco: castles.filter((c) => c.unesco).length,
    topCastle: castles[0],
  };
}

let publishedCastleCountryById: Map<string, string> | null = null;

/**
 * Country folder of a published castle page, looked up by castle id (null when no published page
 * has that id). Tour itineraries use it to link a stop to the right /castles/<country>/<id> URL
 * instead of assuming the stop is in the tour's own country.
 */
export function getPublishedCastleCountryById(id: string): string | null {
  if (!publishedCastleCountryById) {
    publishedCastleCountryById = new Map(
      getPublishedCastles().map((c) => [c.id, c.country] as [string, string]),
    );
  }
  return publishedCastleCountryById.get(id) ?? null;
}

export function getAllCountrySlugs(): string[] {
  return fs
    .readdirSync(CASTLES_DIR)
    .filter((entry) => fs.statSync(path.join(CASTLES_DIR, entry)).isDirectory());
}

export function getAllCastleParams(): { country: string; castle: string }[] {
  const params: { country: string; castle: string }[] = [];
  const countries = getAllCountrySlugs();

  for (const country of countries) {
    const countryPath = path.join(CASTLES_DIR, country);
    const files = fs.readdirSync(countryPath).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      // Drafts get no static page (their URL already 301s in next.config.ts; the page would notFound()).
      const castle = JSON.parse(fs.readFileSync(path.join(countryPath, file), 'utf-8')) as Castle;
      if (castle.status !== 'published') continue;
      params.push({ country, castle: file.replace('.json', '') });
    }
  }

  return params;
}
