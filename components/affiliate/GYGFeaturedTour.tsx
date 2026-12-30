import type { Castle } from '@/types';
import { getGYGSearchUrl } from '@/lib/gyg';
import { shouldShowStars, shouldShowTopRated } from '@/lib/rating-thresholds';

type FeaturedTour = NonNullable<Castle['gyg_featured_tours']>[number];

const typeLabels: Partial<Record<FeaturedTour['type'], string>> = {
  day_trip: 'Day trip',
  guided_tour: 'Guided tour',
  audio_tour: 'Audio tour',
  skip_the_line: 'Skip the line',
  multi_day: 'Multi-day',
  entry_ticket: 'Entry ticket',
  entrance_ticket: 'Entry ticket',
  boat_tour: 'Boat tour',
};

interface Props {
  tour: FeaturedTour;
  castleName: string;
  /** Card label; a second card says "Also featured". */
  heading?: string;
}

export function GYGFeaturedTours({ tours, castleName }: { tours: FeaturedTour[]; castleName: string }) {
  const first = <GYGFeaturedTour tour={tours[0]} castleName={castleName} />;
  // Later tours only get a card when they opt in (secondary_card); without one the output is just the first card.
  const secondary = tours.slice(1).filter((t) => t.secondary_card);
  if (secondary.length === 0) return first;
  return (
    <>
      {first}
      {secondary.map((tour) => (
        <GYGFeaturedTour key={tour.tour_id} tour={tour} castleName={castleName} heading="Also featured" />
      ))}
    </>
  );
}

export default function GYGFeaturedTour({ tour, castleName, heading = 'Featured Tour' }: Props) {
  const href = tour.booking_url_override ?? getGYGSearchUrl(castleName);
  const passDays = tour.duration.match(/(\d+)[\s-]days?/)?.[1];
  // pass_sites_count is the pass's total site count (matches the price line's "N sites").
  // The note below counts *other* attractions, so an exact count (e.g. "3") is shown as
  // N-1; an open-ended one (e.g. "25+") isn't a precise total, so it's left as-is.
  const passOtherSitesCount = tour.pass_sites_count && /^\d+$/.test(tour.pass_sites_count)
    ? String(Number(tour.pass_sites_count) - 1)
    : tour.pass_sites_count;

  return (
    <div className="bg-white border border-stone-200 rounded-lg p-5">
      <p className="text-[#c9a84c] font-medium text-xs uppercase tracking-wider mb-2">{heading}</p>
      <h3 className="font-serif font-bold text-[#1a1a1a] text-base leading-snug mb-3">
        {tour.title}
      </h3>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600 mb-3">
        {shouldShowStars(tour.rating, tour.reviews) && (
          <>
            <span>⭐ {tour.rating} ({tour.reviews.toLocaleString()})</span>
            {shouldShowTopRated(tour.rating, tour.reviews) && (
              <span className="bg-[#c9a84c] text-[#1a1a1a] text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded">
                Top Rated
              </span>
            )}
            <span className="text-stone-300">·</span>
          </>
        )}
        <span>{tour.duration}</span>
      </div>
      <div className={`flex items-center gap-2 ${tour.multi_site_pass ? 'mb-1' : 'mb-4'}`}>
        <span className="font-bold text-[#1a1a1a] text-sm">
          {tour.multi_site_pass
            ? `Pass from €${tour.price_from}${tour.pass_sites_count ? ` · ${tour.pass_sites_count} sites` : ''}${passDays ? ` · ${passDays} days` : ''}`
            : tour.price_from != null ? `From €${tour.price_from}${tour.pricing_unit === 'group' ? ' / group' : ''}` : 'Check availability'}
        </span>
        <span className="bg-stone-100 text-stone-600 text-xs font-medium px-2 py-0.5 rounded-full">
          {tour.multi_site_pass ? (tour.pass_badge_label ?? 'Multi-site pass') : typeLabels[tour.type]}
        </span>
      </div>
      {tour.multi_site_pass && (
        <p className="text-xs text-stone-500 mb-4">
          {passOtherSitesCount
            ? `Covers this site and ${passOtherSitesCount} other attractions. Worth it if you plan to visit several.`
            : 'Covers this site along with other attractions included in the pass. Worth it if you plan to visit several.'}
        </p>
      )}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="block w-full bg-[#1761a0] text-white text-sm font-semibold text-center py-2.5 rounded-md hover:bg-[#125489] transition-colors mb-2"
      >
        Book This Tour →
      </a>
      <p className="text-xs text-stone-400 text-center">Instant confirmation</p>
    </div>
  );
}
