import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumb from '@/components/ui/Breadcrumb';
import CastleCard from '@/components/castle/CastleCard';
import PalacesStructuredData from '@/components/seo/PalacesStructuredData';
import { renderEditorialHtml } from '@/lib/markdown';
import {
  getPalaceDirectory, allPalaces, buildPalacesTitle, buildPalacesDescription, buildPalacesIntro, buildPalacesFaqs,
} from '@/lib/palaces';
import { indexOpenGraph, pageTitle } from '@/lib/seo';
import { castleOgImage } from '@/lib/og-images';

export function generateMetadata(): Metadata {
  const dir = getPalaceDirectory();
  const palaces = allPalaces(dir);
  return {
    title: pageTitle(buildPalacesTitle(dir)),
    description: buildPalacesDescription(dir),
    alternates: { canonical: '/palaces' },
    openGraph: indexOpenGraph(castleOgImage(palaces.find((c) => c.featured) ?? palaces[0])),
  };
}

export default function PalacesPage() {
  const dir = getPalaceDirectory();
  const intro = buildPalacesIntro(dir);
  const faqs = buildPalacesFaqs(dir);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PalacesStructuredData palaces={allPalaces(dir)} />

      <div className="mb-6">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Palaces' }]} />
      </div>

      <div className="mb-10">
        <p className="text-[#c9a84c] font-medium text-sm uppercase tracking-wider mb-1">Palace Directory</p>
        <h1 className="font-serif text-4xl font-bold text-[#1761a0] mb-3">Palaces in Europe</h1>
        <div className="space-y-3">
          {intro.map((paragraph, i) => (
            <p
              key={i}
              className="text-stone-600 text-lg max-w-2xl"
              dangerouslySetInnerHTML={{ __html: renderEditorialHtml(paragraph) }}
            />
          ))}
        </div>
      </div>

      {/* Country index: anchor links to each section below, in the same order. All sections stay in the HTML. */}
      <nav aria-label="Palaces by country" className="flex flex-wrap gap-2 mb-10">
        <span className="text-sm text-stone-500 self-center mr-1">Jump to:</span>
        {dir.groups.map((group) => (
          <a
            key={group.slug}
            href={`#palaces-in-${group.slug}`}
            className="inline-flex items-center px-3 py-1.5 rounded-full text-sm border border-stone-200 bg-white hover:border-[#c9a84c] hover:text-[#c9a84c] transition-colors"
          >
            {group.name} ({group.palaces.length})
          </a>
        ))}
      </nav>

      {dir.groups.map((group) => (
        <section key={group.slug} id={`palaces-in-${group.slug}`} className="mb-12 scroll-mt-24">
          <h2 className="font-serif text-2xl font-bold text-[#1761a0] mb-2">Palaces in {group.name}</h2>
          <p className="text-[#555] mb-4 max-w-3xl">
            The full guide covers{' '}
            <Link href={`/castles/${group.slug}`} prefetch={false} className="text-[#1761a0] hover:underline">
              castles and palaces in {group.name}
            </Link>
            {group.palaces.length >= 3 && (
              <>
                {', '}including its section on{' '}
                <Link href={`/castles/${group.slug}#palaces`} prefetch={false} className="text-[#1761a0] hover:underline">
                  palaces in {group.name}
                </Link>
              </>
            )}
            .
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {group.palaces.map((castle) => (
              <CastleCard key={castle.id} castle={castle} />
            ))}
          </div>
        </section>
      ))}

      <div className="mt-14 max-w-3xl">
        <h2 className="font-serif text-2xl font-bold text-[#1761a0] mb-4">Frequently asked questions</h2>
        <div className="space-y-5">
          {faqs.map((faq) => (
            <div key={faq.question}>
              <h3 className="font-semibold text-[#1a1a1a] mb-1">{faq.question}</h3>
              <p className="text-[#555] leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
