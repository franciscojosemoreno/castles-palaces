import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getCastleBySlug, getAllCastleParams, getNearbyCastles, getNearbyHotels, getMoreCastlesInCountry, NEARBY_HOTEL_RADIUS_KM } from '@/lib/castles';
import { getCountryBySlug } from '@/lib/countries';
import Breadcrumb from '@/components/ui/Breadcrumb';
import Badge from '@/components/ui/Badge';
import CastleQuickFacts from '@/components/castle/CastleQuickFacts';
import CastleFAQ from '@/components/castle/CastleFAQ';
import CastleMap from '@/components/castle/CastleMap';
import CastleCard from '@/components/castle/CastleCard';
import GYGWidget from '@/components/affiliate/GYGWidget';
import { GYGFeaturedTours } from '@/components/affiliate/GYGFeaturedTour';
import HotelBookingCard from '@/components/castle/HotelBookingCard';
import StructuredData from '@/components/seo/StructuredData';
import { getPrimaryCta, isHotelOnly, getCurrencySymbol, ROOM_LOCATION_STAY_CTA } from '@/lib/hotels';
import { renderEditorialHtml } from '@/lib/markdown';
import { inlineText } from '@/components/ui/InlineText';
import { hasInlineMarkdown } from '@/lib/inline-markdown';
import { resolveInternalLink } from '@/lib/internal-links';
import { getCastleSources } from '@/lib/sources';
import { getSacredSitesNearby, SACRED_LANDMARKS_URL } from '@/lib/sacred-sites';
import { getToursVisitingCastle } from '@/lib/tours';
import { formatMonthYear, getCastleLastModified } from '@/lib/lastmod';
import { fillYear, guideYear } from '@/lib/year';
import { ogImage } from '@/lib/og-images';

/** 1 -> "1st", 12 -> "12th", 21 -> "21st" — standard English ordinal suffix rules. */
function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

interface PageProps {
  params: Promise<{ country: string; castle: string }>;
}

