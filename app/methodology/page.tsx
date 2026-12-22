import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublishedCastles } from '@/lib/castles';
import { getCastleSources } from '@/lib/sources';
import { formatCount } from '@/lib/site-stats';
import { indexOpenGraph, jsonLd, pageTitle, ORGANIZATION_ID, SITE_URL } from '@/lib/seo';
import { siteOgImage } from '@/lib/og-images';

const TITLE = 'How We Research and Verify Our Castle Guides';
const DESCRIPTION =
  'Where the information on Castles & Palaces comes from: the sources we use, how we handle disagreements, prices, locations, photos and affiliate links.';

export function generateMetadata(): Metadata {
  return {
    title: pageTitle(TITLE),
    alternates: { canonical: '/methodology' },
    description: DESCRIPTION,
    openGraph: indexOpenGraph(siteOgImage()),
  };
}

const h2 = 'font-serif font-semibold text-[#1761a0] text-xl mt-10 mb-3';
const link = 'text-[#1761a0] underline hover:text-[#c9a84c] transition-colors';

export default function MethodologyPage() {
  // Published castle pages that show a "Sources" line (lib/sources.js), counted at build time.
  const checkedPages = getPublishedCastles().filter((c) => getCastleSources(c.id).length > 0).length;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            name: TITLE,
            description: DESCRIPTION,
            url: `${SITE_URL}/methodology`,
            isPartOf: { '@id': `${SITE_URL}/#website` },
            publisher: { '@id': ORGANIZATION_ID },
          }),
        }}
      />
      <p className="text-[#c9a84c] font-medium text-sm uppercase tracking-wider mb-2">Our Method</p>
      <h1 className="font-serif text-4xl font-bold text-[#1761a0] mb-6">{TITLE}</h1>

      <div className="prose-editorial space-y-4 text-stone-600">
        <p>
          Castles &amp; Palaces is an independent guide to the castles, palaces and fortresses of Europe that you can
          visit or stay in. This page explains where our information comes from, how we check it and what we do when
          sources disagree.
        </p>

        <h2 className={h2}>Where our information comes from</h2>
        <p>We work from sources in this order of preference:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>official heritage registers, such as national and regional monument inventories;</li>
          <li>the website of the monument itself or of the body that manages it;</li>
          <li>official tourist boards, from national to local level;</li>
          <li>academic work and publications by public institutions, such as university journals, archives and regional or provincial councils.</li>
        </ul>
        <p>
          We use the press only when an article reproduces information from an official source. Wikipedia can help us
          find our way into a subject, but we never cite it as a source.
        </p>

        <h2 className={h2}>When sources disagree</h2>
        <p>
          Sources do not always agree, especially on early dates. When they differ, we give both versions and say which
          source says what. <Link href="/castles/spain/osma-castle" prefetch={false} className={link}>Osma Castle</Link>{' '}
          in Spain is an example: the Castile and León tourism board describes a Muslim origin and a Christian conquest
          in 1011, while the Soria provincial council credits Ramiro II of León with building it around 930. The page
          gives both.
        </p>
        <p>
          If a fact has no reliable source, we leave it out. Legends are presented as legends, introduced with words
          such as &ldquo;according to local legend&rdquo;.
        </p>

        <h2 className={h2}>UNESCO World Heritage</h2>
        <p>
          A page shows the UNESCO World Heritage badge only when the building itself is inscribed or is one of the main
          monuments named in the inscription. Standing inside an inscribed landscape is not enough.
        </p>

        <h2 className={h2}>Prices</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Tour prices are the &ldquo;from&rdquo; price shown by GetYourGuide, in euros, when we last reviewed the page.</li>
          <li>
            Castle hotel prices are the public Booking.com rate when we last reviewed the page, in pounds sterling for
            hotels in the United Kingdom and in euros elsewhere.
          </li>
          <li>
            Ticket-office prices change often. Where a page mentions one, treat it as a guide and check the official
            website for the current price.
          </li>
        </ul>

        <h2 className={h2}>Opening hours and access</h2>
        <p>
          Opening hours, seasonal closures and access rules change, so we point you to the official website for current
          times. When we know of restoration works or closures, the page says so.
        </p>

        <h2 className={h2}>Locations</h2>
        <p>
          When we write or review a page, the address comes from an official source and we check the coordinates
          against OpenStreetMap. The distances in the &ldquo;Nearby&rdquo; lists are straight-line distances calculated
          from those coordinates; where a page gives a driving distance, it comes from OpenStreetMap routing.
        </p>

        <h2 className={h2}>Photos</h2>
        <p>
          Most of the images on this site come from Wikimedia Commons and other collections under free licences. Every
          image should carry its author and licence, and we are completing these credits across the site. If you are
          the author of a photo and its credit is missing or wrong, tell us through our{' '}
          <Link href="/contact" prefetch={false} className={link}>contact page</Link> and we will correct it.
        </p>

        <h2 className={h2}>How we earn money</h2>
        <p>
          We earn a commission, at no extra cost to you, when you book a tour on GetYourGuide or a hotel on Booking.com
          through our links. Commissions do not decide which castles we include or how we describe them.
        </p>

        <h2 className={h2}>How much we have checked so far</h2>
        <p>
          {formatCount(checkedPages)} castle pages have so far had their history checked against official or academic
          sources; these pages list their sources at the end of the History section. The number on this page updates
          as more pages are checked.
        </p>

        <h2 className={h2}>Found a mistake?</h2>
        <p>
          Tell us through our <Link href="/contact" prefetch={false} className={link}>contact page</Link>, with the page
          and, if you have one, the source. We correct the page when we review it.
        </p>
      </div>
    </div>
  );
}
