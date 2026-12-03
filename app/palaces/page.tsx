import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumb from '@/components/ui/Breadcrumb';
import PalacesStructuredData from '@/components/seo/PalacesStructuredData';
import { renderEditorialHtml } from '@/lib/markdown';
import {
  getPalaceDirectory, allPalaces, palaceLine, buildPalacesTitle, buildPalacesDescription, buildPalacesIntro, buildPalacesFaqs,
} from '@/lib/palaces';

export function generateMetadata(): Metadata {
  const dir = getPalaceDirectory();
  return {
    title: buildPalacesTitle(dir),
    description: buildPalacesDescription(dir),
    alternates: { canonical: '/palaces' },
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

      <div className="mb-10 max-w-3xl">
        <p className="text-[#c9a84c] font-medium text-sm uppercase tracking-wider mb-1">
          {dir.total} palaces · {dir.groups.length} countries
        </p>
        <h1 className="font-serif text-4xl font-bold text-[#1761a0] mb-4">Palaces in Europe</h1>
        <div className="space-y-4 text-[#333] leading-relaxed text-lg">
          {intro.map((paragraph, i) => (
            <p key={i} dangerouslySetInnerHTML={{ __html: renderEditorialHtml(paragraph) }} />
          ))}
        </div>
      </div>

      {/* Country index: anchor links to each section below, in the same order. */}
      <nav aria-label="Palaces by country" className="mb-12 max-w-4xl">
        <h2 className="font-serif text-xl font-bold text-[#1761a0] mb-3">Palaces by country</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {dir.groups.map((group) => (
            <li key={group.slug}>
              <a href={`#palaces-in-${group.slug}`} className="text-[#1761a0] hover:underline">
                {group.name} ({group.palaces.length})
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {dir.groups.map((group) => (
        <section key={group.slug} id={`palaces-in-${group.slug}`} className="mb-12 max-w-3xl scroll-mt-24">
          <h2 className="font-serif text-2xl font-bold text-[#1761a0] mb-2">Palaces in {group.name}</h2>
          <p className="text-[#555] mb-4">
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
          <ul className="space-y-2">
            {group.palaces.map((castle) => (
              <li key={castle.id}>
                <Link href={`/castles/${castle.country}/${castle.id}`} prefetch={false} className="text-[#1761a0] hover:underline font-medium">
                  {castle.name}
                </Link>
                {palaceLine(castle) && <span className="text-stone-500 text-sm"> — {palaceLine(castle)}</span>}
              </li>
            ))}
          </ul>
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
