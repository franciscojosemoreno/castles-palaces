// Warns (never fails the build) when a distance written next to a link to another castle is impossible.
// Run automatically in `prebuild`:
//
//   node scripts/check-text-distances.mjs
//
// It reads every text field of the published castles and looks for a distance beside a link to another castle:
// "[X](/castles/a/x) (about 50 km west …)", "[X](…), 30 kilometres upstream", "12 km north of [X](…)".
// A trip can be longer than the straight line between the two castles, never shorter, so it warns when the text
// gives less than the straight line, with a margin of 2 km or 10 % (the larger of the two).
// Distances measured from a third place ("[X](…), 40 km from Paris") are ignored.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const castlesDir = path.join(root, 'data/castles');

// `<castle> > <linked castle>`: sentences where the distance belongs to another place named after the link.
const IGNORE = new Set([
  'estonia/narva-castle > latvia/turaida-castle', // "… or add Narva-Jõesuu beach resort (14 km north)"
  'estonia/viljandi-castle > estonia/toompea-castle', // "… paired with Tartu (university city, 60 km east)"
]);

const DIRECTION = '(?:north|south)[- ]?(?:east|west)|north|south|east|west';
const NUMBER = '(\\d{1,4}(?:[.,]\\d+)?)(?:\\s*[–-]\\s*(\\d+(?:\\.\\d+)?))?\\s*[- ]?(km|kilomet(?:re|er)s?|miles?)\\b';
const LINK = /\[([^\]]+)\]\(\/castles\/([a-z-]+\/[a-z0-9-]+)\)/g;
const BEFORE_LINK = new RegExp(
  `${NUMBER}\\s*(?:away\\s*)?(?:to the\\s+)?(?:${DIRECTION})?\\s*(?:in a straight line\\s+)?(?:of|from|to)\\s+(?:the\\s+)?\\**$`, 'i');
const AFTER_LINK = new RegExp(
  `${NUMBER}(?:\\s+(?:away|further|farther|drive|by road|by car|upstream|downstream|to the|to|the|due|in the))*` +
  `\\s*(?:-?\\s*(?:${DIRECTION})(?:ern|ward)?\\b)?(?:\\s+(?:of|from)\\s+(\\S+(?:\\s\\S+)?))?`, 'i');

function straightLineKm(a, b) {
  const p = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * p) / 2) ** 2 +
    Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(((b.lng - a.lng) * p) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

function* texts(value, field = '') {
  if (typeof value === 'string') yield [field, value];
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) yield* texts(v, field ? `${field}.${k}` : k);
  }
}

// Kilometres written beside the link, or null when there are none.
function writtenKm(before, after) {
  const clauseBefore = before.split(/[.;:](?:\s|$)|\n/).pop().slice(-90);
  const clauseAfter = after.split(/(?<=[a-z)\]])[.;](?:\s|$)|\n/)[0].slice(0, 220);
  let m = clauseBefore.match(BEFORE_LINK);
  if (!m) {
    m = clauseAfter.match(AFTER_LINK);
    if (!m) return null;
    if (m[4] && !/^(here|this|it|the (castle|palace|ch|site|fort))/i.test(m[4])) return null;
    if (/^\s*(of\s|long|walk along|wall)/.test(clauseAfter.slice(m.index + m[0].length))) return null;
  }
  const n = Number((m[2] ?? m[1]).replace(',', '.'));
  return /^mile/i.test(m[3]) ? n * 1.609 : n;
}

const castles = new Map();
for (const country of fs.readdirSync(castlesDir)) {
  const dir = path.join(castlesDir, country);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    castles.set(`${country}/${file.slice(0, -5)}`, JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
  }
}

let checked = 0;
const warnings = [];
for (const [key, castle] of castles) {
  if (castle.status !== 'published') continue;
  for (const [field, text] of texts(castle)) {
    const links = [...text.matchAll(LINK)];
    links.forEach((link, i) => {
      const other = castles.get(link[2]);
      if (!other || link[2] === key || IGNORE.has(`${key} > ${link[2]}`)) return;
      const prevEnd = i ? links[i - 1].index + links[i - 1][0].length : 0;
      const km = writtenKm(text.slice(prevEnd, link.index), text.slice(link.index + link[0].length, links[i + 1]?.index));
      if (km === null) return;
      checked += 1;
      const real = straightLineKm(castle, other);
      if (km < real - Math.max(2, real * 0.1)) {
        warnings.push(`${key} (${field}): "${link[1]}" at ${Math.round(km)} km, but the straight line is ${Math.round(real)} km`);
      }
    });
  }
}

for (const w of warnings) console.warn(`check-text-distances — warning: ${w}`);
console.log(`check-text-distances — ${warnings.length ? `${warnings.length} impossible distance(s)` : 'OK'} (${checked} distances beside a castle link)`);
