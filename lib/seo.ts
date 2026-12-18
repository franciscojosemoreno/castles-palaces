import type { Metadata } from 'next';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.castles-palaces.com';
export const BRAND = 'Castles & Palaces';
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const INSTAGRAM_URL = 'https://www.instagram.com/castlespalaces/';

/** Site-wide Organization node (rendered once in the root layout; other schemas point to it by @id). */
export const ORGANIZATION_SCHEMA = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: BRAND,
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/images/logo.png` },
  sameAs: [INSTAGRAM_URL],
} as const;

/** JSON-LD script body, with `<` escaped so a value can never close the <script> tag (Next.js JSON-LD guide). */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Page title for metadata. The root layout appends "— Castles & Palaces" through its title template, so:
 * - a trailing "| Castles & Palaces" (or "— / - Castles & Palaces") written into the data is dropped, and the
 *   template adds the brand once;
 * - a title that already says "Castles & Palaces" (e.g. "All Castles & Palaces in Europe") is returned as
 *   absolute, so the template does not repeat it.
 */
export function pageTitle(title: string): Metadata['title'] {
  const clean = title.replace(/\s*[|—–-]\s*Castles & Palaces\s*$/, '').trim();
  return clean.includes(BRAND) ? { absolute: clean } : clean;
}

/**
 * openGraph block for an index page. A page's openGraph replaces the layout's as a whole (metadata merges
 * shallowly), so the site-wide fields are repeated here. og:title/description fall back to the page's own
 * title/description, and Next fills twitter (summary_large_image) from these images.
 */
export function indexOpenGraph(
  image?: { url: string; alt?: string; width?: number; height?: number } | null,
): NonNullable<Metadata['openGraph']> {
  return {
    siteName: BRAND,
    type: 'website',
    locale: 'en_US',
    images: image?.url ? [image] : [],
  };
}
