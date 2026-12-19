import fs from 'fs';
import path from 'path';
import type { Castle, MediaItem } from '@/types';
import { getPublishedCastles } from '@/lib/castles';
import { getCountryBySlug } from '@/lib/countries';

/**
 * Server-only helpers for the /castle-hotels section (build-time fs reads via
 * lib/castles + lib/countries). Kept out of lib/hotels.ts because that module
 * is also imported by the client-side CastleMap component — pulling fs in
 * there breaks the client bundle.
 */

/** Every published castle with a bookable hotel component — hotel-only (Estado C) and visit+hotel (Estado B) alike. */
export function getHotelCastles(): Castle[] {
  return getPublishedCastles().filter((c) => Boolean(c.hotel?.is_hotel));
}

export function getHotelCastlesByCountry(country: string): Castle[] {
  return getHotelCastles().filter((c) => c.country === country);
}

export interface HotelCountrySummary {
  slug: string;
  name: string;
  count: number;
  heroImage: MediaItem;
}

/** Countries with at least one castle hotel, each with its live count and a representative image — computed at build time so new batches need no manual update. */
export function getHotelCountrySummaries(): HotelCountrySummary[] {
  const byCountry = new Map<string, Castle[]>();
  for (const castle of getHotelCastles()) {
    const arr = byCountry.get(castle.country) ?? [];
    arr.push(castle);
    byCountry.set(castle.country, arr);
  }

  const summaries: HotelCountrySummary[] = [];
  for (const [slug, castles] of byCountry.entries()) {
    const countryData = getCountryBySlug(slug);
    if (!countryData) continue; // e.g. a data directory with no matching countries.json entry
    summaries.push({
      slug,
      name: countryData.name,
      count: castles.length,
      heroImage: countryData.thumbnail_image ?? countryData.hero_image,
    });
  }
  return summaries.sort((a, b) => b.count - a.count);
}

export function getAllHotelCountrySlugs(): string[] {
  return getHotelCountrySummaries().map((s) => s.slug);
}

/**
 * The home page's "Castle Hotels" picks, chosen at build time: bookable now (booking_url, not paused), rooms
 * in the castle itself (room_location "castle"), a nightly price and its own photo (the file exists and no
 * other ficha uses it). Highest priority_score first (name breaks ties), at most one per country.
 * Youth hostels are left out: the name, tagline, description or hotel data says so in any language we cover.
 */
const YOUTH_HOSTEL_RE = /youth hostel|jugendherberge|auberge de jeunesse|ostello/i;

function isYouthHostel(c: Castle): boolean {
  return YOUTH_HOSTEL_RE.test(JSON.stringify([c.name, c.tagline, c.description, c.hotel]));
}

export function getHomeHotelPicks(limit = 6): Castle[] {
  const published = getPublishedCastles();
  const photoUses = new Map<string, number>();
  for (const c of published) photoUses.set(c.hero_image.url, (photoUses.get(c.hero_image.url) ?? 0) + 1);
  const hasOwnPhoto = (c: Castle) =>
    photoUses.get(c.hero_image.url) === 1 && fs.existsSync(path.join(process.cwd(), 'public', c.hero_image.url));

  const candidates = published
    .filter((c) => {
      const h = c.hotel;
      return Boolean(
        h?.is_hotel && h.booking_url && !h.booking_paused && h.room_location === 'castle'
          && h.price_from_night != null && (h.price_unit ?? 'night') === 'night' && hasOwnPhoto(c)
          && !isYouthHostel(c),
      );
    })
    .sort((a, b) => (b.priority_score ?? 0) - (a.priority_score ?? 0) || a.name.localeCompare(b.name));

  const picks: Castle[] = [];
  const countries = new Set<string>();
  for (const c of candidates) {
    if (countries.has(c.country)) continue;
    countries.add(c.country);
    picks.push(c);
    if (picks.length === limit) break;
  }
  return picks;
}
