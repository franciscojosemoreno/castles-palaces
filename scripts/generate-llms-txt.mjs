// Writes public/llms.txt (the plain-text site summary for AI crawlers) from the data, so its figures and
// country lists never go stale. Runs in `prebuild`; commit the regenerated file with the content change.
//
//   node scripts/generate-llms-txt.mjs
//
// Figures: published castle fichas, countries with at least one published ficha, castle hotels
// (published fichas with hotel.is_hotel) — the same rules lib/site-stats.ts uses on /about.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.castles-palaces.com';
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf-8'));
const listJson = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(dir, f))) : [];
const subdirs = (dir) => fs.readdirSync(dir).filter((e) => fs.statSync(path.join(dir, e)).isDirectory());

const countryName = new Map(readJson(path.join(root, 'data/countries.json')).map((c) => [c.slug, c.name]));
const nameOf = (slug) => countryName.get(slug) ?? slug;

const castlesDir = path.join(root, 'data/castles');
const castlesByCountry = new Map();
const hotelsByCountry = new Map();
let castleCount = 0;
let hotelCount = 0;
for (const country of subdirs(castlesDir)) {
  for (const castle of listJson(path.join(castlesDir, country))) {
    if (castle.status !== 'published') continue;
    castleCount++;
    castlesByCountry.set(country, (castlesByCountry.get(country) ?? 0) + 1);
    if (castle.hotel?.is_hotel) {
      hotelCount++;
      hotelsByCountry.set(country, (hotelsByCountry.get(country) ?? 0) + 1);
    }
  }
}

const toursDir = path.join(root, 'data/tours');
const tourCountries = subdirs(toursDir).filter((c) => listJson(path.join(toursDir, c)).length > 0);
const tourCount = tourCountries.reduce((n, c) => n + listJson(path.join(toursDir, c)).length, 0);
const routes = listJson(path.join(root, 'data/routes')).sort((a, b) => a.name.localeCompare(b.name));
const guides = listJson(path.join(root, 'data/guides')).sort((a, b) => a.title.localeCompare(b.title));

const fmt = (n) => n.toLocaleString('en-US');
const byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
const countryCount = castlesByCountry.size;
const year = String(new Date().getFullYear());
const fillYear = (s) => s.replace(/\{YEAR\}/g, year);

const lines = [
  '# Castles & Palaces',
  '',
  `> An independent editorial guide to Europe's historic castles, palaces and fortresses: ${fmt(castleCount)} published pages across ${countryCount} countries, including ${fmt(hotelCount)} castle hotels. Every site is verified as genuinely visitable (with a real ticket, tour or entrance product) or, for castle hotels, as accommodation you can book.`,
  '',
  '## What this site is',
  '',
  `Castles & Palaces (${SITE}) covers European castles, royal palaces, medieval fortresses and historic châteaux that are open to visitors or that take overnight guests. Each castle page gives the history, visitor logistics (tickets, opening hours, getting there), guided tour options, nearby sites and FAQs. Castle hotels add rates, room location, amenities and how to stay.`,
  '',
  "The history on each castle page is cross-checked against official sources, chiefly national heritage inventories, and the sites' own official websites.",
  '',
  'The site is independently operated and editorially driven: not a platform, not a user-generated directory, not an aggregator. New sites and countries are added on an ongoing basis.',
  '',
  '## Key pages',
  '',
  `- All castles: ${SITE}/castles`,
  `- Palaces: ${SITE}/palaces`,
  `- Castle hotels: ${SITE}/castle-hotels`,
  `- Castle tours: ${SITE}/tours`,
  `- Castle routes: ${SITE}/routes`,
  `- Travel guides: ${SITE}/guides`,
  `- Interactive map: ${SITE}/map`,
  `- About: ${SITE}/about`,
  '',
  `## Castles by country (${countryCount} countries)`,
  '',
  ...[...castlesByCountry.keys()].sort(byName).map((c) => `- ${nameOf(c)}: ${SITE}/castles/${c}`),
  '',
  `## Castle hotels (${fmt(hotelCount)} in ${hotelsByCountry.size} countries)`,
  '',
  `Castles and palaces where you can stay the night, from hotel-only castles to visitable castles with rooms: ${SITE}/castle-hotels`,
  '',
  ...[...hotelsByCountry.keys()].sort(byName).map((c) => `- ${nameOf(c)} (${hotelsByCountry.get(c)}): ${SITE}/castle-hotels/${c}`),
  '',
  `## Castle tours (${tourCount} tours from ${tourCountries.length} countries)`,
  '',
  ...tourCountries.sort(byName).map((c) => `- ${nameOf(c)}: ${SITE}/tours/${c}`),
  '',
  '## Routes',
  '',
  ...routes.map((r) => `- ${r.name}: ${SITE}/routes/${r.id}`),
  '',
  '## Guides',
  '',
  ...guides.map((g) => `- ${fillYear(g.title)}: ${SITE}/guides/${g.id}`),
  '',
  '## Affiliate partners',
  '',
  'The site earns a commission, at no extra cost to the visitor, when a booking is made through its links:',
  '',
  '- GetYourGuide: tours, tickets and day trips.',
  '- Booking.com: stays in castle hotels.',
  '',
  '## Robots',
  '',
  `This site does not restrict AI crawlers. All content is crawlable. See ${SITE}/robots.txt.`,
  '',
];

fs.writeFileSync(path.join(root, 'public/llms.txt'), lines.join('\n'));
console.log(`llms.txt: ${castleCount} castles, ${countryCount} countries, ${hotelCount} castle hotels`);
