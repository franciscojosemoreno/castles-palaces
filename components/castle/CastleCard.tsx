import Image from 'next/image';
import Link from 'next/link';
import { Castle } from '@/types';
import Badge from '@/components/ui/Badge';
import { inlineText } from '@/components/ui/InlineText';
import { getCurrencySymbol, formatHotelPrice, ROOM_LOCATION_BADGE } from '@/lib/hotels';

interface CastleCardProps {
  castle: Castle;
  variant?: 'default' | 'compact' | 'hotel';
  /** Distance from the castle being viewed, shown on the compact card ("Nearby Castles") and the hotel card ("Stay in a castle nearby"). */
  distanceKm?: number;
}

export default function CastleCard({ castle, variant = 'default', distanceKm }: CastleCardProps) {
  const href = `/castles/${castle.country}/${castle.id}`;
  const featuredTour = castle.gyg_featured_tours?.[0];
  // The only price a card shows is the active GetYourGuide tour's, in EUR; a castle's own admission is never shown here.
  const displayPrice = featuredTour?.price_from ?? null;
  const hotelNightly = (displayPrice == null && castle.hotel?.is_hotel)
    ? castle.hotel.price_from_night
    : null;

  // 'hotel' variant: always price by the room, and flag whether the castle also has a separate visit product (Estado B).
  const isHotelVariant = variant === 'hotel' && Boolean(castle.hotel?.is_hotel);
  const hasVisitProduct = Boolean(castle.gyg_featured_tours?.length) || Boolean(castle.gyg_search_query);

  if (variant === 'compact') {
    return (
      <Link href={href} prefetch={false} className="group flex gap-3 items-center hover:bg-stone-50 rounded-lg p-2 -mx-2 transition-colors">
        <div className="relative w-16 h-16 flex-shrink-0 rounded-md overflow-hidden">
          <Image
            src={castle.hero_image.url}
            alt={castle.hero_image.alt}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="64px"
          />
        </div>
        <div>
          <p className="font-serif font-semibold text-[#1a1a1a] text-sm leading-tight group-hover:text-[#1761a0]">
            {castle.name}
          </p>
          <p className="text-xs text-stone-500 capitalize mt-0.5">
            {castle.country.replace('-', ' ')} · {castle.type}
            {distanceKm != null && <span className="normal-case"> · {Math.max(1, Math.round(distanceKm))} km</span>}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} prefetch={false} className="group block bg-white rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow border border-stone-100">
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={castle.hero_image.url}
          alt={castle.hero_image.alt}
          fill
          className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        {(castle.unesco || isHotelVariant) && (
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {castle.unesco && <Badge label="UNESCO" variant="unesco" />}
            {isHotelVariant && castle.hotel?.room_location && (
              <Badge label={ROOM_LOCATION_BADGE[castle.hotel.room_location]} variant="hotel" />
            )}
            {isHotelVariant && hasVisitProduct && <Badge label="Visit & Stay" variant="hotel" />}
          </div>
        )}
      </div>

      <div className="p-4">
        <p className="text-xs text-stone-400 uppercase tracking-wider mb-1 capitalize">
          {castle.country.replace('-', ' ')}
          {castle.region ? ` · ${castle.region}` : ''}
        </p>
        <h3 className="font-serif font-bold text-[#1a1a1a] text-lg leading-snug mb-1 group-hover:text-[#1761a0]">
          {castle.name}
        </h3>
        <p className="text-sm text-stone-500 leading-relaxed line-clamp-2">{inlineText(castle.tagline)}</p>

        {isHotelVariant && distanceKm != null && (
          <p className="text-xs text-stone-500 mt-2">{Math.max(1, Math.round(distanceKm))} km away</p>
        )}

        {isHotelVariant && castle.hotel?.star_category && (
          <div
            className="text-[#c9a84c] text-sm mt-2 tracking-wide"
            aria-label={`${castle.hotel.star_category}-star hotel`}
          >
            {'★'.repeat(castle.hotel.star_category)}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm text-stone-600">
            {isHotelVariant ? (
              <span>{formatHotelPrice(castle.hotel!)}</span>
            ) : featuredTour?.multi_site_pass ? (
              <span>{featuredTour.pass_label ?? 'Pass'} available</span>
            ) : displayPrice === 0 ? (
              <span className="text-green-700 font-medium">Free entry</span>
            ) : displayPrice != null ? (
              <span>From €{displayPrice}{featuredTour?.price_from != null && featuredTour.pricing_unit === 'group' ? ' / group' : ''}</span>
            ) : hotelNightly != null ? (
              <span>From {getCurrencySymbol(castle.hotel!.currency)}{hotelNightly}/night</span>
            ) : null}
          </span>
          <span className="text-sm font-medium text-[#c9a84c] group-hover:underline">
            Explore →
          </span>
        </div>
      </div>
    </Link>
  );
}
