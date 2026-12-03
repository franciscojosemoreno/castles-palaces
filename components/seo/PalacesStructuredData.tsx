import type { Castle } from '@/types';
import { palaceUrl } from '@/lib/palaces';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.castles-palaces.com';

/** Structured data for /palaces: the breadcrumb and an ItemList of every palace (name and absolute URL). No FAQPage. */
export default function PalacesStructuredData({ palaces }: { palaces: Castle[] }) {
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
      { '@type': 'ListItem', position: 2, name: 'Palaces', item: `${BASE_URL}/palaces` },
    ],
  };

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Palaces in Europe',
    numberOfItems: palaces.length,
    itemListElement: palaces.map((castle, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: castle.name,
      url: palaceUrl(castle),
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
    </>
  );
}
