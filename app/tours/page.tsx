import type { Metadata } from 'next';
import Link from 'next/link';
import { getAllTours, getAllTourCountrySlugs, getFeaturedTours } from '@/lib/tours';
import { indexOpenGraph } from '@/lib/seo';
import { mediaOgImage } from '@/lib/og-images';
import { getCountryBySlug } from '@/lib/countries';
import TourCard from '@/components/tours/TourCard';

// Countries shown as filter chips: every departure country that has a country record. The meta description
// and the intro quote this same number, so they cannot drift from the chips.
function getTourCountryList() {
  return getAllTourCountrySlugs()
    .map(slug => getCountryBySlug(slug))
    .filter(Boolean)
    .sort((a, b) => a!.name.localeCompare(b!.name));
}

export async function generateMetadata(): Promise<Metadata> {
  const tourCount = getAllTours().length;
  const countryCount = getTourCountryList().length;
  return {
    title: `Castle Tours & Day Trips in Europe: ${tourCount} Tours`,
    alternates: { canonical: '/tours' },
    openGraph: indexOpenGraph(mediaOgImage((getFeaturedTours(1)[0] ?? getAllTours()[0])?.hero_image)),
    description: `${tourCount} castle tours and day trips in ${countryCount} European countries: multi-castle excursions, guided visits and entry tickets, with prices in euros from GetYourGuide.`,
  };
}

export default function ToursPage() {
  const tours = getAllTours();
  const countries = getTourCountryList();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10">
        <p className="text-[#c9a84c] font-medium text-sm uppercase tracking-wider mb-1">Handpicked Experiences</p>
        <h1 className="font-serif text-4xl font-bold text-[#1761a0] mb-3">
          Castle Tours in Europe
        </h1>
        <p className="text-stone-600 text-lg max-w-2xl">
          {tours.length} castle tours and day trips from {countries.length} countries, most of them with several stops in one day. Each tour page lists the stops in order, what is included and the meeting point.
        </p>
      </div>

      {/* Country filter pills */}
      <div className="flex flex-wrap gap-2 mb-10">
        <span className="text-sm text-stone-500 self-center mr-1">Filter:</span>
        {countries.map((country) => country && (
          <Link
            key={country.slug}
            href={`/tours/${country.slug}`}
            prefetch={false}
            className="inline-flex items-center px-3 py-1.5 rounded-full text-sm border border-stone-200 bg-white hover:border-[#c9a84c] hover:text-[#c9a84c] transition-colors"
          >
            {country.name}
          </Link>
        ))}
      </div>

      {/* Tours grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {tours.map((tour) => (
          <TourCard key={tour.id} tour={tour} />
        ))}
      </div>

      {tours.length === 0 && (
        <div className="text-center py-20 text-stone-400">
          <p className="text-xl">Tours coming soon.</p>
        </div>
      )}
    </div>
  );
}
