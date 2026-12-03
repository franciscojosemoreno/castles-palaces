import type { Castle } from '@/types';
import { getPublishedCastles } from '@/lib/castles';
import { getAllCountries } from '@/lib/countries';
import { isHotelOnly } from '@/lib/hotels';
import { castlesOfType, joinList } from '@/lib/country-hub';

// Everything /palaces says that can be worked out from the castle data: the grouping by country, the title,
// the meta description, the intro numbers and the FAQ answers. A palace is a ficha with type "palace", picked
// with the same helper (castlesOfType) and the same filter (no hotel-only fichas) as the country hubs, so this
// page and the "Palaces in {Country}" section of a hub always list the same sites.

export interface PalaceCountryGroup {
  slug: string;
  name: string;
  palaces: Castle[];
}

export interface PalaceDirectory {
  total: number;
  groups: PalaceCountryGroup[];
}

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.castles-palaces.com';

export function getPalaceDirectory(): PalaceDirectory {
  const visible = getPublishedCastles().filter((c) => !isHotelOnly(c));
  const names = new Map(getAllCountries().map((c) => [c.slug, c.name]));
  const bySlug = new Map<string, Castle[]>();
  for (const castle of castlesOfType(visible, 'palace') as Castle[]) {
    const list = bySlug.get(castle.country) ?? [];
    list.push(castle);
    bySlug.set(castle.country, list);
  }
  const groups: PalaceCountryGroup[] = [...bySlug.entries()]
    .map(([slug, palaces]) => ({
      slug,
      name: names.get(slug) ?? slug,
      palaces: [...palaces].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    // Most palaces first; a tie is broken alphabetically.
    .sort((a, b) => b.palaces.length - a.palaces.length || a.name.localeCompare(b.name));
  return { total: groups.reduce((sum, g) => sum + g.palaces.length, 0), groups };
}

export function allPalaces(dir: PalaceDirectory): Castle[] {
  return dir.groups.flatMap((g) => g.palaces);
}

export function palaceUrl(castle: Castle): string {
  return `${BASE_URL}/castles/${castle.country}/${castle.id}`;
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** The date of the building as its own ficha shows it: built_label, else "Built {year}", else "{n}th century". */
export function builtText(castle: Castle): string | null {
  if (castle.built_label) return castle.built_label;
  if (castle.year_built) return `Built ${castle.year_built}`;
  if (castle.built_century) return `${ordinal(castle.built_century)} century`;
  return null;
}

/**
 * "near Vienna · Built 1714" — the big city nearby (the ficha's "Near {city}") and the date, both from the ficha.
 * nearest_city is the large city close to the palace, not necessarily the town the palace stands in, so the
 * list says "near"; a value that already starts with "near" is not doubled.
 */
export function palaceLine(castle: Castle): string {
  const city = castle.nearest_city ? (/^near\b/i.test(castle.nearest_city) ? castle.nearest_city : `near ${castle.nearest_city}`) : null;
  return [city, builtText(castle)].filter(Boolean).join(' · ');
}

export function buildPalacesTitle(dir: PalaceDirectory): string {
  return `Palaces in Europe: ${dir.total} Palaces to Visit`;
}

export function buildPalacesDescription(dir: PalaceDirectory): string {
  return `Palaces in Europe: ${dir.total} palaces across ${dir.groups.length} countries, from medieval palaces to Baroque residences. Browse by country, with visitor guides and tours.`;
}

export function countWithTour(castles: Castle[]): number {
  return castles.filter((c) => c.gyg_featured_tours?.[0]?.price_from != null).length;
}

function find(dir: PalaceDirectory, id: string): Castle {
  const castle = allPalaces(dir).find((c) => c.id === id);
  if (!castle) throw new Error(`/palaces intro: palace "${id}" is not in the data (published, type palace, not hotel-only)`);
  return castle;
}

const link = (c: Castle) => `[${c.name}](/castles/${c.country}/${c.id})`;

/** The 2–3 intro paragraphs (markdown links allowed). Numbers and example fichas come from the data. */
export function buildPalacesIntro(dir: PalaceDirectory): string[] {
  const all = allPalaces(dir);
  const early = all.filter((c) => c.year_built != null && c.year_built < 1500).length;
  // One medieval example per country, each with the city and year of its own ficha.
  const examples = ['palais-des-papes', 'doges-palace', 'alhambra-granada', 'hofburg-palace'].map((id) => find(dir, id));
  const exampleText = joinList(examples.map((c) => `${link(c)} in ${c.nearest_city} (built ${c.year_built})`));
  const later = all.filter((c) => c.year_built != null && c.year_built >= 1500).length;
  return [
    `This guide lists ${dir.total} palaces in Europe across ${dir.groups.length} countries. They include royal residences, city palazzi and the seats of dukes and bishops, and each one has its own visitor page with practical information and, where available, a guided tour that can be booked through GetYourGuide.`,
    `The palaces differ widely in age. ${early} of them have a recorded build year before 1500, so the medieval palaces here include ${exampleText}. ${later} were built in 1500 or later, among them Renaissance, Baroque and neoclassical buildings.`,
    `Browse the European palaces below by country, starting with the countries that have the most palaces in this guide.`,
  ];
}

export function buildPalacesFaqs(dir: PalaceDirectory): { question: string; answer: string }[] {
  const top = dir.groups.slice(0, 5).map((g) => `${g.name} (${g.palaces.length})`);
  return [
    {
      question: 'How many palaces are there in Europe?',
      answer: `There is no single official count. This guide lists ${dir.total} palaces across ${dir.groups.length} countries.`,
    },
    {
      question: 'Which countries have the most palaces in this guide?',
      answer: `The countries with the most palaces in this guide are ${joinList(top)}.`,
    },
    {
      question: 'What is the difference between a castle and a palace?',
      answer: 'Castles were built mainly for defence, while palaces were built as residences and to show the power of their owners. Some castles were turned into palaces over time.',
    },
    {
      question: 'Can you book guided tours of European palaces?',
      answer: 'Many of the palaces listed here have guided tours that can be booked through GetYourGuide on each palace page.',
    },
  ];
}
