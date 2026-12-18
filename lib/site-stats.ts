import { getPublishedCastles } from '@/lib/castles';

/** Live site figures computed at build time from data/castles (published fichas only). */
export function getSiteStats(): { castles: number; countries: number; hotels: number } {
  const published = getPublishedCastles();
  return {
    castles: published.length,
    countries: new Set(published.map((c) => c.country)).size,
    hotels: published.filter((c) => Boolean(c.hotel?.is_hotel)).length,
  };
}

export function formatCount(n: number): string {
  return n.toLocaleString('en-US');
}
