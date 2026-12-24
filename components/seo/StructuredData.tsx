import { Castle } from '@/types';
import { priceRangeLabel } from '@/lib/entry-price';
import countryCodes from '@/lib/country-codes.json';
import { getCastleLastModified } from '@/lib/lastmod';
import { stripMarkdown } from '@/lib/inline-markdown';
import { AMENITY_LABELS, getCurrencySymbol } from '@/lib/hotels';
import { jsonLd } from '@/lib/seo';

interface StructuredDataProps {
  castle: Castle;
  url: string;
}

// ISO 3166-1 alpha-2 codes keyed by the country folder in data/castles/ (single source of truth,
// shared with scripts/check-country-codes.mjs, which fails the build when a folder is missing).
// England, Scotland, Wales and Northern Ireland are "GB"; Kosovo uses the user-assigned "XK".
const COUNTRY_CODES: Record<string, string> = countryCodes;

function getCountryCode(country: string): string {
  const code = COUNTRY_CODES[country];
  if (!code) throw new Error(`Missing ISO country code for: ${country}`);
  return code;
}

/** "From €237 per night" (or per person / whole property), from the hotel's own Booking.com rate; null without a price. */
function hotelPriceRange(hotel: NonNullable<Castle['hotel']>): string | null {
  if (hotel.price_from_night == null) return null;
  const amount = `${getCurrencySymbol(hotel.currency)}${hotel.price_from_night}`;
  if (hotel.price_unit === 'property') return `From ${amount} for the whole property`;
  if (hotel.price_unit === 'person') return `From ${amount} per person`;
  return `From ${amount} per night`;
}

function amenityName(key: string): string {
  const label = AMENITY_LABELS[key] ?? key.replace(/_/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function StructuredData({ castle, url }: StructuredDataProps) {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.castles-palaces.com';
  const fullUrl = `${baseUrl}${url}`;
  const absoluteImage = castle.hero_image.url.startsWith('http')
    ? castle.hero_image.url
    : `${baseUrl}${castle.hero_image.url}`;

  const lastModified = getCastleLastModified(castle.country, castle.id, castle.last_updated);

  const touristAttraction = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: castle.name,
    ...(castle.alternate_names?.length && { alternateName: castle.alternate_names }),
    description: stripMarkdown(castle.summary || castle.tagline),
    url: fullUrl,
    image: absoluteImage,
    geo: {
      '@type': 'GeoCoordinates',
      latitude: castle.lat,
      longitude: castle.lng,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: castle.address ?? '',
      addressCountry: getCountryCode(castle.country),
    },
    // Only the active GetYourGuide tour's price, in EUR (lib/entry-price.js); left out without one.
    ...(priceRangeLabel(castle) && { priceRange: priceRangeLabel(castle) }),
    ...(castle.opening_hours?.seasonal_note && {
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        // JSON-LD is plain text: the copy's Markdown (bold, links, list dashes) is stripped.
        description: stripMarkdown(castle.opening_hours.seasonal_note),
      },
    }),
    // Date of the last git commit that touched this ficha (lib/lastmod.ts), not the hand-entered
    // last_updated field, so it matches the sitemap <lastmod> and the visible "Last updated" line.
    ...(lastModified && { dateModified: lastModified }),
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl },
      { '@type': 'ListItem', position: 2, name: 'Castles', item: `${baseUrl}/castles` },
      {
        '@type': 'ListItem',
        position: 3,
        name: castle.country.charAt(0).toUpperCase() + castle.country.slice(1).replace(/-/g, ' '),
        item: `${baseUrl}/castles/${castle.country}`,
      },
      { '@type': 'ListItem', position: 4, name: castle.name, item: fullUrl },
    ],
  };

  const schemas: object[] = [touristAttraction, breadcrumb];

  // Castle hotels also get a Hotel (LodgingBusiness) node. No aggregateRating: the site has no reviews of its own.
  const hotel = castle.hotel;
  if (hotel?.is_hotel) {
    const priceRange = hotelPriceRange(hotel);
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Hotel',
      '@id': `${fullUrl}#hotel`,
      name: hotel.hotel_name || castle.name,
      url: fullUrl,
      image: absoluteImage,
      address: touristAttraction.address,
      geo: touristAttraction.geo,
      ...(priceRange && { priceRange }),
      ...(hotel.amenities?.length && {
        amenityFeature: hotel.amenities.map((a) => ({
          '@type': 'LocationFeatureSpecification',
          name: amenityName(a),
          value: true,
        })),
      }),
      ...(hotel.star_category && {
        starRating: { '@type': 'Rating', ratingValue: hotel.star_category },
      }),
    });
  }

  if (castle.faqs && castle.faqs.length > 0) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: castle.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: stripMarkdown(faq.answer) },
      })),
    });
  }

  return (
    <>
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
        />
      ))}
    </>
  );
}
