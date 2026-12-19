// Fails the build when a `{year}` placeholder would reach a visitor or a search engine.
//
// `{year}` is allowed in exactly four places: meta_title and meta_description of a castle, and
// meta.title / meta.description of a tour. The page templates replace it with the guide year (lib/year.js,
// fillYear): the build year, or the next year from 1 December, so "Visitor Guide {year}" is published as
// "Visitor Guide 2027" by a build in December 2026. A real date inside a meta ("newly opened in 2026", "Valid March 28–November 8, 2026")
// stays written by hand.
//
//   node scripts/check-year-placeholder.mjs           data check — runs automatically in `prebuild`
//   node scripts/check-year-placeholder.mjs --built   output check — runs automatically in `postbuild`
//
// Data check (before the build): `{year}` appears only in the four meta fields above. Anywhere else (a
// description, a FAQ, a tagline) nothing would replace it, so it would be published as the literal text.
// Output check (after the build): no generated .html file contains the literal `{year}`, i.e. every place
// that renders a meta field (title, description, Open Graph, JSON-LD) went through fillYear.
//
// To fix a data failure, write the year by hand or move the placeholder into one of the four meta fields.
// To fix an output failure, wrap the new place that prints a meta field in fillYear().
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const built = process.argv.includes('--built');
const problems = [];
const PLACEHOLDER = '{year}';

function walk(dir, ext, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, out);
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

// Every string in a JSON value, with the path that leads to it (e.g. faqs[2].answer).
function* strings(value, at = '') {
  if (typeof value === 'string') yield [at, value];
  else if (Array.isArray(value)) for (let i = 0; i < value.length; i++) yield* strings(value[i], `${at}[${i}]`);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* strings(v, at ? `${at}.${k}` : k);
}

if (!built) {
  const allowed = new Set(['meta_title', 'meta_description', 'meta.title', 'meta.description']);
  let used = 0;
  const files = ['data/castles', 'data/tours'].flatMap((d) => walk(path.join(root, d), '.json'));
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [field, text] of strings(data)) {
      if (!text.includes(PLACEHOLDER)) continue;
      if (allowed.has(field)) used++;
      else problems.push(`${path.relative(root, file)}: ${PLACEHOLDER} in "${field}" — only meta_title, meta_description, meta.title and meta.description are filled with the year`);
    }
  }
  if (problems.length) {
    console.error('check-year-placeholder — FAILED (data):');
    problems.forEach((p) => console.error('  ' + p));
    process.exit(1);
  }
  console.log(`check-year-placeholder — OK (${used} meta fields use ${PLACEHOLDER}; none anywhere else)`);
} else {
  const outDir = path.join(root, '.next/server/app');
  const pages = walk(outDir, '.html');
  if (pages.length === 0) {
    console.error('check-year-placeholder --built — FAILED: no generated .html files under .next/server/app');
    process.exit(1);
  }
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const i = html.indexOf(PLACEHOLDER);
    if (i !== -1) problems.push(`${path.relative(outDir, file)}: unreplaced ${PLACEHOLDER} … ${html.slice(Math.max(0, i - 60), i + 40).replace(/\s+/g, ' ')} …`);
  }
  if (problems.length) {
    console.error(`check-year-placeholder --built — FAILED (${problems.length} pages):`);
    problems.slice(0, 20).forEach((p) => console.error('  ' + p));
    process.exit(1);
  }
  console.log(`check-year-placeholder --built — OK (${pages.length} generated files: no unreplaced ${PLACEHOLDER})`);
}
