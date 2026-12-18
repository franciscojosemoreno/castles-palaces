import type { Metadata } from 'next';
import { Playfair_Display, Inter } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { getAllCastles } from '@/lib/castles';
import { indexOpenGraph, jsonLd, ORGANIZATION_SCHEMA } from '@/lib/seo';
import { siteOgImage } from '@/lib/og-images';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const castleCount = Math.floor(getAllCastles().length / 100) * 100;
  return {
    title: {
      default: `Castles & Palaces of Europe — Discover ${castleCount}+ Historic Sites`,
      template: '%s — Castles & Palaces',
    },
    description:
      'Explore the most beautiful castles and palaces in Europe. Visitor guides, tours, tickets and itineraries for France, Germany, Scotland, Spain and more.',
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.castles-palaces.com'),
    verification: {
      google: 'jA2ee_QwF3XrmJ8sTKverxCBHqAOcOgxlIEL0WrlksA',
    },
    // Default for pages that set no openGraph of their own (e.g. /contact, /quiz): the site's first featured castle.
    openGraph: indexOpenGraph(siteOgImage()),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <head>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}');
          `}
        </Script>
      </head>
      <body className="bg-[#fafaf8] text-[#1a1a1a] font-sans min-h-screen flex flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd({ '@context': 'https://schema.org', ...ORGANIZATION_SCHEMA }) }}
        />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