export async function generateStaticParams() {
  return getAllCastleParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { country, castle: castleSlug } = await params;
  const castle = getCastleBySlug(country, castleSlug);
  if (!castle) return {};

  const year = guideYear();
  const title = fillYear(castle.meta_title) ?? `${castle.name}: Tickets, Tours & Visitor Guide ${year}`;
  const description = fillYear(castle.meta_description) ?? `Plan your visit to ${castle.name}. Book tickets, guided tours and get insider tips for visiting this incredible historic site.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      // Real file size (castle photos are mostly 1000×750), read at build time.
      images: castle.og_image ? [ogImage(castle.og_image, castle.hero_image.alt || castle.name)] : [],
      type: 'article',
    },
    alternates: {
      canonical: `/castles/${country}/${castleSlug}`,
    },
  };
}

export default async function CastlePage({ params }: PageProps) {
  const { country, castle: castleSlug } = await params;
  const castle = getCastleBySlug(country, castleSlug);

  if (!castle || castle.status !== 'published') notFound();

  // "Stay in a castle nearby" comes first; a hotel listed there is taken out of "Nearby Castles" on the same page so it
  // never shows twice (the hand-written nearby_castles lists in the data stay as they are). It is excluded before the
  // list is cut to 4, so "Nearby Castles" fills up with the next castles.
  const nearbyHotels = getNearbyHotels(castle);
  const nearbyHotelIds = new Set(nearbyHotels.map((h) => h.castle.id));
  const nearby = getNearbyCastles(castle, 4, nearbyHotelIds);
  const sacredSites = getSacredSitesNearby(castle.country, castle.id);
  const moreInCountry = getMoreCastlesInCountry(castle);
  const sources = getCastleSources(castle.id);
  const visitingTours = getToursVisitingCastle(castle.id);
  // Same date as the sitemap <lastmod> and the JSON-LD dateModified (last git commit that touched this ficha).
  const lastModified = getCastleLastModified(country, castleSlug, castle.last_updated);
  const countryLabel = country.charAt(0).toUpperCase() + country.slice(1).replace('-', ' ');
  const countryData = getCountryBySlug(country);
  const hotelOnly = isHotelOnly(castle);
  // getPrimaryCta() links to the hotel's Booking.com page whenever there is no featured tour, so
  // every CTA label must talk about the stay in that case. `hotelOnly` is narrower (no GetYourGuide
  // search either): a hotel with a GetYourGuide search but no featured tour, like Stahleck Castle,
  // got "See Tours" / "Free Entry" text on a button that opens Booking.com.
  const primaryIsStay = !castle.gyg_featured_tours?.[0] && Boolean(castle.hotel?.is_hotel);
  const stayUnit = castle.hotel?.price_unit === 'person' ? 'bed' : 'room';
  const hasGYGWidgetContent = Boolean(castle.gyg_search_query || castle.gyg_location_id);
  const primaryCta = getPrimaryCta(castle);
  const stayCtaHeadline = castle.hotel?.room_location ? ROOM_LOCATION_STAY_CTA[castle.hotel.room_location] : 'Stay overnight';
  // The ticket-line claim is only made for a tour typed `skip_the_line`, and it promises no guide
  // (many of those products are self-paced entry tickets). A plain `guided_tour` gets neutral
  // guided-tour copy with no skip-the-line claim, and every other tour type (or no featured tour
  // at all) falls back to generic ticket copy.
  const featuredTourType = castle.gyg_featured_tours?.[0]?.type;
  const isSkipTheLineTour = featuredTourType === 'skip_the_line';
  const isGuidedTour = featuredTourType === 'guided_tour';
  const visitCtaHeadline = isSkipTheLineTour
    ? 'Skip the ticket line'
    : isGuidedTour
    ? 'Book a guided tour'
    : 'Tickets & tours';
  const visitCtaSubline = isSkipTheLineTour
    ? 'Book ahead · Instant confirmation'
    : isGuidedTour
    ? 'Expert guides · Instant confirmation'
    : 'Book through GetYourGuide';

  return (
    <>
      <StructuredData castle={castle} url={`/castles/${country}/${castleSlug}`} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 lg:pb-6">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Castles', href: '/castles' },
            { label: countryLabel, href: `/castles/${country}` },
            { label: castle.name },
          ]}
        />

        <div className="mt-6 lg:grid lg:grid-cols-[1fr_340px] lg:gap-10">
          {/* ── Main content ─────────────────────────────────── */}
          <div className="min-w-0">
            {/* Title block */}
            {castle.unesco && (
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge label="UNESCO World Heritage" variant="unesco" />
              </div>
            )}

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1761a0] leading-tight mb-2">
              {castle.name}
            </h1>
            {castle.local_name && (
              <p className="text-stone-500 text-base mb-1 italic">{castle.local_name}</p>
            )}
            <p className="text-stone-500 text-sm mb-1">
              {countryLabel}
              {castle.region ? ` · ${castle.region}` : ''}
              {castle.nearest_city ? ` · Near ${castle.nearest_city}` : ''}
            </p>
            {castle.architectural_style && (
              <p className="text-stone-500 text-sm mb-3">
                {castle.built_label
                  ? `${castle.built_label} · `
                  : castle.year_built
                  ? `Built ${castle.year_built} · `
                  : castle.built_century
                  ? `${ordinal(castle.built_century)} century · `
                  : ''}
                {inlineText(castle.architectural_style, resolveInternalLink)}
              </p>
            )}
            {castle.summary && (
              <p className="text-stone-500 text-sm mb-3">
                {castle.summary}
              </p>
            )}
            <p className="text-stone-500 text-sm mb-5">
              This page is part of an independent travel guide and is not affiliated with, endorsed by, or operated by {castle.name}.
            </p>
            {lastModified && (
              <p className="text-stone-400 text-xs -mt-3 mb-5">
                Last updated <time dateTime={lastModified}>{formatMonthYear(lastModified)}</time>
              </p>
            )}

            {/* Hero image */}
            <div className="relative aspect-[16/12] rounded-xl overflow-hidden mb-6">
              <Image
                src={castle.hero_image.url}
                alt={castle.hero_image.alt}
                fill
                priority
                quality={90}
                className="object-cover object-top"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, calc(100vw - 380px)"
              />
              {castle.hero_image.credit && (
                <p className="absolute bottom-2 right-3 text-white/60 text-xs">
                  © {castle.hero_image.credit}
                </p>
              )}
            </div>

            {/* Quick facts + featured tour — mobile only */}
            <div className="lg:hidden mb-6 space-y-4">
              <CastleQuickFacts castle={castle} />
              {castle.gyg_featured_tours && castle.gyg_featured_tours.length > 0 && (
                <GYGFeaturedTours tours={castle.gyg_featured_tours} castleName={castle.name} />
              )}
              {castle.hotel?.is_hotel && <HotelBookingCard hotel={castle.hotel} />}
            </div>

            {/* Highlights */}
            <div className="bg-[#f5f0e8] rounded-lg p-5 mb-8 border border-stone-200">
              <h2 className="font-serif font-bold text-[#1761a0] text-lg mb-3">Highlights</h2>
              <ul className="space-y-2">
                {castle.highlights.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-stone-700">
                    <span className="text-[#c9a84c] font-bold mt-0.5 flex-shrink-0">✦</span>
                    {hasInlineMarkdown(item) ? <span>{inlineText(item, resolveInternalLink)}</span> : item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Inline CTA — after highlights, mobile only */}
            <div className="lg:hidden mb-8 flex items-center gap-3 bg-[#1761a0] rounded-lg px-4 py-4">
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold text-sm leading-tight">
                  {primaryCta.disabled ? 'Booking temporarily paused' : primaryIsStay ? stayCtaHeadline : visitCtaHeadline}
                </p>
                <p className="text-white/70 text-xs mt-0.5">
                  {primaryCta.disabled ? 'Check back soon, or contact the property directly' : primaryIsStay ? `Book a ${stayUnit} via Booking.com` : visitCtaSubline}
                </p>
              </div>
              {primaryCta.disabled ? (
                <span
                  className="flex-shrink-0 bg-stone-300 text-stone-500 font-bold text-xs px-4 py-2.5 rounded-lg whitespace-nowrap cursor-not-allowed"
                  aria-disabled="true"
                >
                  Unavailable
                </span>
              ) : (
                <a
                  href={primaryCta.href}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="flex-shrink-0 bg-[#c9a84c] text-[#1761a0] font-bold text-xs px-4 py-2.5 rounded-lg hover:bg-[#b8973b] transition-colors whitespace-nowrap"
                >
                  {primaryIsStay ? 'Book Your Stay →' : 'See Tours →'}
                </a>
              )}
            </div>

            {/* Description */}
            <div className="prose-editorial mb-8">
              {castle.description.split('\n\n').map((para, i) => (
                <p key={i}>{inlineText(para, resolveInternalLink)}</p>
              ))}
            </div>

            {/* History */}
            {castle.history && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">History</h2>
                <div className="prose-editorial">
                  {castle.history.split('\n\n').map((para, i) => (
                    <p key={i}>{inlineText(para, resolveInternalLink)}</p>
                  ))}
                </div>
                {/* Official or academic sources of the history (lib/sources.js), only when the page has any. */}
                {sources.length > 0 && (
                  <div className="mt-5 text-xs text-stone-500 leading-relaxed">
                    <p>
                      Sources:{' '}
                      {sources.map((s, i) => (
                        <Fragment key={s.name}>
                          {i > 0 && ' · '}
                          <a href={s.url} target="_blank" rel="noopener" className="underline decoration-stone-300 underline-offset-2 hover:text-[#1761a0]">
                            {s.name}
                          </a>
                        </Fragment>
                      ))}
                    </p>
                    <p className="mt-1">
                      <Link href="/methodology" prefetch={false} className="text-[#1761a0] hover:underline">
                        How we verify our information →
                      </Link>
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Tickets */}
            {castle.tickets_text && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">{castle.name} tickets</h2>
                <div className="prose-editorial">
                  {castle.tickets_text.split('\n\n').map((para, i) => (
                    <p key={i}
                      dangerouslySetInnerHTML={{ __html: renderEditorialHtml(para) }}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* How to visit */}
            {castle.how_to_visit && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">How to Visit</h2>
                <div className="prose-editorial">
                  {castle.how_to_visit.split('\n\n').map((para, i) => (
                    <p key={i}
                      dangerouslySetInnerHTML={{ __html: renderEditorialHtml(para) }}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* How to stay */}
            {castle.hotel?.how_to_stay && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">How to Stay</h2>
                <div className="prose-editorial">
                  {castle.hotel.how_to_stay.split('\n\n').map((para, i) => (
                    <p key={i}
                      dangerouslySetInnerHTML={{ __html: renderEditorialHtml(para) }}
                    />
                  ))}
                </div>
              </section>
            )}

            {countryData && (
              <p className="text-sm text-stone-500 mb-10">
                <Link href={`/castles/${country}`} prefetch={false} className="text-[#1761a0] hover:underline">
                  {`Explore more castles in ${countryData.name}`}
                </Link>
              </p>
            )}
            {countryData && castle.hotel?.is_hotel && (
              <p className="text-sm text-stone-500 mb-10">
                <Link href={`/castle-hotels/${country}`} prefetch={false} className="text-[#1761a0] hover:underline">
                  {`Explore more castle hotels in ${countryData.name}`}
                </Link>
              </p>
            )}

            {/* FAQ */}
            {castle.faqs && castle.faqs.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">
                  Frequently Asked Questions
                </h2>
                <CastleFAQ faqs={castle.faqs} />
              </section>
            )}

            {/* Map */}
            <section className="mb-10">
              <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">Location</h2>
              <CastleMap lat={castle.lat} lng={castle.lng} name={castle.name} />
              {castle.address && (
                <p className="mt-2 text-sm text-stone-500">{castle.address}</p>
              )}
            </section>

            {/* Tours whose itinerary stops here: internal links to /tours pages (no affiliate link) */}
            {visitingTours.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">Tours that visit {castle.name}</h2>
                <ul className="space-y-2">
                  {visitingTours.map((tour) => (
                    <li key={`${tour.country}/${tour.slug}`}>
                      <Link
                        href={`/tours/${tour.country}/${tour.slug}`}
                        prefetch={false}
                        className="text-[#1761a0] hover:underline font-medium"
                      >
                        {tour.name}
                      </Link>
                      <span className="text-sm text-stone-500"> · {tour.duration_label}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Castle hotels within NEARBY_HOTEL_RADIUS_KM of a visit page (never on hotel-only pages) */}
            {nearbyHotels.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">Stay in a castle nearby</h2>
                <p className="text-sm text-stone-600 mb-4">Castle hotels within {NEARBY_HOTEL_RADIUS_KM} km (straight-line distance).</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {nearbyHotels.map(({ castle: c, distanceKm }) => (
                    <CastleCard key={c.id} castle={c} variant="hotel" distanceKm={distanceKm} />
                  ))}
                </div>
              </section>
            )}

            {/* Nearby castles */}
            {nearby.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">Nearby Castles</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {nearby.map(({ castle: c, distanceKm }) => (
                    <CastleCard key={c.id} castle={c} variant="compact" distanceKm={distanceKm} />
                  ))}
                </div>
              </section>
            )}

            {/* Places of worship nearby, on our sister site: followed links, opened in a new tab to keep the booking page */}
            {sacredSites.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">Sacred sites nearby</h2>
                <p className="text-sm text-stone-600 mb-4">
                  Historic places of worship near {castle.name}, from our sister site Sacred Landmarks.
                </p>
                <ul className="space-y-2">
                  {sacredSites.map((site) => (
                    <li key={site.path}>
                      <a
                        href={`${SACRED_LANDMARKS_URL}/places/${site.path}`}
                        target="_blank"
                        rel="noopener"
                        className="text-[#1761a0] hover:underline font-medium"
                      >
                        {site.name}
                      </a>
                      <span className="text-sm text-stone-500">
                        {site.km < 1 ? ' · less than 1 km away' : ` · ${Math.max(1, Math.round(site.km))} km away`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Same-country castles too far to be nearby (listed by hand) */}
            {moreInCountry.length > 0 && (
              <section className="mb-10">
                <h2 className="font-serif font-bold text-[#1761a0] text-2xl mb-4">More castles in {countryLabel}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {moreInCountry.map((c) => (
                    <CastleCard key={c.id} castle={c} variant="compact" />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ── Sidebar (desktop only) ────────────────────────── */}
          <aside className="hidden lg:block space-y-6 self-start sticky top-24">
            <CastleQuickFacts castle={castle} />

            {castle.gyg_featured_tours && castle.gyg_featured_tours.length > 0 && (
              <GYGFeaturedTours tours={castle.gyg_featured_tours} castleName={castle.name} />
            )}

            {castle.hotel?.is_hotel && <HotelBookingCard hotel={castle.hotel} />}

            {hasGYGWidgetContent && (
              <GYGWidget
                locationId={castle.gyg_location_id}
                searchQuery={castle.gyg_search_query}
                numResults={castle.gyg_num_results ?? 4}
                widgetType={castle.gyg_widget_type}
                title="Tours & Tickets"
              />
            )}

            {/* Instagram CTA */}
            <div className="bg-[#1761a0] text-white rounded-lg p-5 text-center">
              <p className="font-serif text-lg font-bold mb-1">Follow for More</p>
              <p className="text-white/70 text-sm mb-3">Daily castle photography from across Europe</p>
              <a
                href="https://instagram.com/castlespalaces"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#c9a84c] text-[#1761a0] font-semibold text-sm px-4 py-2 rounded-md hover:bg-[#b8973b] transition-colors"
              >
                @castlespalaces →
              </a>
            </div>
          </aside>
        </div>

        {/* GYG Widget — mobile (after main content) */}
        {hasGYGWidgetContent && (
          <div className="lg:hidden mt-6">
            <GYGWidget
              locationId={castle.gyg_location_id}
              searchQuery={castle.gyg_search_query}
              numResults={castle.gyg_num_results ?? 4}
              widgetType={castle.gyg_widget_type}
              title="Tours & Tickets"
            />
          </div>
        )}
      </div>

      {/* ── Sticky mobile booking bar ── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-stone-200 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] px-4 py-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          {castle.gyg_featured_tours?.[0]?.multi_site_pass ? (
            <>
              <p className="text-xs text-stone-500 leading-none mb-0.5">{castle.gyg_featured_tours[0].pass_label ?? 'Pass'}</p>
              <p className="font-serif font-bold text-[#1761a0] text-xl leading-none">
                From €{castle.gyg_featured_tours[0].price_from}
                {castle.gyg_featured_tours[0].pass_sites_count && (
                  <span className="text-stone-400 font-normal text-xs ml-1">
                    ({castle.gyg_featured_tours[0].pass_sites_count} sites)
                  </span>
                )}
              </p>
            </>
          ) : castle.gyg_featured_tours?.[0]?.price_from != null ? (
            <>
              <p className="text-xs text-stone-500 leading-none mb-0.5">From</p>
              <p className="font-serif font-bold text-[#1761a0] text-xl leading-none">
                €{castle.gyg_featured_tours[0].price_from}
                <span className="text-stone-400 font-normal text-xs ml-1">
                  {castle.gyg_featured_tours[0].pricing_unit === 'group' ? '/ group' : '/ person'}
                </span>
              </p>
            </>
          ) : primaryIsStay ? (
            <>
              <p className="text-xs text-stone-500 leading-none mb-0.5">
                {castle.hotel!.price_unit === 'property' ? 'Whole property from' : castle.hotel!.price_unit === 'person' ? 'Beds from' : 'Rooms from'}
              </p>
              <p className="font-serif font-bold text-[#1761a0] text-xl leading-none">
                {castle.hotel!.price_from_night != null ? (
                  <>
                    {getCurrencySymbol(castle.hotel!.currency)}{castle.hotel!.price_from_night}
                    <span className="text-stone-400 font-normal text-xs ml-1">
                      / {castle.hotel!.price_unit === 'person' ? 'person' : 'night'}
                    </span>
                  </>
                ) : 'Check rates'}
              </p>
            </>
          ) : (
            <p className="font-serif font-bold text-[#1761a0] text-base leading-none">Plan Your Visit</p>
          )}
        </div>
        {primaryCta.disabled ? (
          <span
            className="flex-shrink-0 bg-stone-300 text-stone-500 font-bold text-sm px-5 py-3 rounded-lg whitespace-nowrap cursor-not-allowed"
            aria-disabled="true"
          >
            Unavailable
          </span>
        ) : (
          <a
            href={primaryCta.href}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="flex-shrink-0 bg-[#c9a84c] text-[#1761a0] font-bold text-sm px-5 py-3 rounded-lg hover:bg-[#b8973b] transition-colors whitespace-nowrap"
          >
            {primaryIsStay ? 'Book Your Stay →' : castle.gyg_featured_tours?.[0] ? 'Top Tour →' : 'See Tours →'}
          </a>
        )}
      </div>
    </>
  );
}
