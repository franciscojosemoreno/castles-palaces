import type { Castle, MediaItem } from '@/types';
import { getFeaturedCastles, getCastlesByCountry } from '@/lib/castles';
import { getImageSize } from '@/lib/image-size';

export interface OgImage {
  url: string;
  alt?: string;
  width?: number;
  height?: number;
}

/** og:image entry with the file's real pixel size (read from public/ at build time; left out if unknown). */
export function ogImage(url: string, alt?: string): OgImage {
  const size = getImageSize(url);
  return { url, ...(alt ? { alt } : {}), ...(size ?? {}) };
}

/**
 * Server-only og:image pickers for index pages (they read data/castles through lib/castles).
 * Fichas keep their own og_image; indexes use the image of their first featured castle.
 */
export function castleOgImage(castle?: Castle | null): OgImage | null {
  if (!castle) return null;
  return ogImage(castle.og_image ?? castle.hero_image.url, castle.hero_image.alt || castle.name);
}

export function mediaOgImage(media?: Pick<MediaItem, 'url' | 'alt'> | null): OgImage | null {
  return media?.url ? ogImage(media.url, media.alt) : null;
}

/** First featured castle of the whole site (the home's first featured card). */
export function siteOgImage(): OgImage | null {
  return castleOgImage(getFeaturedCastles(1)[0]);
}

/** First featured castle of a country (falls back to the country's first castle), or null if the country has none. */
export function countryOgImage(country: string, pool?: Castle[]): OgImage | null {
  const castles = pool ?? getCastlesByCountry(country);
  return castleOgImage(castles.find((c) => c.featured) ?? castles[0]);
}
