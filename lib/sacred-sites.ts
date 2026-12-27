import sacredSites from '@/data/sacred-sites-nearby.json';

export interface SacredSite {
  /** `<country>/<slug>` on sacred-landmarks.com. */
  path: string;
  name: string;
  /** Straight-line distance from the castle. */
  km: number;
}

export const SACRED_LANDMARKS_URL = 'https://www.sacred-landmarks.com';

/**
 * Places of worship near a castle, on our sister site Sacred Landmarks. They live in one file, not in the castle
 * JSON, so adding them does not change a page's "Last updated" date. Checked by scripts/check-sacred-sites.mjs.
 */
export function getSacredSitesNearby(country: string, id: string): SacredSite[] {
  return (sacredSites as Record<string, SacredSite[]>)[`${country}/${id}`] ?? [];
}
